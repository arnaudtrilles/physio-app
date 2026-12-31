import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { EntryScreen } from '../components/EntryScreen'
import { IconCheck, IconLock } from '../design/icons'
import { friendlyAuthError } from '../utils/authMessages'

export default function PasswordResetPage() {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 8) { setError('Le mot de passe doit faire au moins 8 caractères.'); return }
    if (password !== confirm) { setError('Les mots de passe ne correspondent pas.'); return }
    if (!supabase) { setError('Le service de connexion est indisponible.'); return }

    setStatus('loading')
    setError('')
    const { error: err } = await supabase.auth.updateUser({ password })
    if (err) { setError(friendlyAuthError(err.message)); setStatus('error'); return }

    setStatus('done')
    setTimeout(() => { window.location.href = '/' }, 2500)
  }

  if (status === 'done') return <EntryScreen icon={<IconCheck size={30} />} title="Mot de passe mis à jour" subtitle="Vous allez retrouver l’application dans un instant."><span /></EntryScreen>

  return (
    <EntryScreen icon={<IconLock size={28} />} title="Nouveau mot de passe" subtitle="Choisissez le mot de passe de votre compte.">
      <form className="ui-form" onSubmit={handleSubmit}>
        <label><span className="ui-label">Nouveau mot de passe <em>(8 caractères minimum)</em></span>
          <input className="input-luxe" type="password" value={password} autoFocus onChange={e => setPassword(e.target.value)} autoComplete="new-password" />
        </label>
        <label><span className="ui-label">Confirmer le mot de passe</span>
          <input className="input-luxe" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="new-password" />
        </label>
        {error && <p className="gate-note bad" role="alert">{error}</p>}
        <button type="submit" className="ui-btn primary grow" disabled={status === 'loading'}>{status === 'loading' ? 'Mise à jour…' : 'Confirmer le mot de passe'}</button>
      </form>
    </EntryScreen>
  )
}
