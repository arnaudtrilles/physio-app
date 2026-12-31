import { useState } from 'react'
import { ConfirmDialog } from '../design/ui'
import { IconUsers } from '../design/icons'
import { EntryScreen } from './EntryScreen'

interface Props {
  onSignOut: () => Promise<unknown>
  onErase: () => Promise<unknown>
}

/** L'appareil contient le travail non envoyé d'un autre compte : ni affiché, ni mélangé. */
export function ForeignDataScreen({ onSignOut, onErase }: Props) {
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const run = (action: () => Promise<unknown>) => {
    setBusy(true)
    void action().finally(() => setBusy(false))
  }

  return (
    <EntryScreen icon={<IconUsers size={28} />} title="Données d’un autre compte" subtitle="Cet appareil contient des données patient d’un autre compte, pas encore enregistrées en ligne. Reconnectez-vous avec ce compte pour les enregistrer.">
      <div className="ui-form">
        <button type="button" className="ui-btn primary grow" disabled={busy} onClick={() => run(onSignOut)}>Changer de compte</button>
        <button type="button" className="gate-link danger" disabled={busy} onClick={() => setConfirming(true)}>Effacer ces données et continuer</button>
      </div>
      {confirming && (
        <ConfirmDialog title="Effacer ces données ?" confirmLabel="Effacer" danger onCancel={() => setConfirming(false)} onConfirm={() => { setConfirming(false); run(onErase) }}>
          Les données non enregistrées de l’autre compte seront définitivement perdues.
        </ConfirmDialog>
      )}
    </EntryScreen>
  )
}
