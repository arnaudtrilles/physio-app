import type { BilanIntermediaireRecord, BilanRecord, BilanType, ClosedTreatment, NoteSeanceRecord, PatientPrescription } from '../types'
import { pk } from '../lib/syncEngine'
import { isTreatmentClosed } from '../lib/treatmentEpisodes'
import { getBilanType } from './bilanRouter'
import { parseFrDate } from './parseFrDate'

export const ZONE_NAMES: Record<string, string> = {
  epaule: 'Épaule',
  cheville: 'Cheville',
  genou: 'Genou',
  hanche: 'Hanche',
  cervical: 'Rachis cervical',
  lombaire: 'Rachis lombaire',
  generique: 'Bilan général',
  geriatrique: 'Gériatrie',
  'drainage-lymphatique': 'Drainage lymphatique',
}

/** Au-delà, l'accueil propose de refaire le point. Repère d'organisation, pas une règle clinique. */
const SESSIONS_BEFORE_REVIEW = 10
const SILENT_AFTER_DAYS = 21
const SILENT_UNTIL_DAYS = 120
const DAY = 86_400_000

export interface PatientOverview {
  key: string
  nom: string
  prenom: string
  dateNaissance: string
  /** Prises en charge ouvertes. */
  activeZones: BilanType[]
  /** Toutes les zones déjà suivies, clôturées comprises. */
  allZones: BilanType[]
  /** Titre donné au dernier bilan ou pathologie, sinon chaîne vide. */
  motif: string
  sessions: number
  lastVisit: number
  /** Dossiers commencés mais non terminés, du plus récent au plus ancien. */
  unfinished: { kind: 'bilan' | 'intermediaire' | 'sortie'; date: string }[]
  /** Zone ouverte ayant le plus de séances depuis son dernier bilan. */
  sinceReview: { zone: BilanType; sessions: number } | null
}

export interface OverviewData {
  db: BilanRecord[]
  dbIntermediaires: BilanIntermediaireRecord[]
  dbNotes: NoteSeanceRecord[]
  dbPrescriptions: PatientPrescription[]
  dbClosedTreatments: ClosedTreatment[]
}

const typeOf = (r: { bilanType?: BilanType; zone?: string }): BilanType => r.bilanType ?? getBilanType(r.zone ?? '')

const groupBy = <T,>(items: T[], key: (item: T) => string) => {
  const map = new Map<string, T[]>()
  for (const item of items) {
    const k = key(item)
    const list = map.get(k)
    if (list) list.push(item)
    else map.set(k, [item])
  }
  return map
}

/** Une fiche patient sans bilan rempli : créée, mais ni bilan ni séance. */
export const isEmptyBilan = (r: BilanRecord) => r.status === 'incomplet' && !r.bilanData

/** Résumé de chaque patient de `db`, pour l'accueil et la liste. */
export function buildPatientOverviews(data: OverviewData): PatientOverview[] {
  const interms = groupBy(data.dbIntermediaires, r => r.patientKey)
  const notes = groupBy(data.dbNotes, r => r.patientKey)

  return Array.from(groupBy(data.db, r => pk(r.nom || 'Anonyme', r.prenom || ''))).map(([key, records]) => {
    const byId = [...records].sort((a, b) => a.id - b.id)
    const bilans = byId.filter(r => !isEmptyBilan(r))
    const patientInterms = interms.get(key) ?? []
    const patientNotes = notes.get(key) ?? []
    const allZones = [...new Set([...bilans, ...patientInterms, ...patientNotes].map(typeOf))]
    const activeZones = allZones.filter(z => !isTreatmentClosed(data, key, z))

    const reviews = activeZones.map(zone => {
      const lastReview = Math.max(0, ...[...bilans, ...patientInterms].filter(r => typeOf(r) === zone).map(r => parseFrDate(r.dateBilan)))
      return { zone, sessions: patientNotes.filter(n => typeOf(n) === zone && parseFrDate(n.dateSeance) >= lastReview).length }
    }).sort((a, b) => b.sessions - a.sessions)

    const labelled = [...byId].reverse()
    return {
      key,
      nom: byId[0].nom,
      prenom: byId[0].prenom,
      dateNaissance: byId[0].dateNaissance,
      activeZones,
      allZones,
      motif: labelled.find(r => r.customLabel)?.customLabel ?? labelled.find(r => r.pathologie)?.pathologie ?? '',
      sessions: bilans.length + patientInterms.length + patientNotes.length,
      lastVisit: Math.max(0, ...bilans.map(r => parseFrDate(r.dateBilan)), ...patientInterms.map(r => parseFrDate(r.dateBilan)), ...patientNotes.map(r => parseFrDate(r.dateSeance))),
      unfinished: [
        ...bilans.filter(r => r.status === 'incomplet').map(r => ({ kind: 'bilan' as const, date: r.dateBilan })),
        ...patientInterms.filter(r => r.status === 'incomplet').map(r => ({ kind: r.type === 'sortie' ? 'sortie' as const : 'intermediaire' as const, date: r.dateBilan })),
      ].sort((a, b) => parseFrDate(b.date) - parseFrDate(a.date)),
      sinceReview: reviews[0] && reviews[0].sessions > 0 ? reviews[0] : null,
    }
  })
}

export interface FollowUp {
  patient: PatientOverview
  reason: 'unfinished' | 'review' | 'silent'
  title: string
}

const UNFINISHED_LABEL = { bilan: 'Bilan initial à terminer', intermediaire: 'Bilan intermédiaire à terminer', sortie: 'Bilan de sortie à terminer' }

/** Ce qui attend une action du praticien, le plus concret d'abord ; une ligne par patient. */
export function buildFollowUps(patients: PatientOverview[], now: number): FollowUp[] {
  const unfinished: FollowUp[] = []
  const review: FollowUp[] = []
  const silent: FollowUp[] = []
  for (const patient of [...patients].sort((a, b) => b.lastVisit - a.lastVisit)) {
    const days = Math.floor((now - patient.lastVisit) / DAY)
    if (patient.unfinished.length > 0) {
      unfinished.push({ patient, reason: 'unfinished', title: `${UNFINISHED_LABEL[patient.unfinished[0].kind]} (${patient.unfinished[0].date.slice(0, 5)})` })
    } else if (patient.sinceReview && patient.sinceReview.sessions >= SESSIONS_BEFORE_REVIEW && days < SILENT_UNTIL_DAYS) {
      review.push({ patient, reason: 'review', title: `${patient.sinceReview.sessions} séances depuis le dernier bilan` })
    } else if (patient.activeZones.length > 0 && patient.lastVisit > 0 && days >= SILENT_AFTER_DAYS && days < SILENT_UNTIL_DAYS) {
      silent.push({ patient, reason: 'silent', title: `Pas de séance depuis ${Math.floor(days / 7)} semaines` })
    }
  }
  return [...unfinished, ...review, ...silent]
}

/** « Aujourd'hui », « Hier », « Il y a 3 jours »… */
export function timeAgo(ts: number, now: number): string {
  if (!ts) return ''
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  const days = Math.round((start.getTime() - ts) / DAY)
  if (days <= 0) return "Aujourd'hui"
  if (days === 1) return 'Hier'
  if (days < 7) return `Il y a ${days} jours`
  if (days < 14) return 'Il y a 1 semaine'
  if (days < 60) return `Il y a ${Math.floor(days / 7)} semaines`
  if (days < 365) return `Il y a ${Math.floor(days / 30)} mois`
  const years = Math.floor(days / 365)
  return `Il y a ${years} an${years > 1 ? 's' : ''}`
}

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** Recherche sans accents ni ordre imposé : « sophie mar » trouve MARTIN Sophie. */
export function matchesPatient(p: Pick<PatientOverview, 'key' | 'motif' | 'allZones'>, query: string): boolean {
  const haystack = fold([p.key, p.motif, ...p.allZones.map(z => ZONE_NAMES[z] ?? z)].join(' '))
  return fold(query).split(/\s+/).every(word => haystack.includes(word))
}

export const zonesLabel = (zones: BilanType[]) => zones.map(z => ZONE_NAMES[z] ?? z).join(', ')
