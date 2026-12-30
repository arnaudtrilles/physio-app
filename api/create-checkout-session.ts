import type { VercelRequest, VercelResponse } from '@vercel/node'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { rateLimit, getClientIp } from './_ratelimit.js'
import { requireUser } from './_auth.js'
import { GENERIC_ERROR, logError } from './_errors.js'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

// 10/min par utilisateur authentifié (un user qui re-tente peut cliquer plusieurs
// fois), 5/min par IP en fallback anti-spam anonyme.
const RATE_LIMIT_CONFIG = {
  name: 'checkout',
  perUser: { max: 10, windowMs: 60_000 },
  perIp: { max: 5, windowMs: 60_000 },
}

// Seuls ces price IDs sont autorisés (liste blanche)
const ALLOWED_PRICE_IDS = new Set([
  'price_1TRt26D0F8LY2YWQPrZLO1cP', // basique mensuel
  'price_1TRt27D0F8LY2YWQic53UwNU', // pro mensuel
  'price_1TRt28D0F8LY2YWQ1irmWUBU', // cabinet mensuel
])

// Un impayé reste un abonnement en cours : en ouvrir un second facturerait deux fois.
const ONGOING = new Set(['active', 'trialing', 'past_due', 'unpaid', 'paused'])

/**
 * Abonnement en cours du praticien. Stripe fait foi : le profil peut être en
 * retard sur le webhook, on cherche donc aussi par email.
 */
async function ongoingSubscription(userId: string, email: string | null): Promise<Stripe.Subscription | null> {
  const supabase = createClient(process.env.VITE_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data, error } = await supabase.from('profiles').select('stripe_customer_id').eq('id', userId).maybeSingle()
  if (error) throw new Error(`profiles: ${error.message}`)

  const customers = new Set<string>(data?.stripe_customer_id ? [data.stripe_customer_id] : [])
  if (email) for (const c of (await stripe.customers.list({ email, limit: 100 })).data) customers.add(c.id)

  for (const customer of customers) {
    const { data: subs } = await stripe.subscriptions.list({ customer, limit: 100 })
    const found = subs.find(s => s.metadata.userId === userId && ONGOING.has(s.status))
    if (found) return found
  }
  return null
}

/** Espace client Stripe : changement de forfait confirmé par le client, factures, résiliation. */
async function portalUrl(sub: Stripe.Subscription, returnUrl: string, priceId?: string): Promise<string> {
  const base = { customer: typeof sub.customer === 'string' ? sub.customer : sub.customer.id, return_url: returnUrl }
  const item = sub.items.data[0]
  if (priceId && item && item.price.id !== priceId) {
    try {
      const { url } = await stripe.billingPortal.sessions.create({
        ...base,
        flow_data: {
          type: 'subscription_update_confirm',
          subscription_update_confirm: { subscription: sub.id, items: [{ id: item.id, price: priceId, quantity: 1 }] },
        },
      })
      return url
    } catch (err) {
      // Changement de forfait non activé dans les réglages Stripe : espace client simple.
      logError('checkout', err)
    }
  }
  return (await stripe.billingPortal.sessions.create(base)).url
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  // L'identité vient de la session vérifiée, jamais du corps de la requête :
  // sinon on pourrait activer un forfait au nom d'un autre compte.
  const auth = await requireUser(req)
  if (!auth.ok) return res.status(auth.status).json({ error: auth.error })
  const { userId } = auth
  const userEmail = auth.email ?? undefined

  const ip = getClientIp(req.headers as Record<string, string | string[] | undefined>)
  const rl = await rateLimit({ config: RATE_LIMIT_CONFIG, userId, ip })
  if (!rl.allowed) {
    const retrySec = Math.max(1, Math.ceil((rl.retryAfterMs ?? 60_000) / 1000))
    res.setHeader('Retry-After', String(retrySec))
    return res.status(429).json({ error: `Trop de tentatives. Réessaie dans ${retrySec}s.` })
  }

  const { priceId, successUrl, cancelUrl, manage } = req.body ?? {}

  if ((!priceId && !manage) || !successUrl || !cancelUrl) {
    return res.status(400).json({ error: 'Missing required fields' })
  }

  if (!manage && !ALLOWED_PRICE_IDS.has(priceId)) {
    return res.status(400).json({ error: 'Invalid price ID' })
  }

  // Valide que les URLs de retour pointent bien sur notre domaine
  const allowedHosts = ['physio-app-version-finale.vercel.app', 'localhost']
  let successHost: string, cancelHost: string
  try {
    successHost = new URL(successUrl).hostname
    cancelHost = new URL(cancelUrl).hostname
  } catch {
    return res.status(400).json({ error: 'Invalid URL' })
  }
  if (!allowedHosts.includes(successHost) || !allowedHosts.includes(cancelHost)) {
    return res.status(400).json({ error: 'Invalid redirect URL' })
  }

  try {
    const current = await ongoingSubscription(userId, auth.email)
    if (current) {
      try {
        const returnUrl = `${new URL(successUrl).origin}/?payment=updated`
        return res.status(200).json({ url: await portalUrl(current, returnUrl, manage ? undefined : priceId) })
      } catch (err) {
        logError('checkout', err)
        return res.status(409).json({ error: 'Vous avez déjà un abonnement en cours et sa gestion en ligne est indisponible. Contactez-nous pour le modifier.' })
      }
    }
    if (manage) return res.status(404).json({ error: 'Aucun abonnement en cours sur ce compte.' })

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: successUrl,
      cancel_url: cancelUrl,
      client_reference_id: userId,
      customer_email: userEmail,
      metadata: { userId },
      subscription_data: {
        metadata: { userId },
      },
    })

    res.status(200).json({ url: session.url })
  } catch (err) {
    logError('checkout', err)
    res.status(500).json({ error: GENERIC_ERROR })
  }
}
