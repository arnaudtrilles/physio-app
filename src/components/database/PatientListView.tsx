import { useMemo, useState } from 'react'
import { computeAge } from '../../utils/clinicalPrompt'
import { matchesPatient, timeAgo, zonesLabel, type PatientOverview } from '../../utils/patientOverview'
import { IconArchive, IconCake, IconChevronRight, IconPlus, IconSearch, IconUsers } from '../../design/icons'
import { Avatar } from '../../design/ui'
import { useDatabaseContext } from './DatabaseContext'

const FILTERS = [
  { id: 'active', label: 'En cours', keep: (p: PatientOverview) => p.activeZones.length > 0 },
  { id: 'unfinished', label: 'À compléter', keep: (p: PatientOverview) => p.unfinished.length > 0 },
  { id: 'closed', label: 'Terminés', keep: (p: PatientOverview) => p.allZones.length > 0 && p.activeZones.length === 0 },
]
type FilterId = 'all' | (typeof FILTERS)[number]['id']

/** Liste des patients : recherche, filtres, tri par activité ou alphabétique. */
export function PatientListView() {
  const { patients, archivedPatients, restorePatient, setDeletingPatientKey, searchQuery, setSearchQuery, selectedPatient, setSelectedPatient, setShowAddPatientChoice, isBirthday } = useDatabaseContext()
  const [now] = useState(() => Date.now())
  const [filter, setFilter] = useState<FilterId>('all')
  const [byName, setByName] = useState(false)
  const [showArchived, setShowArchived] = useState(false)

  const shown = useMemo(() => {
    const keep = FILTERS.find(f => f.id === filter)?.keep ?? (() => true)
    return patients
      .filter(p => keep(p) && matchesPatient(p, searchQuery))
      .sort((a, b) => (byName ? 0 : b.lastVisit - a.lastVisit) || a.key.localeCompare(b.key, 'fr'))
  }, [patients, filter, searchQuery, byName])

  return (
    <>
      <div className="patients-tools">
        <label className="ui-search">
          <IconSearch size={19} />
          <input type="search" aria-label="Rechercher un patient" placeholder="Nom, prénom ou zone" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
        </label>
        <div className="ui-chips" role="group" aria-label="Filtrer les patients">
          <button type="button" className="ui-chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Tous<span>{patients.length}</span></button>
          {FILTERS.map(f => {
            const count = patients.filter(f.keep).length
            if (count === 0 && filter !== f.id) return null
            return <button key={f.id} type="button" className="ui-chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}<span>{count}</span></button>
          })}
        </div>
      </div>

      <div className="scroll-area" style={{ paddingBottom: 24 }}>
        {shown.length > 0 && (
          <div className="ui-section-head" style={{ minHeight: 36, fontSize: '0.975rem', color: 'var(--text-muted)' }}>
            <span>{shown.length} patient{shown.length > 1 ? 's' : ''}</span>
            <button type="button" className="ui-link" style={{ fontSize: '0.975rem' }} onClick={() => setByName(v => !v)}>
              {byName ? 'Tri : de A à Z' : 'Tri : vus récemment'}
            </button>
          </div>
        )}
        {shown.length > 0 ? (
          <div className="ui-card ui-list">
            {shown.map(p => {
              const age = computeAge(p.dateNaissance)
              return (
                <button key={p.key} type="button" className="ui-row" aria-current={p.key === selectedPatient ? 'true' : undefined} onClick={() => setSelectedPatient(p.key)}>
                  <Avatar name={p.key} />
                  <span className="ui-row-text">
                    <span className="ui-row-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.key}</span>
                      {isBirthday(p.dateNaissance) && <IconCake size={16} color="var(--warning)" style={{ flexShrink: 0 }} />}
                    </span>
                    <span className="ui-row-sub" style={{ display: 'block' }}>
                      {[age !== null && `${age} ans`, p.motif || zonesLabel(p.activeZones.length ? p.activeZones : p.allZones)].filter(Boolean).join(' · ')}
                    </span>
                    <span className="ui-row-sub" style={{ display: 'block', fontSize: '0.925rem' }}>
                      {p.sessions > 0 ? `${timeAgo(p.lastVisit, now)} · ${p.sessions} rendez-vous` : 'Nouveau dossier'}
                    </span>
                  </span>
                  {p.unfinished.length > 0
                    ? <span className="ui-badge tone-warning">À compléter</span>
                    : p.allZones.length > 0 && p.activeZones.length === 0 && <span className="ui-badge tone-muted">Terminé</span>}
                </button>
              )
            })}
          </div>
        ) : (
          <div className="ui-empty">
            <span className="ui-avatar large tone-primary"><IconUsers size={26} /></span>
            <strong>{patients.length === 0 ? 'Aucun patient pour le moment' : 'Aucun patient trouvé'}</strong>
            {patients.length === 0 ? 'Ajoutez votre premier patient pour commencer.' : 'Vérifiez l’orthographe ou changez de filtre.'}
            {patients.length === 0 && (
              <button type="button" className="ui-btn primary" onClick={() => setShowAddPatientChoice(true)}><IconPlus size={18} />Nouveau patient</button>
            )}
          </div>
        )}

        {archivedPatients.length > 0 && !searchQuery && (
          <>
            <button type="button" className="ui-btn" style={{ width: '100%', marginTop: 18 }} aria-expanded={showArchived} onClick={() => setShowArchived(v => !v)}>
              <IconArchive size={18} />Patients archivés ({archivedPatients.length})
              <IconChevronRight size={16} style={{ transform: showArchived ? 'rotate(90deg)' : undefined }} />
            </button>
            {showArchived && (
              <div className="ui-card ui-list" style={{ marginTop: 10 }}>
                {archivedPatients.map(key => (
                  <div key={key} className="ui-row" style={{ flexWrap: 'wrap', cursor: 'default' }}>
                    <span className="ui-row-text"><span className="ui-row-title">{key}</span></span>
                    <button type="button" className="ui-btn soft small" aria-label={`Restaurer ${key}`} onClick={() => restorePatient(key)}>Restaurer</button>
                    <button type="button" className="ui-btn small danger" aria-label={`Supprimer ${key}`} onClick={() => setDeletingPatientKey(key)}>Supprimer</button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </>
  )
}
