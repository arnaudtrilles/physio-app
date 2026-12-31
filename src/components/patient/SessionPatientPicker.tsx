import { useState } from 'react'
import { BottomSheet } from '../../design/sheets'
import { IconSearch } from '../../design/icons'
import { Avatar } from '../../design/ui'
import { matchesPatient, timeAgo, zonesLabel, type PatientOverview } from '../../utils/patientOverview'

interface Props {
  open: boolean
  patients: PatientOverview[]
  now: number
  onClose: () => void
  onPick: (patientKey: string) => void
}

/** « Nouvelle séance » depuis l'accueil : choisir le patient, les plus récents d'abord. */
export function SessionPatientPicker({ open, patients, now, onClose, onPick }: Props) {
  const [query, setQuery] = useState('')
  const matches = [...patients].sort((a, b) => b.lastVisit - a.lastVisit).filter(p => matchesPatient(p, query)).slice(0, 30)

  return (
    <BottomSheet open={open} onClose={onClose} title="Séance pour quel patient ?" maxHeight="82dvh">
      <label className="ui-search" style={{ display: 'block', marginBottom: 8 }}>
        <IconSearch size={19} />
        <input type="search" aria-label="Rechercher un patient" placeholder="Nom, prénom ou zone" value={query} onChange={e => setQuery(e.target.value)} />
      </label>
      <div style={{ margin: '0 -1.2rem' }}>
        {matches.map(p => (
          <button key={p.key} type="button" className="ui-row" onClick={() => onPick(p.key)}>
            <Avatar name={p.key} />
            <span className="ui-row-text">
              <span className="ui-row-title" style={{ display: 'block' }}>{p.key}</span>
              <span className="ui-row-sub" style={{ display: 'block' }}>
                {[zonesLabel(p.activeZones) || p.motif, timeAgo(p.lastVisit, now)].filter(Boolean).join(' · ') || 'Nouveau dossier'}
              </span>
            </span>
          </button>
        ))}
        {matches.length === 0 && <div className="ui-empty">Aucun patient ne correspond à « {query} ».</div>}
      </div>
    </BottomSheet>
  )
}
