/**
 * Dossier du patient mis en texte pour l'IA. Source unique des courriers, bilans
 * de sortie, notes intermédiaires et rapports : ce qui n'est pas rendu ici, l'IA
 * ne peut ni le citer, ni deviner qu'il existe.
 */

import type { BilanIntermediaireRecord, BilanRecord, NoteSeanceRecord } from '../types'
import { formatMeasures } from '../components/session/sessionModel'
import { computeAge } from './age'
import { contentSections, type ContentSection } from './bilanContent'
import { measureTrends, trendLine } from './measureTrends'
import { parseFrDate } from './parseFrDate'

const BILAN_LIMIT = 7000
const FIRST_SESSIONS = 2
const LAST_SESSIONS = 14

const EMPTY = /^(non renseigné|n\/?r$|—$|-$)/i
const has = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '' && !EMPTY.test(v.trim())

const cut = (text: string, limit: number) =>
  text.length <= limit ? text : `${text.slice(0, limit).replace(/\s+\S*$/, '')} […]`

/** Sépare la dictée brute du bilan mis en forme, pour ne pas l'envoyer deux fois. */
export function splitDictation(data: Record<string, unknown> | undefined): { data: Record<string, unknown>; dictation: string } {
  const report = data?.narrativeReport as { transcription?: string } | undefined
  if (!report || typeof report !== 'object') return { data: data ?? {}, dictation: '' }
  return { data: { ...data, narrativeReport: { ...report, transcription: '' } }, dictation: report.transcription?.trim() ?? '' }
}

/** Contenu saisi d'un bilan, résultats négatifs compris, sans les rubriques vides. */
export function bilanText(data: Record<string, unknown> | undefined, limit = BILAN_LIMIT, baseline?: Record<string, unknown>): string {
  const trends = measureTrends(data, baseline)
  // Les comparaisons passent en tête, en toutes lettres : jamais de pourcentage sans unité.
  const { comparatif, ...rest } = data ?? {}
  if (comparatif !== undefined) delete rest.troncCommun // copie des mêmes mesures sous d'autres noms
  const compared = trends.length > 0 ? `[Comparaison avec le bilan initial, calculée]\n${trends.map(t => `- ${trendLine(t)}`).join('\n')}\n` : ''
  const text = compared + contentSections(rest).map((s: ContentSection) => {
    // La dictée brute ne sert que si elle n'a pas été mise en forme.
    const written = s.fields.filter(f => f.label !== 'Transcription de la dictée' && has(f.value))
    const fields = written.length > 0 ? written : s.fields.filter(f => has(f.value))
    return fields.length > 0 ? `[${s.title}]\n${fields.map(f => `- ${f.label ? `${f.label} : ` : ''}${f.value}`).join('\n')}` : ''
  }).filter(Boolean).join('\n')
  return cut(text, limit)
}

/** Une séance, en ne gardant que ce qui a été noté. */
export function sessionText(d: Partial<NoteSeanceRecord['data']>): string {
  const lines: [string, string | undefined][] = [
    ['EVA', d.eva?.trim() ? `${d.eva.trim()}/10` : ''],
    ['Évolution', d.evolution],
    ['Techniques', (d.interventions ?? []).filter(Boolean).join(', ')],
    ['Dosage', d.detailDosage],
    ['Tests et mesures', formatMeasures(d.mesures)],
    ['Réaction au traitement', [d.tolerance, d.toleranceDetail].filter(has).join(', ')],
    ['Exercices à domicile', (d.exercicesDomicile ?? []).map(e => e.nom).filter(Boolean).join(', ')],
    ['Observance', d.observance],
    ['Notes', d.noteSubjective],
    ['Prévu ensuite', [...(d.prochaineEtape ?? []), d.notePlan ?? ''].filter(has).join(', ')],
  ]
  return lines.filter(([, v]) => has(v)).map(([l, v]) => `- ${l} : ${cut(v!.trim(), 700)}`).join('\n')
}

/** Garde le début et la fin d'un long suivi : l'évolution se lit entre les deux. */
export function keepEnds<T>(items: T[], first = FIRST_SESSIONS, last = LAST_SESSIONS): { items: T[]; skipped: number } {
  const skipped = Math.max(0, items.length - first - last)
  return { items: skipped > 0 ? [...items.slice(0, first), ...items.slice(-last)] : items, skipped }
}

export interface DossierInput {
  bilans: BilanRecord[]
  intermediaires: BilanIntermediaireRecord[]
  notes: NoteSeanceRecord[]
  /** Prises en charge terminées sur d'autres zones. */
  closedAntecedents?: string[]
}

export function buildPatientDossier({ bilans, intermediaires, notes, closedAntecedents = [] }: DossierInput): string {
  const byDate = <T extends { id: number }>(items: T[], date: (i: T) => string) =>
    [...items].sort((a, b) => parseFrDate(date(a)) - parseFrDate(date(b)) || a.id - b.id)
  const block = (title: string, body: string) => (body ? `=== ${title} ===\n${body}` : `=== ${title} ===`)
  const out: string[] = []

  const birth = [...bilans, ...intermediaires, ...notes].find(r => r.dateNaissance)?.dateNaissance
  const age = birth ? computeAge(birth) : null
  if (age !== null) out.push(`Âge : ${age} ans`)

  for (const b of byDate(bilans, r => r.dateBilan)) {
    const head = [
      has(b.pathologie) ? `- Motif : ${b.pathologie.trim()}` : '',
      typeof b.evn === 'number' ? `- EVN : ${b.evn}/10` : '',
      has(b.diagnosticPhysio) ? `- Diagnostic posé par le praticien : ${b.diagnosticPhysio.trim()}` : '',
      has(b.notes) ? `- Notes du praticien : ${b.notes.trim()}` : '',
    ].filter(Boolean)
    out.push(block(`Bilan initial du ${b.dateBilan}, ${b.customLabel || b.zone || 'zone non précisée'}`, [...head, bilanText(b.bilanData)].filter(Boolean).join('\n')))
  }

  const baseline = byDate(bilans, r => r.dateBilan)[0]?.bilanData
  for (const r of byDate(intermediaires, i => i.dateBilan)) {
    const kind = r.type === 'sortie' ? 'Bilan de sortie' : 'Bilan intermédiaire'
    out.push(block(`${kind} du ${r.dateBilan}, ${r.zone || 'zone non précisée'}`, [
      has(r.notes) ? `- Notes du praticien : ${r.notes.trim()}` : '', bilanText(r.data, BILAN_LIMIT, r.type === 'sortie' ? undefined : baseline),
    ].filter(Boolean).join('\n')))
  }

  const sessions = byDate(notes, n => n.dateSeance)
  if (sessions.length > 0) {
    const { items, skipped } = keepEnds(sessions)
    const used = [...new Set(sessions.flatMap(n => n.data?.interventions ?? []).map(i => i.trim()).filter(Boolean))]
    out.push(block(`Séances : ${sessions.length}, du ${sessions[0].dateSeance} au ${sessions.at(-1)!.dateSeance}`,
      used.length > 0 ? `- Techniques sur l'ensemble du suivi : ${used.join(', ')}` : ''))
    items.forEach((n, i) => {
      if (skipped > 0 && i === FIRST_SESSIONS) out.push(`(${skipped} séances intermédiaires non détaillées)`)
      out.push(`Séance du ${n.dateSeance}${n.zone ? `, ${n.zone}` : ''}\n${sessionText(n.data ?? {})}`.trim())
    })
  }

  if (closedAntecedents.length > 0) {
    out.push(block('Autres zones déjà suivies, terminées (contexte seulement)', closedAntecedents.map(a => `- ${a}`).join('\n')))
  }
  return out.join('\n\n')
}
