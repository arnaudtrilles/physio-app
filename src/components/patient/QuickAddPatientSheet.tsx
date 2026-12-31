import { useState } from 'react'
import type { ReactNode } from 'react'
import { BODY_ZONES } from '../../utils/bilanRouter'
import { BottomSheet } from '../../design/sheets'
import { DictableTextarea } from '../VoiceMic'

export interface QuickAddPatient {
  nom: string
  prenom: string
  dateNaissance: string
  sexe: 'masculin' | 'feminin'
  zone: string
  evn: string
  pathologie: string
  notes: string
}

const EMPTY = { nom: '', prenom: '', dateNaissance: '', sexe: '', zone: '', evn: '', pathologie: '', notes: '' }

/** Patient déjà suivi ailleurs : le strict nécessaire pour noter des séances. */
export function QuickAddPatientSheet({ onClose, onAdd }: { onClose: () => void; onAdd: (patient: QuickAddPatient) => void }) {
  const [form, setForm] = useState(EMPTY)
  const set = (field: keyof typeof EMPTY) => (value: string) => setForm(prev => ({ ...prev, [field]: value }))
  const ready = form.nom.trim() && form.prenom.trim() && form.zone && form.sexe

  return (
    <BottomSheet
      open
      onClose={onClose}
      title="Patient déjà suivi"
      subtitle="Sans bilan initial, pour noter ses séances tout de suite"
      maxHeight="88dvh"
      footer={<button type="button" className="ui-btn primary" style={{ width: '100%' }} disabled={!ready} onClick={() => onAdd(form as QuickAddPatient)}>Ajouter le patient</button>}
    >
      <div className="ui-form">
        <div className="ui-form-pair">
          <Field label="Nom"><input type="text" className="input-luxe" placeholder="Ex: Dupont" autoCapitalize="characters" value={form.nom} onChange={e => set('nom')(e.target.value)} /></Field>
          <Field label="Prénom"><input type="text" className="input-luxe" placeholder="Ex: Jean" value={form.prenom} onChange={e => set('prenom')(e.target.value)} /></Field>
        </div>
        <div>
          <span className="ui-label">Sexe</span>
          <div className="ui-tabs" style={{ marginTop: 0 }}>
            <button type="button" aria-selected={form.sexe === 'masculin'} onClick={() => set('sexe')('masculin')}>Masculin</button>
            <button type="button" aria-selected={form.sexe === 'feminin'} onClick={() => set('sexe')('feminin')}>Féminin</button>
          </div>
        </div>
        <div>
          <span className="ui-label">Zone traitée</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {BODY_ZONES.map(zone => <button key={zone} type="button" className="ui-chip" aria-pressed={form.zone === zone} onClick={() => set('zone')(zone)}>{zone}</button>)}
          </div>
        </div>
        <Field label="Date de naissance" optional><input type="date" className="input-luxe" value={form.dateNaissance} onChange={e => set('dateNaissance')(e.target.value)} /></Field>
        <Field label="Motif" optional><input type="text" className="input-luxe" placeholder="Ex: Tendinopathie de la coiffe" value={form.pathologie} onChange={e => set('pathologie')(e.target.value)} /></Field>
        <Field label={form.evn ? `Douleur : ${form.evn}/10` : 'Douleur (EVN)'} optional={!form.evn}>
          <input type="range" min="0" max="10" step="1" value={form.evn || '0'} onChange={e => set('evn')(e.target.value)} style={{ width: '100%', accentColor: 'var(--primary)' }} />
        </Field>
        <div>
          <span className="ui-label">Notes <em>(facultatif)</em></span>
          <DictableTextarea className="input-luxe" rows={3} placeholder="Contexte, antécédents, où en est le traitement…" value={form.notes} onChange={e => set('notes')(e.target.value)} textareaStyle={{ resize: 'vertical' }} />
        </div>
      </div>
    </BottomSheet>
  )
}

function Field({ label, optional, children }: { label: string; optional?: boolean; children: ReactNode }) {
  return <label><span className="ui-label">{label}{optional && <em> (facultatif)</em>}</span>{children}</label>
}
