import type { VercelRequest, VercelResponse } from '@vercel/node'
import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { logError } from './_errors.js'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

export const PLAN_BY_PRICE: Record<string, string> = {
  'price_1TRt26D0F8LY2YWQPrZLO1cP': 'basique',
  'price_1TRt27D0F8LY2YWQic53UwNU': 'pro',
  'price_1TRt28D0F8LY2YWQ1irmWUBU': 'cabinet',
}

// Stripe signe le corps brut de la requête. Sur @vercel/node, le bodyParser par
// défaut consomme/parse le stream avant le handler : getRawBody() ne reçoit alors
// plus les octets originaux et constructEvent() rejette la signature (webhook
// inopérant) ou, pire, ne protège plus rien. On désactive donc le parsing
// automatique pour lire le corps brut nous-mêmes (cf. api/transcribe.ts).
export const config = {
  api: {
    bodyParser: false,
  },
}

type ProfileUpdate = {
  plan: string
  stripe_customer_id?: string
  stripe_subscription_id?: string | null
  plan_expires_at?: null
}

interface ProfileChange {
  userId: string
  update: ProfileUpdate
  /** Fin d'abonnement : sans effet si le compte est déjà passé sur un autre abonnement. */
  onlyIfSubscription?: string
}

// Table du script supabase-plans.sql non créée. Elle n'évite que des retraitements
// sans effet : son absence ne doit pas priver un client de son forfait.
const isMissingTable = (error: { code?: string } | null) =>
  error?.code === 'PGRST205' || error?.code === '42P01'

const idOf = (ref: string | { id: string } | null): string | undefined =>
  (typeof ref === 'string' ? ref : ref?.id)

function planOf(subscription: Stripe.Subscription): string {
  const priceId = subscription.items.data[0]?.price.id
  const plan = priceId ? PLAN_BY_PRICE[priceId] : undefined
  // Un tarif inconnu ne doit pas rétrograder en silence un client qui paie.
  if (!plan) throw new Error(`Tarif Stripe inconnu : ${priceId ?? 'absent'}`)
  return plan
}

/** Traduit l'événement en mise à jour du profil, ou null s'il ne nous concerne pas. */
async function profileUpdateFor(event: Stripe.Event): Promise<ProfileChange | null> {
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object
      const userId = session.metadata?.userId
      const subscriptionId = idOf(session.subscription)
      if (!userId || !subscriptionId) return null
      const subscription = await stripe.subscriptions.retrieve(subscriptionId)
      return {
        userId,
        update: {
          plan: planOf(subscription),
          stripe_customer_id: idOf(session.customer),
          stripe_subscription_id: subscriptionId,
          plan_expires_at: null,
        },
      }
    }
    case 'customer.subscription.updated': {
      const sub = event.data.object
      const userId = sub.metadata?.userId
      if (!userId) return null
      const active = sub.status === 'active' || sub.status === 'trialing'
      return active
        ? { userId, update: { plan: planOf(sub), stripe_subscription_id: sub.id } }
        : { userId, update: { plan: 'basique' }, onlyIfSubscription: sub.id }
    }
    case 'customer.subscription.deleted': {
      const sub = event.data.object
      const userId = sub.metadata?.userId
      return userId
        ? { userId, update: { plan: 'basique', stripe_subscription_id: null }, onlyIfSubscription: sub.id }
        : null
    }
    default:
      return null
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end()

  let event: Stripe.Event
  try {
    const rawBody = await getRawBody(req)
    event = stripe.webhooks.constructEvent(
      rawBody, req.headers['stripe-signature'] as string, process.env.STRIPE_WEBHOOK_SECRET!,
    )
  } catch (err) {
    logError('stripe-webhook', err)
    return res.status(400).json({ error: 'Signature invalide' })
  }

  // Un 500 fait réessayer Stripe pendant trois jours : aucun paiement n'est perdu.
  try {
    const { data: known, error: readError } = await supabase
      .from('stripe_events').select('id').eq('id', event.id).maybeSingle()
    if (readError && !isMissingTable(readError)) throw new Error(`stripe_events: ${readError.message}`)
    if (known) return res.status(200).json({ received: true, duplicate: true })

    const change = await profileUpdateFor(event)
    if (change) {
      const { onlyIfSubscription } = change
      const target = supabase.from('profiles').update(change.update).eq('id', change.userId)
      const { data, error } = await (onlyIfSubscription
        ? target.eq('stripe_subscription_id', onlyIfSubscription)
        : target).select('id')
      if (error) throw new Error(`profiles: ${error.message}`)
      if (!data?.length && !onlyIfSubscription) throw new Error(`profiles: aucun profil pour l'événement ${event.id}`)
    }

    // Marqué comme traité seulement une fois appliqué. La mise à jour étant
    // idempotente, deux livraisons simultanées sont sans effet.
    const { error: markError } = await supabase.from('stripe_events').insert({ id: event.id })
    if (markError && markError.code !== '23505' && !isMissingTable(markError)) throw new Error(`stripe_events: ${markError.message}`)
    return res.status(200).json({ received: true })
  } catch (err) {
    logError('stripe-webhook', err)
    return res.status(500).json({ error: 'Traitement échoué' })
  }
}

async function getRawBody(req: VercelRequest): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', chunk => chunks.push(Buffer.from(chunk)))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}
