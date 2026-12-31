import { useState } from 'react'
import { BottomSheet } from '../../design/sheets'

// Les anciens dossiers portent une date JJ/MM/AAAA, que le champ date n'affiche pas.
const toIsoDate = (raw: string) => (raw.includes('/') ? raw.split('/').reverse().join('-') : raw)

export interface PatientEditValue {
  nom: string
  prenom: string
  dateNaissance: string
  sexe: '' | 'masculin' | 'feminin'
}

interface PatientEditModalProps {
  initial: PatientEditValue
  onCancel: () => void
  onSave: (next: PatientEditValue) => Promise<void> | void
}

export function PatientEditModal({ initial, onCancel, onSave }: PatientEditModalProps) {
  const [val, setVal] = useState<PatientEditValue>(initial)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string>('')

  const trimmedNom = val.nom.trim()
  const trimmedPrenom = val.prenom.trim()
  const canSave = trimmedNom.length >= 1 && trimmedPrenom.length >= 1 && !saving
  const dirty =
    trimmedNom !== initial.nom.trim() ||
    trimmedPrenom !== initial.prenom.trim() ||
    val.dateNaissance !== initial.dateNaissance ||
    val.sexe !== initial.sexe

  const submit = async () => {
    if (!canSave || !dirty) return
    setSaving(true)
    setErr('')
    try {
      await onSave({ ...val, nom: trimmedNom, prenom: trimmedPrenom })
    } catch (e) {
      setErr((e as Error).message || 'Échec de la modification')
      setSaving(false)
    }
  }

  return (
    <BottomSheet open onClose={onCancel} title="Identité du patient" maxHeight="88dvh"
      footer={
        <button type="button" className="ui-btn primary" style={{ width: '100%' }} onClick={submit} disabled={!canSave || !dirty}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
      }>
      <div className="ui-form">
        <label><span className="ui-label">Nom</span><input type="text" className="input-luxe" value={val.nom} onChange={e => setVal(v => ({ ...v, nom: e.target.value }))} /></label>
        <label><span className="ui-label">Prénom</span><input type="text" className="input-luxe" value={val.prenom} onChange={e => setVal(v => ({ ...v, prenom: e.target.value }))} /></label>
        <label><span className="ui-label">Date de naissance</span><input type="date" className="input-luxe" value={toIsoDate(val.dateNaissance)} onChange={e => setVal(v => ({ ...v, dateNaissance: e.target.value }))} /></label>
        <div>
          <span className="ui-label">Sexe</span>
          <div className="ui-tabs" style={{ marginTop: 0 }}>
            <button type="button" aria-selected={val.sexe === 'masculin'} onClick={() => setVal(v => ({ ...v, sexe: 'masculin' }))}>Masculin</button>
            <button type="button" aria-selected={val.sexe === 'feminin'} onClick={() => setVal(v => ({ ...v, sexe: 'feminin' }))}>Féminin</button>
          </div>
        </div>
        {err && <p role="alert" style={{ color: 'var(--danger)', fontSize: '0.925rem' }}>{err}</p>}
      </div>
    </BottomSheet>
  )
}
