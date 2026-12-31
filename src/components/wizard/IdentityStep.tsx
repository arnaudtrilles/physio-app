import { useState } from 'react'
import { ZoneIcon, ZONE_PICKER_ITEMS } from '../shared/ZonePicker'
import { IconChevronRight, IconClose, IconSearch } from '../../design/icons'
import { Avatar, ScreenHeader } from '../../design/ui'
import { pk } from '../../lib/syncEngine'
import { matchesPatient, zonesLabel, type PatientOverview } from '../../utils/patientOverview'

type IdentityFormData = {
  nom: string
  prenom: string
  dateNaissance: string
  sexe: '' | 'masculin' | 'feminin'
}

type PatientMode = 'new' | 'existing'

type IdentityStepProps = {
  formData: IdentityFormData
  updateField: (field: 'nom' | 'prenom' | 'dateNaissance', value: string) => void
  onSelectSexe: (sexe: 'masculin' | 'feminin') => void
  onPickExistingPatient: (patient: { nom: string; prenom: string; dateNaissance: string }) => void
  patientMode: PatientMode
  setPatientMode: (mode: PatientMode) => void
  selectedBodyZone: string | null
  setShowZonePopup: (open: boolean) => void
  stepProgress: number
  patients: PatientOverview[]
  onBack: () => void
  onQuit: () => void
  onNext: () => void
}

const MATCHES_SHOWN = 8

export function IdentityStep({
  formData, updateField, onSelectSexe, onPickExistingPatient, patientMode, setPatientMode,
  selectedBodyZone, setShowZonePopup, stepProgress, patients, onBack, onQuit, onNext,
}: IdentityStepProps) {
  const [query, setQuery] = useState('')
  const [choosing, setChoosing] = useState(false)
  const currentKey = formData.nom ? pk(formData.nom, formData.prenom || '') : ''
  const picked = !choosing && patients.find(p => p.key === currentKey)

  // Sans nom ni zone, le bilan serait inexploitable et l'IA inventerait ce qui manque.
  const missing = [
    !formData.nom?.trim() && 'le nom',
    !formData.prenom?.trim() && 'le prénom',
    patientMode === 'new' && !formData.sexe && 'le sexe',
    !selectedBodyZone && 'la zone',
  ].filter(Boolean)
  const zoneLabel = ZONE_PICKER_ITEMS.find(z => z.zone === selectedBodyZone)?.label ?? selectedBodyZone

  return (
    <div className="identity-screen fade-in">
      <ScreenHeader
        title="Identité du patient"
        onBack={onBack}
        actions={<button type="button" className="ui-icon-btn" onClick={onQuit} aria-label="Quitter"><IconClose size={20} /></button>}
      />
      <div className="progress-bar-wrap"><div className="progress-bar-fill" style={{ width: `${stepProgress}%` }} /></div>
      <div className="scroll-area" style={{ paddingBottom: 24 }}>
        <div className="ui-tabs" style={{ margin: '4px 0 22px' }}>
          <button type="button" aria-selected={patientMode === 'new'} onClick={() => setPatientMode('new')}>Nouveau patient</button>
          <button type="button" aria-selected={patientMode === 'existing'} onClick={() => setPatientMode('existing')}>Patient existant</button>
        </div>

        <div className="ui-form">
          {patientMode === 'existing' && (picked ? (
            <div className="ui-card ui-row-wrap">
              <div className="ui-row">
                <Avatar name={picked.key} />
                <span className="ui-row-text">
                  <span className="ui-row-title" style={{ display: 'block' }}>{picked.key}</span>
                  <span className="ui-row-sub" style={{ display: 'block' }}>{zonesLabel(picked.allZones) || 'Nouveau dossier'}</span>
                </span>
              </div>
              <button type="button" className="ui-btn soft small" onClick={() => setChoosing(true)}>Changer</button>
            </div>
          ) : (
            <div>
              <label className="ui-search" style={{ display: 'block', marginBottom: 10 }}>
                <IconSearch size={19} />
                <input type="search" aria-label="Rechercher un patient" placeholder="Nom ou prénom" value={query} onChange={e => setQuery(e.target.value)} />
              </label>
              <div className="ui-card ui-list">
                {patients.filter(p => matchesPatient(p, query)).sort((a, b) => b.lastVisit - a.lastVisit).slice(0, MATCHES_SHOWN).map(p => (
                  <button key={p.key} type="button" className="ui-row" onClick={() => { onPickExistingPatient(p); setChoosing(false) }}>
                    <Avatar name={p.key} />
                    <span className="ui-row-text">
                      <span className="ui-row-title" style={{ display: 'block' }}>{p.key}</span>
                      <span className="ui-row-sub" style={{ display: 'block' }}>{zonesLabel(p.allZones) || 'Nouveau dossier'}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}

          {patientMode === 'new' && (
            <>
              <div className="ui-form-pair">
                <label><span className="ui-label">Nom</span><input type="text" placeholder="Ex: Dupont" className="input-luxe" autoCapitalize="characters" value={formData.nom} onChange={e => updateField('nom', e.target.value)} /></label>
                <label><span className="ui-label">Prénom</span><input type="text" placeholder="Ex: Jean" className="input-luxe" value={formData.prenom} onChange={e => updateField('prenom', e.target.value)} /></label>
              </div>
              <label><span className="ui-label">Date de naissance</span><input type="date" className="input-luxe" value={formData.dateNaissance} onChange={e => updateField('dateNaissance', e.target.value)} /></label>
              <div>
                <span className="ui-label">Sexe</span>
                <div className="ui-tabs" style={{ margin: 0 }}>
                  <button type="button" aria-selected={formData.sexe === 'masculin'} onClick={() => onSelectSexe('masculin')}>Masculin</button>
                  <button type="button" aria-selected={formData.sexe === 'feminin'} onClick={() => onSelectSexe('feminin')}>Féminin</button>
                </div>
              </div>
            </>
          )}

          <div>
            <span className="ui-label">Zone du bilan</span>
            <button type="button" className="ui-card ui-row" onClick={() => setShowZonePopup(true)}>
              {selectedBodyZone && <span className="ui-avatar tone-primary"><ZoneIcon zone={selectedBodyZone} size={22} /></span>}
              <span className="ui-row-text" style={{ fontWeight: selectedBodyZone ? 650 : 400, color: selectedBodyZone ? 'var(--text-main)' : 'var(--text-muted)' }}>{zoneLabel ?? 'Sélectionner une zone…'}</span>
              <IconChevronRight size={18} style={{ color: 'var(--text-faint)', flexShrink: 0 }} />
            </button>
          </div>
        </div>
      </div>

      <div className="ui-action-bar" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
        {missing.length > 0 && <div style={{ textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-muted)' }}>Il manque {missing.join(', ')}.</div>}
        <button type="button" className="ui-btn primary" disabled={missing.length > 0} onClick={onNext}>Étape suivante</button>
      </div>
    </div>
  )
}
