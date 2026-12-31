import { useMemo, useState } from 'react'
import type { ProfileData } from '../../types'
import { IconActivity, IconChevronRight, IconClipboard, IconClock, IconPlus, IconRefresh, IconSearch } from '../../design/icons'
import { Avatar } from '../../design/ui'
import { buildFollowUps, matchesPatient, timeAgo, zonesLabel, type FollowUp, type PatientOverview } from '../../utils/patientOverview'
import { SessionPatientPicker } from '../patient/SessionPatientPicker'

type DashboardPageProps = {
  profile: ProfileData
  patients: PatientOverview[]
  /** Dates (ms) de toutes les séances et bilans des patients affichés. */
  visits: number[]
  onOpenPatient: (patientKey: string) => void
  onOpenProfile: () => void
  onAllPatients: () => void
  onNewPatient: () => void
  onNewSession: (patientKey: string) => void
}

const FOLLOW_UP_STYLE: Record<FollowUp['reason'], { tone: string; Icon: typeof IconClock }> = {
  unfinished: { tone: 'warning', Icon: IconClipboard },
  review: { tone: 'interm', Icon: IconRefresh },
  silent: { tone: 'muted', Icon: IconClock },
}
const FOLLOW_UPS_SHOWN = 4
const DAY = 86_400_000

export function DashboardPage({ profile, patients, visits, onOpenPatient, onOpenProfile, onAllPatients, onNewPatient, onNewSession }: DashboardPageProps) {
  const [now] = useState(() => Date.now())
  const [query, setQuery] = useState('')
  const [picking, setPicking] = useState(false)
  const [allFollowUps, setAllFollowUps] = useState(false)

  const recent = useMemo(() => patients.filter(p => p.lastVisit > 0).sort((a, b) => b.lastVisit - a.lastVisit).slice(0, 6), [patients])
  const followUps = useMemo(() => buildFollowUps(patients, now), [patients, now])
  const midnight = new Date(now).setHours(0, 0, 0, 0)
  const today = visits.filter(t => t >= midnight).length
  const week = visits.filter(t => t >= midnight - 6 * DAY).length
  const active = patients.filter(p => p.activeZones.length > 0).length
  const results = query.trim() ? patients.filter(p => matchesPatient(p, query)).slice(0, 6) : []

  return (
    <div className="scroll-area fade-in" style={{ paddingBottom: 28 }}>
      <div className="home-top">
        <header className="home-hero">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="home-date">{new Date(now).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
            <h1>Bonjour{(profile.prenom || profile.nom) && ` ${profile.prenom || profile.nom}`}</h1>
          </div>
          <button type="button" onClick={onOpenProfile} aria-label="Mon profil" style={{ borderRadius: '50%' }}>
            <Avatar name={`${profile.prenom ?? ''} ${profile.nom ?? ''}`} photo={profile.photo} large />
          </button>
        </header>
        <div style={{ paddingTop: 4 }}>
          <label className="ui-search" style={{ display: 'block' }}>
            <IconSearch size={19} />
            <input type="search" aria-label="Rechercher un patient" placeholder="Rechercher un patient" value={query} onChange={e => setQuery(e.target.value)} />
          </label>
          {query.trim() && (
            <div className="ui-card ui-list home-results">
              {results.map(p => <PatientRow key={p.key} patient={p} now={now} onClick={() => onOpenPatient(p.key)} />)}
              {results.length === 0 && <div className="ui-empty" style={{ padding: 24 }}>Aucun patient trouvé.</div>}
            </div>
          )}
        </div>
      </div>

      <div className="home-actions">
        <button type="button" className="ui-btn primary" disabled={patients.length === 0} onClick={() => setPicking(true)}>
          <IconActivity size={20} />Nouvelle séance
        </button>
        <button type="button" className="ui-btn" data-tutorial="new-patient-btn" onClick={onNewPatient}>
          <IconPlus size={20} />Nouveau patient
        </button>
      </div>

      {patients.length === 0 ? (
        <div className="ui-card ui-empty" style={{ marginTop: 14 }}>
          <span className="ui-avatar large tone-primary"><IconClipboard size={26} /></span>
          <strong>Votre premier dossier</strong>
          Ajoutez un patient pour commencer son bilan.
        </div>
      ) : (
        <>
          <div className="home-pulse">
            <span><b>{today}</b>aujourd’hui</span>
            <span><b>{week}</b>sur 7 jours</span>
            <span><b>{active}</b>suivi{active > 1 ? 's' : ''} en cours</span>
          </div>
          <div className="home-columns" style={{ marginTop: 10 }}>
            {followUps.length > 0 && (
              <section>
                <div className="ui-section-head">
                  <h2>À suivre</h2>
                  {followUps.length > FOLLOW_UPS_SHOWN && (
                    <button type="button" className="ui-link" onClick={() => setAllFollowUps(v => !v)}>{allFollowUps ? 'Réduire' : `Tout voir (${followUps.length})`}</button>
                  )}
                </div>
                <div className="ui-card ui-list">
                  {(allFollowUps ? followUps : followUps.slice(0, FOLLOW_UPS_SHOWN)).map(({ patient, reason, title }) => {
                    const { tone, Icon } = FOLLOW_UP_STYLE[reason]
                    return (
                      <button key={patient.key} type="button" className="ui-row" onClick={() => onOpenPatient(patient.key)}>
                        <span className={`ui-avatar tone-${tone}`}><Icon size={20} /></span>
                        <span className="ui-row-text">
                          <span className="ui-row-title" style={{ display: 'block' }}>{patient.key}</span>
                          <span className="ui-row-sub" style={{ display: 'block' }}>{title}</span>
                        </span>
                        <IconChevronRight size={18} style={{ color: 'var(--text-faint)', flexShrink: 0 }} />
                      </button>
                    )
                  })}
                </div>
              </section>
            )}
            {recent.length > 0 && (
              <section>
                <div className="ui-section-head">
                  <h2>Patients récents</h2>
                  <button type="button" className="ui-link" onClick={onAllPatients}>Tous les patients</button>
                </div>
                <div className="ui-card ui-list">
                  {recent.map(p => (
                    <div key={p.key} className="ui-row-wrap">
                      <PatientRow patient={p} now={now} onClick={() => onOpenPatient(p.key)} />
                      {p.activeZones.length > 0 && (
                        <button type="button" className="ui-btn soft small" onClick={() => onNewSession(p.key)} aria-label={`Nouvelle séance pour ${p.key}`}>
                          <IconPlus size={16} />Séance
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </>
      )}

      <SessionPatientPicker open={picking} patients={patients} now={now} onClose={() => setPicking(false)} onPick={key => { setPicking(false); onNewSession(key) }} />
    </div>
  )
}

function PatientRow({ patient, now, onClick }: { patient: PatientOverview; now: number; onClick: () => void }) {
  return (
    <button type="button" className="ui-row" onClick={onClick}>
      <Avatar name={patient.key} />
      <span className="ui-row-text">
        <span className="ui-row-title" style={{ display: 'block' }}>{patient.key}</span>
        <span className="ui-row-sub" style={{ display: 'block' }}>
          {[zonesLabel(patient.activeZones) || patient.motif, timeAgo(patient.lastVisit, now)].filter(Boolean).join(' · ') || 'Nouveau dossier'}
        </span>
      </span>
    </button>
  )
}
