import type { BilanType, NoteSeanceRecord } from '../../types'
import { parseFrDate } from '../../utils/parseFrDate'

export type SessionData = NoteSeanceRecord['data']
export type SessionMeasure = NonNullable<SessionData['mesures']>[number]

export const EMPTY_SESSION: SessionData = {
  eva: '', observance: '', evolution: '', noteSubjective: '', interventions: [], detailDosage: '',
  tolerance: '', toleranceDetail: '', prochaineEtape: [], notePlan: '', exercicesDomicile: [], mesures: [],
}

export const EVOLUTIONS = ['Amélioré', 'Stable', 'Aggravé']
export const OBSERVANCES = ['Fait régulièrement', 'Irrégulièrement', 'Non fait']
export const TOLERANCES = ['Bien toléré', 'Partiellement toléré', 'Aggravation transitoire', 'Aggravation persistante']

// ── Rubriques facultatives ─────────────────────────────────────────────────

export type BlockId = 'tests' | 'suite' | 'exercices' | 'suivi' | 'dosage' | 'reaction'

export const BLOCKS: { id: BlockId; label: string }[] = [
  { id: 'tests', label: 'Tests et mesures' },
  { id: 'suivi', label: 'Évolution' },
  { id: 'dosage', label: 'Dosage' },
  { id: 'reaction', label: 'Réaction au traitement' },
  { id: 'suite', label: 'Pour la prochaine séance' },
  { id: 'exercices', label: 'Exercices à domicile' },
]

const BLOCKS_KEY = 'physio_seance_rubriques'

export function loadBlocks(): BlockId[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(BLOCKS_KEY) ?? '')
    if (Array.isArray(saved)) return BLOCKS.map(b => b.id).filter(id => saved.includes(id))
  } catch { /* premier usage ou réglage illisible */ }
  return ['suite']
}

export function saveBlocks(blocks: BlockId[]) {
  try { localStorage.setItem(BLOCKS_KEY, JSON.stringify(blocks)) } catch { /* stockage indisponible */ }
}

export function isBlockFilled(data: SessionData, id: BlockId): boolean {
  switch (id) {
    case 'tests': return (data.mesures ?? []).some(m => m.resultat.trim())
    case 'suivi': return !!(data.evolution || data.observance)
    case 'dosage': return !!data.detailDosage
    case 'reaction': return !!(data.tolerance || data.toleranceDetail)
    case 'suite': return !!data.notePlan || data.prochaineEtape.length > 0
    case 'exercices': return (data.exercicesDomicile ?? []).length > 0
  }
}

export function clearBlock(data: SessionData, id: BlockId): SessionData {
  switch (id) {
    case 'tests': return { ...data, mesures: [] }
    case 'suivi': return { ...data, evolution: '', observance: '' }
    case 'dosage': return { ...data, detailDosage: '' }
    case 'reaction': return { ...data, tolerance: '', toleranceDetail: '' }
    case 'suite': return { ...data, notePlan: '', prochaineEtape: [] }
    case 'exercices': return { ...data, exercicesDomicile: [] }
  }
}

// ── Suggestions tirées des séances déjà saisies ────────────────────────────

const TECHNIQUES = [
  'Mobilisation', 'Thérapie manuelle', 'Renforcement', 'Étirements', 'Proprioception', 'Massage',
  'Travail fonctionnel', 'Électrothérapie', 'Éducation thérapeutique',
]

const COMMON_TESTS = ['Périmètre', 'Force (MRC)', 'PSFS']
const TESTS: Record<BilanType, string[]> = {
  epaule: ['Flexion', 'Abduction', 'Rotation externe', 'Rotation interne', 'Hawkins', 'Neer', 'Jobe', 'Arc douloureux', 'Appréhension', 'Lift-off'],
  genou: ['Flexion', 'Extension', 'Lachman', 'Tiroir antérieur', 'McMurray', 'Thessaly', 'Noble', 'Choc rotulien', 'Squat unipodal', 'Hop test'],
  hanche: ['Flexion', 'Extension', 'Rotation interne', 'Rotation externe', 'FADIR', 'FABER', 'Thomas', 'Ober', 'Trendelenburg'],
  cheville: ['Flexion dorsale', 'Knee-to-wall', 'Tiroir antérieur', 'Talar tilt', 'Thompson', 'Squeeze test', 'Heel raise', 'Y-Balance'],
  cervical: ['Rotation droite', 'Rotation gauche', 'Flexion', 'Extension', 'Spurling', 'Distraction', 'ULNT 1', 'Menton-sternum'],
  lombaire: ['Doigts-sol', 'Schober', 'Lasègue', 'Slump test', 'Léri', 'Extension', 'FABER', 'Sorensen'],
  generique: ['Flexion', 'Extension', 'Appui unipodal', 'Test de marche 6 min'],
  geriatrique: ['TUG', 'Lever de chaise 30 s', 'Appui unipodal', 'Vitesse de marche', 'SPPB', 'Tinetti', 'Test de marche 6 min'],
  'drainage-lymphatique': ['Périmètre', 'Stemmer', 'Signe du godet', 'Volume'],
}

const same = (a: string, b: string) => a.trim().toLocaleLowerCase('fr') === b.trim().toLocaleLowerCase('fr')

export function addUnique(list: string[], value: string): string[] {
  const v = value.trim()
  return !v || list.some(x => same(x, v)) ? list : [...list, v]
}

function byUse(values: string[], defaults: string[], max: number): string[] {
  const count = new Map<string, number>()
  for (const v of values) if (v?.trim()) count.set(v.trim(), (count.get(v.trim()) ?? 0) + 1)
  const used = [...count].sort((a, b) => b[1] - a[1]).map(([v]) => v)
  return [...used, ...defaults].reduce(addUnique, [] as string[]).slice(0, max)
}

/** Les techniques que ce praticien note le plus souvent, puis celles de son profil, puis une base courante. */
export function suggestTechniques(history: NoteSeanceRecord[], own: string[] = []): string[] {
  return byUse(history.flatMap(n => n.data.interventions ?? []), [...own, ...TECHNIQUES], 12)
}

export function suggestTests(history: NoteSeanceRecord[], zone: BilanType): string[] {
  const used = history.filter(n => n.bilanType === zone).flatMap(n => (n.data.mesures ?? []).map(m => m.nom))
  return byUse(used, [...TESTS[zone], ...COMMON_TESTS], 40)
}

/** Séances du même patient et de la même zone, de la plus récente à la plus ancienne, avant celle qu'on édite. */
export function previousSessions(history: NoteSeanceRecord[], patientKey: string, zone: BilanType, zoneOf: (n: NoteSeanceRecord) => BilanType, current?: NoteSeanceRecord): NoteSeanceRecord[] {
  const order = (a: NoteSeanceRecord, b: NoteSeanceRecord) => parseFrDate(b.dateSeance) - parseFrDate(a.dateSeance) || b.id - a.id
  return history
    .filter(n => n.patientKey === patientKey && zoneOf(n) === zone && (!current || (n.id !== current.id && order(current, n) < 0)))
    .sort(order)
}

export function lastResult(previous: NoteSeanceRecord[], name: string): { resultat: string; date: string } | null {
  for (const n of previous) {
    const hit = (n.data.mesures ?? []).find(m => same(m.nom, name) && m.resultat.trim())
    if (hit) return { resultat: hit.resultat, date: n.dateSeance }
  }
  return null
}

export const formatMeasures = (mesures?: SessionMeasure[]) =>
  (mesures ?? []).filter(m => m.resultat.trim()).map(m => `${m.nom} : ${m.resultat}`).join(', ')

// ── Reprise d'une dictée ───────────────────────────────────────────────────

/** Complète la séance sans jamais effacer ce qui a déjà été saisi à la main. */
export function mergeDictation(data: SessionData, dictated: Partial<SessionData>, transcription: string): SessionData {
  const pick = (a: string, b?: string) => a || b || ''
  const join = (a: string, b?: string) => [a, b].filter(s => s?.trim()).join('\n')
  const mesures = [...(data.mesures ?? [])]
  for (const m of dictated.mesures ?? []) {
    const i = mesures.findIndex(x => same(x.nom, m.nom))
    if (i < 0) mesures.push(m)
    else if (!mesures[i].resultat.trim()) mesures[i] = { ...mesures[i], resultat: m.resultat }
  }
  return {
    ...data,
    eva: pick(data.eva, dictated.eva),
    evolution: pick(data.evolution, dictated.evolution),
    observance: pick(data.observance, dictated.observance),
    tolerance: pick(data.tolerance, dictated.tolerance),
    toleranceDetail: pick(data.toleranceDetail, dictated.toleranceDetail),
    detailDosage: join(data.detailDosage, dictated.detailDosage),
    noteSubjective: join(data.noteSubjective, dictated.noteSubjective),
    notePlan: join(data.notePlan, dictated.notePlan),
    interventions: (dictated.interventions ?? []).reduce(addUnique, data.interventions),
    exercicesDomicile: [...(data.exercicesDomicile ?? []), ...(dictated.exercicesDomicile ?? [])],
    mesures,
    transcription: join(data.transcription ?? '', transcription),
  }
}
