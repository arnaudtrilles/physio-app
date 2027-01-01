/**
 * Comparaison des mesures entre deux bilans, calculée ici et jamais laissée à
 * l'IA : une hausse est un progrès pour un Tinetti, une dégradation pour un TUG.
 */

export type Trend = 'amelioration' | 'degradation' | 'stable'

export interface MeasureTrend {
  label: string
  initial: string
  current: string
  /** null : le sens de lecture n'est pas certain, on montre les valeurs sans juger. */
  trend: Trend | null
  /** Variation enregistrée, quand la valeur initiale n'est pas connue. */
  percent?: number
}

type Better = 'low' | 'high' | null
type Obj = Record<string, unknown>

const MEASURES: Record<string, [label: string, better: Better, unit?: string]> = {
  evn: ['Douleur (EVN)', 'low', '/10'], evnRepos: ['Douleur au repos (EVA)', 'low', '/10'], evnMvt: ['Douleur au mouvement (EVA)', 'low', '/10'],
  tug: ['TUG', 'low', ' s'], cinqLeverTime: ['5 levers de chaise', 'low', ' s'], sppbTotal: ['SPPB', 'high', '/12'], tinetti: ['Tinetti', 'high', '/28'],
  sppbEquilibre: ['SPPB, équilibre', 'high', '/4'], sppbVitesse: ['SPPB, vitesse de marche', 'high', '/4'], sppbLever: ['SPPB, lever de chaise', 'high', '/4'],
  equilibreUnipodal: ['Équilibre unipodal', 'high', ' s'], vitesseMarche: ['Vitesse de marche', 'high', ' m/s'],
  fesI: ['FES-I (peur de tomber)', 'low', '/64'], miniGds: ['Mini GDS', 'low', '/4'], fried: ['Critères de Fried', 'low', '/5'],
  katzAdl: ['Katz ADL', 'high', '/6'], lawtonIadl: ['Lawton IADL', 'high', '/8'], mnaSf: ['MNA-SF (nutrition)', 'high', '/14'], doubleTache: ['Double tâche', null],
  ndi: ['NDI', 'low'], had: ['Échelle HAD', 'low'], dn4: ['DN4', 'low'], painDetect: ['painDETECT', 'low'],
  sensibilisation: ['Sensibilisation centrale (CSI)', 'low'], sensiC: ['Sensibilisation centrale (CSI)', 'low'],
  startBack: ['STarT Back', 'low'], orebro: ['Örebro', 'low'], fabq: ['FABQ', 'low'], eifel: ['EIFEL / Roland Morris', 'low'],
  dash: ['DASH', 'low'], constant: ['Constant-Murley', 'high'], constantMurley: ['Constant-Murley', 'high'], rowe: ['Score de Rowe', 'high'],
  koos: ['KOOS', 'high'], hoos: ['HOOS', 'high'], fakps: ['F-AKPS', 'high'], ikdc: ['IKDC', 'high'], aclRsi: ['ACL-RSI', 'high'], sf36: ['SF-36', 'high'],
  hagos: ['HAGOS', 'high'], efmi: ['EFMI', 'high'], faam: ['FAAM', 'high'], cumberland: ['Cumberland (CAIT)', 'high'],
  // Deux cotations opposées circulent (12-60 et 0-48).
  oss: ['Oxford Shoulder Score', null], oxfordHip: ['Oxford Hip Score', null],
}

export const measureLabel = (key: string): string => MEASURES[key]?.[0] ?? key

const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? v as Obj : {})
const str = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '')
/** Nombre en tête de la saisie (« 21,6 », « 40/100 ») ; une plage ou un texte ne se compare pas. */
const num = (v: string): number | null => {
  const m = /^(-?\d+(?:[.,]\d+)?)\s*(?:%|s|sec|secondes?|m\/s|\/\s*\d+)?$/i.exec(v)
  return m ? Number(m[1].replace(',', '.')) : null
}

/** « A:12 / D:6 », « Phys 20/24 · Trav 35/42 » : une valeur par sous-échelle. */
const parts = (v: string): [string, number][] =>
  [...v.matchAll(/(\p{L}+)\.?\s*:?\s*(\d+(?:[.,]\d+)?)/gu)].map(m => [m[1].toLowerCase(), Number(m[2].replace(',', '.'))])

/** Sens d'un score composé, seulement si aucune sous-échelle ne va à l'inverse des autres. */
function compositeTrend(a: string, b: string, sense: Better): Trend | null {
  const from = parts(a), to = parts(b)
  if (sense === null || from.length < 2 || from.length !== to.length || from.some(([k], i) => k !== to[i][0])) return null
  const moves = from.map(([, v], i) => Math.sign(to[i][1] - v))
  if (moves.every(m => m === 0)) return 'stable'
  if (moves.includes(1) && moves.includes(-1)) return null
  return moves.includes(-1) === (sense === 'low') ? 'amelioration' : 'degradation'
}

/** Abréviations de saisie écrites en clair, avec leur maximum. */
export function spellScore(key: string, value: string): string {
  const unit = MEASURES[key]?.[2]
  if (unit?.startsWith('/') && /^\d+(?:[.,]\d+)?$/.test(value)) return `${value.replace('.', ',')}${unit}`
  if (key === 'had') return value.replace(/^A\s*:\s*(\d+)\s*\/\s*D\s*:\s*(\d+)$/i, 'anxiété $1/21, dépression $2/21')
  if (key === 'fabq') return value.replace(/^Phys\s*:?\s*(\d+(?:\/\d+)?)\s*[·,;]\s*Trav\s*:?\s*(\d+(?:\/\d+)?)$/i, 'activité physique $1, travail $2')
  return value
}

function compare(key: string, initial: unknown, current: unknown, label?: string, better?: Better, unit?: string): MeasureTrend | null {
  const a = str(initial), b = str(current)
  if (!a || !b) return null
  const [known, knownBetter, knownUnit] = MEASURES[key] ?? [key, null]
  const na = num(a), nb = num(b)
  const sense = better === undefined ? knownBetter : better
  const show = (v: string) => (/^-?\d+(?:[.,]\d+)?$/.test(v) ? `${v.replace('.', ',')}${unit ?? knownUnit ?? ''}` : spellScore(key, v))
  const trend: Trend | null = na === null || nb === null ? compositeTrend(a, b, sense)
    : na === nb ? 'stable'
    : sense === null ? null
    : (nb < na) === (sense === 'low') ? 'amelioration' : 'degradation'
  return { label: label ?? known, initial: show(a), current: show(b), trend }
}

export const compareMeasure = (key: string, initial: unknown, current: unknown): MeasureTrend | null => compare(key, initial, current)

/** @param baseline données du bilan initial, si on les a sous la main. */
export function measureTrends(data: Obj | undefined, baseline?: Obj): MeasureTrend[] {
  if (!data) return []
  const out: (MeasureTrend | null)[] = []
  const common = obj(data.troncCommun), evn = obj(common.evn)

  if ('comparatif' in data) { // bilan intermédiaire gériatrique
    const evo = obj(data.evolution), tests = obj(data.tests), saved = obj(data.comparatif)
    const b = { pain: obj(baseline?.douleur), tests: obj(baseline?.tests), scores: obj(baseline?.scores) }
    const rows: [string, unknown, unknown, unknown][] = [
      ['evnRepos', str(evn.moyInitial) || b.pain.evnRepos, evo.evnReposAct, saved.evnRepos],
      ['evnMvt', str(evn.pireInitial) || b.pain.evnMvt, evo.evnMvtAct, saved.evnMvt],
      ['tug', b.tests.tug, tests.tug, saved.tug],
      ['cinqLeverTime', b.tests.cinqLeverTime, tests.cinqLeverTime, saved.cinqLever],
      ['sppbTotal', b.scores.sppbTotal, tests.sppbTotal, saved.sppb],
      ['tinetti', b.tests.tinetti, tests.tinetti, saved.tinetti],
    ]
    for (const [key, initial, current, percent] of rows) {
      const full = compare(key, initial, current)
      if (full) out.push(full)
      else if (typeof percent === 'number' && str(current)) {
        const [label, , unit = ''] = MEASURES[key]
        out.push({ label, initial: '', current: `${str(current).replace('.', ',')}${unit}`, percent: Math.abs(percent), trend: percent > 0 ? 'amelioration' : percent < 0 ? 'degradation' : 'stable' })
      }
    }
    return out.filter(t => t !== null)
  }

  for (const [key, label] of [['pire', 'Douleur au pire (EVN)'], ['moy', 'Douleur moyenne (EVN)'], ['mieux', 'Douleur au mieux (EVN)']]) {
    out.push(compare('evn', evn[`${key}Initial`], evn[`${key}Actuel`], label))
  }
  const psfs = obj(common.psfs)
  for (const n of [1, 2, 3]) out.push(compare(`psfs${n}`, psfs[`init${n}`], psfs[`act${n}`], `PSFS, ${str(psfs[`nom${n}`]) || `activité ${n}`}`, 'high', '/10'))
  const scores = obj(obj(data.moduleSpecifique).scores)
  for (const key of Object.keys(scores)) {
    if (key.endsWith('Act')) { const id = key.slice(0, -3); out.push(compare(id, scores[`${id}Init`], scores[key])) }
  }
  if (Array.isArray(data.scores)) { // bilan de sortie
    for (const s of data.scores.map(obj)) out.push(compare(str(s.name), s.initial, s.final))
  }
  return out.filter(t => t !== null)
}

const WORD: Record<Trend, string> = { amelioration: 'amélioration', degradation: 'dégradation', stable: 'stable' }

export const trendLine = (t: MeasureTrend): string => [
  `${t.label} : `,
  t.initial ? `${t.initial} au départ, ${t.current} maintenant` : `${t.current} maintenant`,
  t.trend ? `, ${WORD[t.trend]}` : '',
  t.percent && t.trend !== 'stable' ? ` de ${t.percent} % depuis le départ` : '',
].join('')

/** Tableau imprimé dans le document, avec les seules mesures connues aux deux dates. */
export function trendTable(trends: MeasureTrend[]): string {
  const rows = trends.filter(t => t.initial)
  if (rows.length === 0) return ''
  const cell = (s: string) => s.replace(/\|/g, '/')
  return [
    '| Mesure | Départ | Actuel | Évolution |', '| --- | --- | --- | --- |',
    ...rows.map(t => `| ${[t.label, t.initial, t.current, t.trend ? WORD[t.trend].replace(/^./, c => c.toUpperCase()) : '-'].map(cell).join(' | ')} |`),
  ].join('\n')
}

/** Place le tableau après la rubrique qui raconte l'évolution. */
export function insertTrendTable(markdown: string, trends: MeasureTrend[]): string {
  const table = trendTable(trends)
  if (!table) return markdown
  const parts = markdown.trim().split(/^(?=### )/m)
  const at = parts.findIndex(p => /^###\s+(?:\d+[.)]\s*)?Évolution/i.test(p))
  const first = /^###\s+En bref/i.test(parts[0] ?? '') ? 2 : 1
  parts.splice(at >= 0 ? at + 1 : Math.min(first, parts.length), 0, `### Mesures comparées\n${table}\n\n`)
  return parts.map(p => p.trimEnd()).join('\n\n')
}

/** Nombres du document introuvables dans la saisie : à relire avant l'envoi. */
export function unknownNumbers(markdown: string, source: string): string[] {
  const NUMBER = /(?<![\p{L}\d/.,]|[\p{L}]-)\d+(?:[.,]\d+)?/gu
  const norm = (n: string) => String(Number(n.replace(',', '.')))
  const known = new Set((source.match(/\d+(?:[.,]\d+)?/g) ?? []).map(norm))
  const body = markdown.split('\n').filter(l => !l.startsWith('#')).join('\n')
  return [...new Set(body.match(NUMBER) ?? [])].filter(n => !known.has(norm(n)))
}
