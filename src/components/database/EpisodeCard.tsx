import { AiProgress } from '../ui/AiProgress'
import { formatMeasures } from '../session/sessionModel'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { BilanIntermediaireRecord, BilanRecord, BilanType, NoteSeanceRecord } from '../../types'
import { isInEpisode } from '../../lib/treatmentEpisodes'
import { DEFAULT_ZONE_FOR_BILAN, getBilanType } from '../../utils/bilanRouter'
import { ZONE_NAMES } from '../../utils/patientOverview'
import { parseFrDate } from '../../utils/parseFrDate'
import {
  IconActivity, IconBookOpen, IconCheckCircle, IconChevronDown, IconClipboard, IconDumbbell, IconEdit,
  IconFileText, IconFlag, IconLockOpen, IconMoreH, IconPlus, IconRefresh, IconSparkles, IconTrash, IconTrendUp,
} from '../../design/icons'
import { ConfirmDialog } from '../../design/ui'
import { ActionSheet, type ActionItem } from '../../design/sheets'
import { bilanPain, intermPain, toNumber } from '../../utils/painPoints'
import { EvolutionChart, type EvolutionPoint } from '../EvolutionChart'
import { ScoreEvolutionChart } from '../ScoreEvolutionChart'
import { TreatmentBodyChart } from '../TreatmentBodyChart'
import { ZoneIcon } from '../shared/ZonePicker'
import { useDatabaseContext, type TreatmentEpisode } from './DatabaseContext'
import { LecturePanel } from './LecturePanel'
import { RaisonnementSheet } from './RaisonnementSheet'
import { factGroups, hasRaisonnement, STATUTS } from '../../utils/raisonnement'
import { useDossierActions, type LectureDoc } from './useDossierActions'
import { flagsAnsweredYes } from '../../utils/bilanContent'
import { measureTrends } from '../../utils/measureTrends'

const RECENT_ENTRIES = 6

type Entry = { key: string; date: string; id: number; createdAt?: string; pain: number | null } & (
  | { kind: 'bilan'; title: string; record: BilanRecord; num: number }
  | { kind: 'interm' | 'sortie'; title: string; record: BilanIntermediaireRecord }
  | { kind: 'note'; title: string; record: NoteSeanceRecord }
)

const ENTRY_STYLE = {
  bilan: { tone: 'primary', Icon: IconClipboard, chart: 'bilan' },
  interm: { tone: 'interm', Icon: IconRefresh, chart: 'intermediaire' },
  sortie: { tone: 'success', Icon: IconFlag, chart: 'intermediaire' },
  note: { tone: 'seance', Icon: IconActivity, chart: 'note' },
} as const

interface EpisodeCardProps {
  patientKey: string
  zone: BilanType
  episode: TreatmentEpisode
  episodeCount: number
}

/** Une prise en charge : état de la douleur, dernière séance, puis tout l'historique, le plus récent en haut. */
export function EpisodeCard({ patientKey, zone, episode, episodeCount }: EpisodeCardProps) {
  const {
    dbPrescriptions, expandedClosedEpisodes, setExpandedClosedEpisodes, openTimelineKey, toggleTimeline,
    closeTreatment, reopenTreatment, deleteClosedEpisode, isZoneCollapsed, toggleZoneCollapsed,
    getPatientBilans, getPatientIntermediaires, getPatientNotes,
  } = useDatabaseContext()
  const actions = useDossierActions()
  const [confirming, setConfirming] = useState<'close' | 'reopen' | 'delete' | null>(null)
  const [showAll, setShowAll] = useState(false)

  const records = getPatientBilans(patientKey)
  const inZone = (r: { bilanType?: BilanType; zone?: string }) => (r.bilanType ?? getBilanType(r.zone ?? '')) === zone
  const bilans = records.filter(b => !(b.status === 'incomplet' && !b.bilanData) && inZone(b) && isInEpisode(episode, b, b.dateBilan))
  const interms = getPatientIntermediaires(patientKey).filter(r => inZone(r) && isInEpisode(episode, r, r.dateBilan))
  const notes = getPatientNotes(patientKey).filter(n => inZone(n) && isInEpisode(episode, n, n.dateSeance))
  const prescriptions = (dbPrescriptions.find(p => p.patientKey === patientKey)?.prescriptions ?? [])
    .filter(pr => pr.bilanType === zone && isInEpisode(episode, pr, pr.datePrescription))
  const label = (zone === 'generique' && prescriptions[0]?.customLabel) || (ZONE_NAMES[zone] ?? zone)

  let intermNum = 0
  const entries: Entry[] = [
    ...bilans.map((record, i): Entry => ({ kind: 'bilan', key: `bilan-${record.id}`, title: `Bilan n°${i + 1}`, num: i + 1, date: record.dateBilan, id: record.id, createdAt: record.createdAt, pain: bilanPain(record), record })),
    ...interms.map((record): Entry => ({
      kind: record.type === 'sortie' ? 'sortie' : 'interm', key: `interm-${record.id}`,
      title: record.type === 'sortie' ? 'Bilan de sortie' : `Bilan intermédiaire n°${++intermNum}`,
      date: record.dateBilan, id: record.id, createdAt: record.createdAt, pain: intermPain(record), record,
    })),
    ...notes.map((record): Entry => ({ kind: 'note', key: `note-${record.id}`, title: `Séance n°${record.numSeance}`, date: record.dateSeance, id: record.id, createdAt: record.createdAt, pain: toNumber(record.data.eva), record })),
  ].sort((a, b) =>
    parseFrDate(b.date) - parseFrDate(a.date)
    || (Date.parse(b.createdAt ?? '') || 0) - (Date.parse(a.createdAt ?? '') || 0)
    || b.id - a.id)

  const measured = entries.filter(e => e.pain !== null).reverse()
  const points = measured.map((e): EvolutionPoint => ({ date: e.date, value: e.pain!, kind: ENTRY_STYLE[e.kind].chart, label: `${e.title} · ${e.date}` }))
  const firstPain = measured[0]?.pain ?? null
  const lastPain = measured[measured.length - 1]?.pain ?? null
  const painColor = firstPain === null || lastPain === null || firstPain === lastPain ? 'var(--text-main)' : lastPain < firstPain ? 'var(--success)' : 'var(--danger)'

  const closed = !episode.isActive
  const closedKey = episode.closure ? `${patientKey}::${zone}::${episode.closure.id}` : ''
  const open = closed ? expandedClosedEpisodes.has(closedKey) : !isZoneCollapsed(patientKey, zone)
  const toggle = () => {
    if (!closed) { toggleZoneCollapsed(patientKey, zone); return }
    setExpandedClosedEpisodes(prev => {
      const next = new Set(prev)
      if (!next.delete(closedKey)) next.add(closedKey)
      return next
    })
  }

  const patient = bilans[0] ?? records[0]
  const bodyChart = (bilans[0]?.bilanData?.douleur as { bodyChart?: string } | undefined)?.bodyChart
  const counts = [
    notes.length > 0 && `${notes.length} séance${notes.length > 1 ? 's' : ''}`,
    bilans.length + interms.length > 0 && `${bilans.length + interms.length} bilan${bilans.length + interms.length > 1 ? 's' : ''}`,
    entries.length > 0 && `depuis le ${entries[entries.length - 1].date}`,
  ].filter(Boolean).join(' · ')
  const lastNote = !closed ? notes[notes.length - 1] : undefined
  const shown = showAll ? entries : entries.slice(0, RECENT_ENTRIES)
  const reportable = bilans.filter(b => b.status === 'complet').length + interms.length + notes.length >= 2

  return (
    <section className="ui-card care" aria-label={label}>
      <button type="button" className="care-head" aria-expanded={open} onClick={toggle}>
        <span className={`ui-avatar tone-${closed ? 'muted' : 'primary'}`}><ZoneIcon zone={DEFAULT_ZONE_FOR_BILAN[zone] === 'Rachis Cervical' ? 'Cervicales' : DEFAULT_ZONE_FOR_BILAN[zone]} size={23} /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="care-title">
            {label}
            {episodeCount > 1 && <span className="ui-badge tone-muted">Épisode {episode.idx + 1}</span>}
            {closed && <span className="ui-badge tone-success"><IconCheckCircle size={13} />Terminée</span>}
          </span>
          <span className="ui-row-sub" style={{ display: 'block', whiteSpace: 'normal' }}>{counts || 'Aucun rendez-vous'}</span>
        </span>
        {lastPain !== null && (
          <span className="care-pain" style={{ color: painColor }}>
            <b>{firstPain !== lastPain && measured.length > 1 ? `${firstPain} → ${lastPain}` : lastPain}</b>
            <small>Douleur /10</small>
          </span>
        )}
        <IconChevronDown size={19} style={{ color: 'var(--text-faint)', flexShrink: 0, transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 0.2s' }} />
      </button>

      {open && (
        <div className="care-body">
          {closed && episode.closure && (
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Terminée le {new Date(episode.closure.closedAt).toLocaleDateString('fr-FR')}. Les analyses des autres zones n’en gardent qu’un résumé en antécédent.
            </p>
          )}
          {lastNote && <LastSession note={lastNote} />}
          <EvolutionChart points={points} />
          <ScoreEvolutionChart bilans={bilans} intermediaires={interms} />
          {bodyChart && <TreatmentBodyChart drawing={bodyChart} />}

          {entries.length > 0 ? (
            <div>
              <div className="ui-section-head"><h3>Historique</h3></div>
              <div className="timeline">
                {shown.map(entry => <TimelineEntry key={entry.key} entry={entry} interms={interms} notes={notes} open={openTimelineKey === entry.key} onToggle={() => toggleTimeline(entry.key)} />)}
              </div>
              {entries.length > RECENT_ENTRIES && (
                <button type="button" className="ui-link" onClick={() => setShowAll(v => !v)}>
                  {showAll ? 'Réduire l’historique' : `Voir les ${entries.length - RECENT_ENTRIES} plus anciens`}
                </button>
              )}
            </div>
          ) : patient && (
            <button type="button" className="ui-btn soft" onClick={() => actions.newBilan(patient, zone)}><IconPlus size={18} />Commencer le bilan</button>
          )}

          <div className="ui-row-actions">
            {reportable && patient && (
              <button type="button" className="ui-btn small" onClick={() => actions.evolutionReport(patient, zone)}><IconTrendUp size={17} />Rapport d’évolution</button>
            )}
            {!closed && entries.length > 0 && (
              <button type="button" className="ui-btn small" onClick={() => setConfirming('close')}><IconCheckCircle size={17} />Terminer la prise en charge</button>
            )}
            {closed && (
              <>
                <button type="button" className="ui-btn small" onClick={() => setConfirming('reopen')}><IconLockOpen size={17} />Reprendre</button>
                <button type="button" className="ui-btn small" style={{ color: 'var(--danger)' }} onClick={() => setConfirming('delete')}><IconTrash size={17} />Supprimer</button>
              </>
            )}
          </div>
        </div>
      )}

      {confirming === 'close' && (
        <ConfirmDialog title={`Terminer la prise en charge « ${label} » ?`} confirmLabel="Terminer" onCancel={() => setConfirming(null)}
          onConfirm={() => { closeTreatment(patientKey, zone, bilans[0]?.zone); setConfirming(null) }}>
          Tout l’historique est conservé et vous pourrez la reprendre à tout moment.
        </ConfirmDialog>
      )}
      {confirming === 'reopen' && (
        <ConfirmDialog title={`Reprendre « ${label} » ?`} confirmLabel="Reprendre" onCancel={() => setConfirming(null)}
          onConfirm={() => { reopenTreatment(patientKey, zone, episode); setConfirming(null) }}>
          La prise en charge est rouverte avec tout son historique.
        </ConfirmDialog>
      )}
      {confirming === 'delete' && (
        <ConfirmDialog danger title={`Supprimer « ${label} » définitivement ?`} confirmLabel="Supprimer" onCancel={() => setConfirming(null)}
          onConfirm={() => { deleteClosedEpisode(patientKey, zone, episode); setConfirming(null) }}>
          Les {entries.length} bilans et séances de cette prise en charge, ainsi que ses ordonnances, seront perdus.
        </ConfirmDialog>
      )}
    </section>
  )
}

/** Ce qu'il faut avoir en tête avant de commencer la séance suivante. */
function LastSession({ note }: { note: NoteSeanceRecord }) {
  const { interventions, detailDosage, prochaineEtape, notePlan, tolerance } = note.data
  const done = [...(interventions ?? []), detailDosage].filter(Boolean).join(', ')
  const plan = [...(prochaineEtape ?? []), notePlan].filter(Boolean).join(', ')
  if (!done && !plan) return null
  return (
    <div className="recall">
      <h4>Dernière séance, le {note.dateSeance}</h4>
      {done && <p><b>Fait :</b> {done}{tolerance && ` (${tolerance.toLowerCase()})`}</p>}
      {plan && <p><b>Prévu ensuite :</b> {plan}</p>}
    </div>
  )
}

function Tile({ icon, children, onClick, busy, task }: { icon: ReactNode; children: ReactNode; onClick: () => void; busy?: boolean; task?: string }) {
  return <button type="button" className="tile" onClick={onClick} disabled={busy}>{busy ? <AiProgress task={task} size={30} /> : <>{icon}{children}</>}</button>
}

interface FollowUps { interms: BilanIntermediaireRecord[]; notes: NoteSeanceRecord[] }

function TimelineEntry({ entry, interms, notes, open, onToggle }: FollowUps & { entry: Entry; open: boolean; onToggle: () => void }) {
  const { tone, Icon } = ENTRY_STYLE[entry.kind]
  const incomplete = entry.kind !== 'note' && entry.record.status === 'incomplet'
  const preview = entry.kind === 'note' && !open ? entry.record.data.interventions?.join(', ') : ''

  // Ouvrir une ligne en bas d'écran ne doit pas cacher ce qu'elle contient.
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { if (open) box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [open])

  return (
    <div className="entry" ref={box}>
      <span className={`entry-icon tone-${tone}`}><Icon size={18} /></span>
      <button type="button" className="entry-main" aria-expanded={open} onClick={onToggle}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="entry-title">
            {entry.title}
            {entry.kind === 'bilan' && entry.record.customLabel && <em> : {entry.record.customLabel}</em>}
          </span>
          <span className="entry-sub">{[entry.date, entry.pain !== null && `EVN ${entry.pain}`, preview].filter(Boolean).join(' · ')}</span>
        </span>
        {incomplete && <span className="ui-badge tone-warning">À terminer</span>}
        <IconChevronDown size={17} style={{ color: 'var(--text-faint)', flexShrink: 0, transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 0.2s' }} />
      </button>
      {open && (
        <div className="entry-panel">
          {entry.kind === 'bilan' ? <BilanPanel record={entry.record} num={entry.num} interms={interms} notes={notes} /> : entry.kind === 'note' ? <NotePanel note={entry.record} /> : <IntermPanel rec={entry.record} />}
        </div>
      )}
    </div>
  )
}

/** Ce qui sert moins souvent : rangé derrière une seule tuile, avec une explication. */
function MoreTile({ title, actions }: { title: string; actions: ActionItem[] }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Tile icon={<IconMoreH size={21} />} onClick={() => setOpen(true)}>Plus</Tile>
      <ActionSheet open={open} onClose={() => setOpen(false)} title={title} actions={actions} />
    </>
  )
}

const edit = (onClick: () => void): ActionItem => ({ label: 'Modifier', description: 'Reprendre la saisie', icon: <IconEdit size={19} />, onClick })
const removal = (onClick: () => void): ActionItem => ({ label: 'Supprimer', tone: 'danger', icon: <IconTrash size={19} />, onClick })
const exercises = (onClick: () => void): ActionItem => ({ label: 'Exercices à la maison', description: 'Une fiche claire à remettre au patient', icon: <IconDumbbell size={19} />, onClick })

/** Lecture du dossier : le résultat, et la tuile qui la lance. */
function useLecture(doc: LectureDoc) {
  const { lectureSource, readDossier } = useDossierActions()
  const [busy, setBusy] = useState(false)
  const { lecture } = doc.record
  const data = doc.kind === 'seance' ? undefined : doc.kind === 'bilan' ? doc.record.bilanData : doc.record.data
  const source = lecture && lectureSource(doc)
  return {
    panel: lecture && source && (
      <LecturePanel lecture={lecture} flags={flagsAnsweredYes(data)} outdated={source.hash !== lecture.sourceHash}
        trends={doc.kind === 'suivi' ? measureTrends(data, source.baseline) : []} />
    ),
    tile: (
      <Tile icon={<IconSparkles size={21} />} busy={busy} task="Lecture du dossier" onClick={async () => { setBusy(true); await readDossier(doc); setBusy(false) }}>
        {lecture ? 'Relire' : 'Lecture du dossier'}
      </Tile>
    ),
  }
}

function BilanPanel({ record, num, interms, notes }: FollowUps & { record: BilanRecord; num: number }) {
  const { exportBilanFromRecord, exportingRecordId, setDb, setDeletingBilanId, setResumeBilan } = useDatabaseContext()
  const { editBilan, openReport, bilanExercises } = useDossierActions()
  const [title, setTitle] = useState<string | null>(null)
  const [reasoning, setReasoning] = useState(false)
  const lecture = useLecture({ kind: 'bilan', record })
  const remove = () => setDeletingBilanId(record.id)

  if (record.status === 'incomplet') {
    return (
      <>
        <button type="button" className="ui-btn primary" onClick={() => editBilan(record)}>Reprendre le bilan</button>
        <div className="quiet-actions"><button type="button" className="danger" onClick={remove}><IconTrash size={15} />Supprimer</button></div>
      </>
    )
  }

  const since = (date: string) => parseFrDate(date) >= parseFrDate(record.dateBilan)
  const saveTitle = () => {
    const customLabel = title?.trim() || undefined
    setDb(prev => prev.map(r => (r.id === record.id ? { ...r, customLabel } : r)))
    setTitle(null)
  }
  return (
    <>
      {hasRaisonnement(record.raisonnement) && (
        <div className="entry-detail">
          {record.raisonnement.hypotheses.filter(h => h.texte.trim()).map(h => <p key={h.id}><b>{STATUTS.find(s => s.id === h.statut)!.label} :</b> {h.texte}</p>)}
          {record.raisonnement.conclusion?.trim() && <p><b>Conclusion :</b> {record.raisonnement.conclusion}</p>}
        </div>
      )}
      {reasoning && (
        <RaisonnementSheet initial={record.raisonnement} onClose={() => setReasoning(false)}
          groups={factGroups(record, interms.filter(r => since(r.dateBilan)), notes.filter(n => since(n.dateSeance)))}
          onSave={raisonnement => setDb(prev => prev.map(r => (r.id === record.id ? { ...r, raisonnement } : r)))} />
      )}
      {lecture.panel}
      <div className="tiles">
        {lecture.tile}
        <Tile icon={<IconFlag size={21} />} onClick={() => setReasoning(true)}>Raisonnement</Tile>
        <Tile icon={<IconFileText size={21} />} task="Bilan PDF" busy={exportingRecordId === record.id} onClick={() => exportBilanFromRecord(record)}>Bilan PDF</Tile>
        <MoreTile title={`Bilan n°${num}`} actions={[
          { label: 'Compte rendu', description: 'Le bilan remis en forme, à lire à l’écran', icon: <IconClipboard size={19} />, onClick: () => openReport(record) },
          { label: 'Résumé', description: 'L’essentiel du bilan en un coup d’œil', icon: <IconBookOpen size={19} />, onClick: () => setResumeBilan({ record, bilanNum: num }) },
          exercises(() => bilanExercises(record)),
          edit(() => editBilan(record)),
          { label: record.customLabel ? 'Renommer' : 'Donner un titre', icon: <IconFlag size={19} />, onClick: () => setTitle(record.customLabel ?? '') },
          removal(remove),
        ]} />
      </div>
      {title !== null && (
        <form style={{ display: 'flex', gap: 8 }} onSubmit={e => { e.preventDefault(); saveTitle() }}>
          <input autoFocus aria-label="Titre du bilan" className="input-luxe" style={{ flex: 1, minWidth: 0, padding: '0 14px', height: 46 }} placeholder="Ex. : tendinopathie de la coiffe" value={title} onChange={e => setTitle(e.target.value)} />
          <button type="submit" className="ui-btn primary small" style={{ minHeight: 46 }}>OK</button>
        </form>
      )}
    </>
  )
}

function IntermPanel({ rec }: { rec: BilanIntermediaireRecord }) {
  const { exportingRecordId, setDeletingIntermediaireId } = useDatabaseContext()
  const { editInterm, exportInterm, intermExercises } = useDossierActions()
  const lecture = useLecture({ kind: rec.type === 'sortie' ? 'sortie' : 'suivi', record: rec })
  const remove = () => setDeletingIntermediaireId(rec.id)

  if (rec.status === 'incomplet') {
    return (
      <>
        <button type="button" className="ui-btn primary" onClick={() => editInterm(rec)}>Reprendre le bilan</button>
        <div className="quiet-actions"><button type="button" className="danger" onClick={remove}><IconTrash size={15} />Supprimer</button></div>
      </>
    )
  }
  return (
    <>
      {lecture.panel}
      <div className="tiles">
        {lecture.tile}
        <Tile icon={<IconFileText size={21} />} task="Bilan PDF" busy={exportingRecordId === rec.id} onClick={() => exportInterm(rec)}>Bilan PDF</Tile>
        <MoreTile title={rec.type === 'sortie' ? 'Bilan de sortie' : 'Bilan intermédiaire'} actions={[
          ...(rec.type === 'sortie' ? [] : [exercises(() => intermExercises(rec))]), edit(() => editInterm(rec)), removal(remove),
        ]} />
      </div>
    </>
  )
}

function NotePanel({ note }: { note: NoteSeanceRecord }) {
  const { setDeletingNoteSeanceId } = useDatabaseContext()
  const { editNote, noteExercises } = useDossierActions()
  const lecture = useLecture({ kind: 'seance', record: note })
  const d = note.data
  // Analyse d'avant la lecture du dossier : affichée tant qu'elle n'est pas remplacée.
  const ai = note.lecture ? undefined : note.analyseIA
  const lines: [string, string | undefined][] = [
    ['Évolution', d.evolution],
    ['Traitement', d.interventions?.join(', ')],
    ['Tests et mesures', formatMeasures(d.mesures)],
    ['Dosage', d.detailDosage],
    ['Tolérance', [d.tolerance, d.toleranceDetail].filter(Boolean).join(', ')],
    ['Ressenti', d.noteSubjective],
    ['Suite prévue', d.prochaineEtape?.join(', ')],
    ['Note', d.notePlan],
  ]
  return (
    <>
      <div className="entry-detail">
        {lines.map(([label, value]) => value && <p key={label}><b>{label} :</b> {value}</p>)}
        {d.transcription && (
          <details className="ui-details"><summary>Transcription<IconChevronDown size={17} /></summary><p style={{ whiteSpace: 'pre-wrap' }}>{d.transcription}</p></details>
        )}
      </div>
      {lecture.panel}
      {ai && (
        <div className="entry-detail entry-ai">
          <h5>Analyse de la séance</h5>
          <p>{ai.resume}</p>
          <p>{ai.evolution}</p>
          {ai.vigilance.length > 0 && <p style={{ color: 'var(--danger)' }}><b style={{ color: 'inherit' }}>Vigilance :</b> {ai.vigilance.join(', ')}</p>}
          <p><b>À privilégier :</b> {ai.focus}</p>
          {ai.conseil && <p><b>Conseil :</b> {ai.conseil}</p>}
        </div>
      )}
      <div className="tiles">
        {lecture.tile}
        <Tile icon={<IconDumbbell size={21} />} onClick={() => noteExercises(note)}>Exercices</Tile>
        <MoreTile title={`Séance n°${note.numSeance}`} actions={[edit(() => editNote(note)), removal(() => setDeletingNoteSeanceId(note.id))]} />
      </div>
    </>
  )
}
