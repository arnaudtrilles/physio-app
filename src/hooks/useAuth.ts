import { useState, useEffect, useCallback } from 'react'
import type { User, Session, AuthError } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { purgeLocalPHI } from '../lib/localDataPurge'
import { formatPrenom } from '../utils/patientName'

interface AuthState {
  user: User | null
  session: Session | null
  loading: boolean
}

interface AuthResult {
  error: AuthError | null
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    user: null,
    session: null,
    loading: supabase !== null,
  })

  useEffect(() => {
    if (!supabase) return

    const timeout = setTimeout(() => {
      setState(prev => ({ ...prev, loading: false }))
    }, 5000)

    supabase.auth.getSession()
      .then(({ data: { session } }) => {
        clearTimeout(timeout)
        setState({ user: session?.user ?? null, session, loading: false })
      })
      .catch(() => {
        clearTimeout(timeout)
        setState(prev => ({ ...prev, loading: false }))
      })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event: string, session: Session | null) => {
        setState({ user: session?.user ?? null, session, loading: false })
      },
    )

    return () => subscription.unsubscribe()
  }, [])

  const signUp = useCallback(
    async (email: string, password: string, nom: string, prenom: string): Promise<AuthResult> => {
      if (!supabase) return { error: null }
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { nom: nom.toUpperCase(), prenom: formatPrenom(prenom) } },
      })
      return { error }
    },
    [],
  )

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      if (!supabase) return { error: null }
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return { error }
    },
    [],
  )

  /**
   * @param keepLocalData l'appareil contient le travail non envoyé d'un autre
   *   compte : l'effacer ici le détruirait.
   */
  const signOut = useCallback(async (keepLocalData = false): Promise<AuthResult> => {
    if (!supabase) return { error: null }
    const { error } = await supabase.auth.signOut()
    if (!error) {
      // Sur poste partagé, le praticien suivant ne doit hériter d'aucune donnée
      // de santé : on purge les bases locales PUIS on recharge en dur pour vider
      // l'état mémoire (React + cache PDF). Cf. purgeLocalPHI.
      if (!keepLocalData) await purgeLocalPHI()
      window.location.assign('/')
    }
    return { error }
  }, [])

  const resetPassword = useCallback(async (email: string): Promise<AuthResult> => {
    if (!supabase) return { error: null }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/`,
    })
    return { error }
  }, [])

  return { ...state, signUp, signIn, signOut, resetPassword }
}
