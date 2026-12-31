// Écran de verrouillage applicatif (D6). S'affiche au DÉMARRAGE quand le verrou
// est activé, APRÈS l'authentification Supabase et l'onboarding (cf. App.tsx).
//
// Garde-fous anti-enfermement (jamais bloquer un praticien légitime hors-ligne) :
//   • config illisible (IndexedDB indispo) → onUnlocked() (fail-open) ;
//   • aucune config pour ce compte (flag obsolète) → onConfigMissing() ;
//   • vérification du mot de passe 100 % LOCALE (aucun réseau) ;
//   • « Mot de passe oublié ? » → onForgot() (déconnexion = échappatoire).
import { useState, useEffect, useRef } from 'react'
import type { FormEvent } from 'react'
import { EntryScreen } from './EntryScreen'
import { IconLock } from '../design/icons'
import { verifyPassword, assertPlatformCredential, isPlatformAuthAvailable } from '../lib/appLock'
import type { LockConfig } from '../lib/appLock'
import { getLockConfig } from '../lib/appLockDB'

interface LockScreenProps {
  userId: string
  userEmail: string
  onUnlocked: () => void
  onForgot: () => void
  onConfigMissing: () => void
}

type Phase = 'loading' | 'biometric' | 'password'

const MAX_ATTEMPTS_BEFORE_DELAY = 5

export function LockScreen({ userId, userEmail, onUnlocked, onForgot, onConfigMissing }: LockScreenProps) {
  const [phase, setPhase] = useState<Phase>('loading')
  const [email, setEmail] = useState(userEmail)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const configRef = useRef<LockConfig | null>(null)
  const attemptsRef = useRef(0)

  // Tente une assertion biométrique ; bascule au mot de passe en cas d'échec.
  const tryBiometric = async () => {
    const credentialId = configRef.current?.credentialId
    if (!credentialId) {
      setPhase('password')
      return
    }
    setError(null)
    setBusy(true)
    const ok = await assertPlatformCredential(credentialId)
    setBusy(false)
    if (ok) onUnlocked()
    else setPhase('password')
  }

  // Chargement de la config + tentative biométrique automatique au montage.
  useEffect(() => {
    let cancelled = false
    void (async () => {
      let config: LockConfig | undefined
      try {
        config = await getLockConfig(userId)
      } catch {
        // Lecture impossible (IndexedDB indispo, etc.) → fail-open, on n'enferme jamais.
        if (!cancelled) onUnlocked()
        return
      }
      if (cancelled) return
      if (!config) {
        // Flag activé mais aucun enrôlement pour CE compte (flag obsolète après
        // changement de compte, ou enrôlement perdu) → on déverrouille et on
        // laisse App nettoyer le flag.
        onConfigMissing()
        return
      }
      configRef.current = config
      if (config.credentialId && (await isPlatformAuthAvailable())) {
        if (cancelled) return
        setPhase('biometric')
        void tryBiometric()
      } else if (!cancelled) {
        setPhase('password')
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  // Décompte du délai anti-brute-force.
  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || cooldown > 0) return
    const config = configRef.current
    if (!config) {
      onUnlocked()
      return
    }
    setError(null)
    if (!email.trim() || !password) {
      setError('Veuillez renseigner l\'e-mail et le mot de passe.')
      return
    }
    setBusy(true)
    const emailOk = email.trim().toLowerCase() === config.email.trim().toLowerCase()
    const pwdOk = await verifyPassword(password, config)
    setBusy(false)
    if (emailOk && pwdOk) {
      onUnlocked()
      return
    }
    attemptsRef.current += 1
    setPassword('')
    if (attemptsRef.current >= MAX_ATTEMPTS_BEFORE_DELAY) {
      const delay = Math.min(60, 10 * (attemptsRef.current - MAX_ATTEMPTS_BEFORE_DELAY + 1))
      setCooldown(delay)
      setError('Trop de tentatives. Patientez quelques instants.')
    } else {
      setError('E-mail ou mot de passe incorrect.')
    }
  }

  if (phase === 'loading') return <div className="gate-screen"><span className="spinner-lg" /></div>

  if (phase === 'biometric') return (
    <EntryScreen icon={<IconLock size={28} />} title="Application verrouillée" subtitle="Déverrouillez avec Face ID ou Touch ID.">
      <div className="ui-form">
        <button type="button" className="ui-btn primary grow" disabled={busy} onClick={() => void tryBiometric()}>{busy ? 'Vérification…' : 'Déverrouiller'}</button>
        <button type="button" className="ui-btn grow" disabled={busy} onClick={() => setPhase('password')}>Utiliser le mot de passe</button>
      </div>
    </EntryScreen>
  )

  return (
    <EntryScreen icon={<IconLock size={28} />} title="Application verrouillée" subtitle="Saisissez vos identifiants pour continuer.">
      <form className="ui-form" onSubmit={handleSubmit}>
        <label><span className="ui-label">Adresse e-mail</span>
          <input className="input-luxe" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <label><span className="ui-label">Mot de passe</span>
          <input className="input-luxe" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {error && <p className="gate-note bad" role="alert">{error}</p>}
        <button type="submit" className="ui-btn primary grow" disabled={busy || cooldown > 0}>
          {cooldown > 0 ? `Réessayez dans ${cooldown}\u00a0s` : busy ? 'Vérification…' : 'Déverrouiller'}
        </button>
        {configRef.current?.credentialId && (
          <button type="button" className="ui-btn grow" disabled={busy} onClick={() => { setError(null); setPhase('biometric'); void tryBiometric() }}>Utiliser Face ID ou Touch ID</button>
        )}
        <button type="button" className="gate-link" onClick={onForgot}>Mot de passe oublié ? Se déconnecter</button>
      </form>
    </EntryScreen>
  )
}
