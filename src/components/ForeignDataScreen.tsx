import { useState } from 'react'

interface Props {
  onSignOut: () => Promise<unknown>
  onErase: () => Promise<unknown>
}

/** L'appareil contient le travail non envoyé d'un autre compte : ni affiché, ni mélangé. */
export function ForeignDataScreen({ onSignOut, onErase }: Props) {
  const [busy, setBusy] = useState(false)
  const run = (action: () => Promise<unknown>) => {
    setBusy(true)
    void action().finally(() => setBusy(false))
  }
  const button = { width: '100%', padding: '0.8rem', borderRadius: 'var(--radius-lg)', fontWeight: 700, fontSize: '1rem', cursor: 'pointer' }

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
      <div style={{ maxWidth: 400, display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <h1 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--primary-dark)' }}>Données d'un autre compte</h1>
        <p style={{ margin: 0, fontSize: '1rem', lineHeight: 1.5 }}>
          Cet appareil contient des données patient d'un autre compte, pas encore enregistrées dans le cloud.
          Reconnectez-vous avec ce compte pour les enregistrer.
        </p>
        <button disabled={busy} onClick={() => run(onSignOut)} style={{ ...button, background: 'var(--primary)', color: 'white', border: 'none' }}>
          Changer de compte
        </button>
        <button disabled={busy}
          onClick={() => {
            if (window.confirm('Effacer définitivement les données non enregistrées de l\'autre compte ?')) run(onErase)
          }}
          style={{ ...button, background: 'transparent', color: 'var(--danger)', border: '1px solid var(--danger)' }}>
          Effacer ces données et continuer
        </button>
      </div>
    </div>
  )
}
