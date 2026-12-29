import { useEffect } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { ProfileData } from '../types'

// Après connexion, récupère le plan depuis Supabase et le synchronise dans le profil local.
// Sans ça, un utilisateur qui paye ne verrait jamais son plan mis à jour dans l'app.
export function usePlanSync(
  user: User | null,
  setProfile: (update: (prev: ProfileData) => ProfileData) => void,
) {
  const userId = user?.id
  useEffect(() => {
    if (!userId || !supabase) return

    supabase
      .from('profiles')
      .select('plan')
      .eq('id', userId)
      .single()
      .then(({ data, error }) => {
        if (error || !data) return
        const remotePlan = data.plan as ProfileData['plan']
        if (remotePlan) setProfile(prev => (prev.plan === remotePlan ? prev : { ...prev, plan: remotePlan }))
      })
  }, [userId, setProfile])
}
