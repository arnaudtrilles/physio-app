import { useState } from 'react'
import { ConfirmDialog } from '../../design/ui'
import type { BilanRecord } from '../../types'

interface Props {
  patientKey: string
  bilans: BilanRecord[]
  followUps: number
  sessions: number
  letters: number
  documents: number
  onConfirm: () => void
  onCancel: () => void
}

const count = (n: number, one: string, many = `${one}s`) => (n > 0 ? `${n} ${n > 1 ? many : one}` : '')

/** Dernière étape avant l'effacement d'un dossier : irréversible, donc case à cocher. */
export function DeletePatientDialog({ patientKey, bilans, followUps, sessions, letters, documents, onConfirm, onCancel }: Props) {
  const [understood, setUnderstood] = useState(false)
  const content = [
    count(bilans.length + followUps, 'bilan'), count(sessions, 'séance'),
    count(letters, 'courrier'), count(documents, 'document'),
  ].filter(Boolean).join(', ')
  // Le dossier est rangé par nom et prénom : deux homonymes partagent le même.
  const births = [...new Set(bilans.map(b => b.dateNaissance?.trim()).filter(Boolean))]

  return (
    <ConfirmDialog danger disabled={!understood} title={`Supprimer ${patientKey} ?`} confirmLabel="Supprimer" onCancel={onCancel} onConfirm={onConfirm}>
      <p>Tout son dossier sera effacé de vos appareils et du cloud{content && ` : ${content}`}. Personne ne pourra le récupérer.</p>
      {births.length > 1 && (
        <p style={{ marginTop: 8, color: 'var(--danger)', fontWeight: 600 }}>
          Attention, ce nom correspond à plusieurs dates de naissance ({births.join(', ')}) : tous ces dossiers seront supprimés.
        </p>
      )}
      <p style={{ marginTop: 8 }}>Si vous devez conserver ce dossier, archivez le patient ou exportez d’abord ses bilans depuis votre profil.</p>
      <label style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14, minHeight: 44, fontWeight: 600, color: 'var(--text-main)' }}>
        <input type="checkbox" checked={understood} onChange={e => setUnderstood(e.target.checked)} style={{ width: 22, height: 22, flexShrink: 0 }} />
        Je comprends que c’est définitif
      </label>
    </ConfirmDialog>
  )
}
