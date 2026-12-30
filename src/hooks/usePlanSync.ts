import { useEffect } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { ProfileData } from '../types'

const RETRY_MS = 2_000
const RETRIES_AFTER_PAYMENT = 10

/** Lit puis efface le retour de Stripe, pour qu'un rechargement ne le rejoue pas. */
function takePaymentReturn(): string | null {
  const url = new URL(window.location.href)
  const payment = url.searchParams.get('payment')
  if (payment) {
    url.searchParams.delete('payment')
    window.history.replaceState(window.history.state, '', url)
  }
  return payment
}

// Après connexion, récupère le plan depuis Supabase et le synchronise dans le profil local.
// Sans ça, un utilisateur qui paye ne verrait jamais son plan mis à jour dans l'app.
export function usePlanSync(
  user: User | null,
  setProfile: (update: (prev: ProfileData) => ProfileData) => void,
  notify: (message: string) => void,
) {
  const userId = user?.id
  useEffect(() => {
    if (!userId || !supabase) return
    const client = supabase
    let timer: ReturnType<typeof setTimeout> | undefined
    let stopped = false

    const payment = takePaymentReturn()
    if (payment === 'success') notify('Paiement reçu, activation du forfait en cours…')
    if (payment === 'cancelled') notify('Paiement annulé, rien n\'a été débité.')

    // Le webhook Stripe peut arriver après le retour du client : on relit un moment.
    const refresh = async (retries: number) => {
      const { data, error } = await client.from('profiles').select('plan').eq('id', userId).maybeSingle()
      if (stopped) return
      const remotePlan = error ? undefined : data?.plan as ProfileData['plan']
      if (remotePlan) setProfile(prev => (prev.plan === remotePlan ? prev : { ...prev, plan: remotePlan }))
      if (retries > 0) timer = setTimeout(() => { void refresh(retries - 1) }, RETRY_MS)
    }
    void refresh(payment === 'success' || payment === 'updated' ? RETRIES_AFTER_PAYMENT : 0)

    return () => { stopped = true; clearTimeout(timer) }
  }, [userId, setProfile, notify])
}
