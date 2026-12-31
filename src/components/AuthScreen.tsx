import { useState, type FormEvent } from 'react'
import { capitalizeWords } from '../utils/patientName'
import { EntryScreen } from './EntryScreen'
import { useAuth } from '../hooks/useAuth'
import { emailLinkError, friendlyAuthError } from '../utils/authMessages'

type Tab = 'login' | 'signup'

export function AuthScreen() {
  const { signIn, signUp, resetPassword } = useAuth()

  const [tab, setTab] = useState<Tab>('login')
  const [nom, setNom] = useState('')
  const [prenom, setPrenom] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(() => emailLinkError(window.location.hash))
  const [loading, setLoading] = useState(false)
  const [signupSuccess, setSignupSuccess] = useState(false)
  const [resetSent, setResetSent] = useState(false)

  const resetForm = () => {
    setNom('')
    setPrenom('')
    setEmail('')
    setPassword('')
    setConfirmPassword('')
    setError(null)
    setSignupSuccess(false)
    setResetSent(false)
  }

  const handleForgotPassword = async () => {
    if (!email.trim()) { setError("Saisissez d’abord votre adresse e-mail."); return }
    setLoading(true)
    setError(null)
    const { error: err } = await resetPassword(email.trim())
    setLoading(false)
    if (err) { setError(friendlyAuthError(err.message)); return }
    setResetSent(true)
  }

  const switchTab = (next: Tab) => {
    resetForm()
    setTab(next)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!email.trim() || !password.trim()) {
      setError('Veuillez remplir tous les champs.')
      return
    }

    if (tab === 'signup') {
      if (!nom.trim() || !prenom.trim()) {
        setError('Veuillez renseigner votre nom et prénom.')
        return
      }
      if (password !== confirmPassword) {
        setError('Les mots de passe ne correspondent pas.')
        return
      }
      if (password.length < 6) {
        setError('Le mot de passe doit contenir au moins 6 caractères.')
        return
      }
    }

    setLoading(true)

    const { error: authError } =
      tab === 'login'
        ? await signIn(email, password)
        : await signUp(email, password, nom.trim(), prenom.trim())

    setLoading(false)

    if (authError) {
      setError(friendlyAuthError(authError.message))
      return
    }

    if (tab === 'signup') {
      setSignupSuccess(true)
    }
  }

  if (signupSuccess) return (
    <EntryScreen title="Vérifiez vos e-mails" subtitle={<>Un lien de confirmation vient de partir vers <strong>{email}</strong>. Ouvrez-le pour activer votre compte.</>}>
      <button type="button" className="ui-btn grow" onClick={() => switchTab('login')}>Retour à la connexion</button>
    </EntryScreen>
  )

  const login = tab === 'login'
  return (
    <EntryScreen title={login ? 'Bonjour' : 'Créer votre compte'} subtitle={login ? 'Connectez-vous pour retrouver vos patients.' : 'Vos bilans et vos séances, au même endroit.'}>
      <form className="ui-form" onSubmit={handleSubmit}>
        {!login && (
          <div className="ui-form-pair">
            <label><span className="ui-label">Prénom</span>
              <input className="input-luxe" value={prenom} onChange={e => setPrenom(capitalizeWords(e.target.value))} autoComplete="given-name" />
            </label>
            <label><span className="ui-label">Nom</span>
              <input className="input-luxe" value={nom} onChange={e => setNom(e.target.value.toUpperCase())} autoComplete="family-name" />
            </label>
          </div>
        )}
        <label><span className="ui-label">Adresse e-mail</span>
          <input className="input-luxe" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="nom@exemple.fr" autoComplete="email" />
        </label>
        <label><span className="ui-label">Mot de passe{!login && <em> (6 caractères minimum)</em>}</span>
          <input className="input-luxe" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete={login ? 'current-password' : 'new-password'} />
        </label>
        {!login && (
          <label><span className="ui-label">Confirmer le mot de passe</span>
            <input className="input-luxe" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} autoComplete="new-password" />
          </label>
        )}
        {resetSent && <p className="gate-note ok" role="status">Si un compte existe pour <strong>{email}</strong>, un e-mail vient de partir. Pensez à regarder dans les indésirables.</p>}
        {error && <p className="gate-note bad" role="alert">{error}</p>}
        <button type="submit" className="ui-btn primary grow" disabled={loading}>{loading ? 'Un instant…' : login ? 'Se connecter' : 'Créer mon compte'}</button>
        {login && <button type="button" className="gate-link" onClick={handleForgotPassword} disabled={loading}>Mot de passe oublié ?</button>}
      </form>
      <p className="gate-switch">
        {login ? 'Pas encore de compte ?' : 'Déjà un compte ?'}{' '}
        <button type="button" className="gate-link" onClick={() => switchTab(login ? 'signup' : 'login')}>{login ? 'Créer un compte' : 'Se connecter'}</button>
      </p>
    </EntryScreen>
  )
}
