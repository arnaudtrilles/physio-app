import type { BilanIntermediaireRecord, BilanRecord, NoteSeanceRecord, Raisonnement } from '../types'
import { formatMeasures } from '../components/session/sessionModel'
import { contentSections, readableDate } from './bilanContent'

/**
 * Raisonnement clinique : les hypothèses, le classement des faits et la
 * conclusion viennent du praticien. L'app range et recopie ; elle ne propose,
 * ne pondère et ne trie rien. Aucune IA n'intervient ici : c'est ce qui garde
 * cet écran hors du champ du dispositif médical.
 */

export interface FactGroup { title: string; facts: string[] }

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
const day = (date: string) => date.slice(0, 5)

const bilanGroups = (data: Record<string, unknown> | undefined, prefix: string): FactGroup[] =>
  contentSections(data).map(s => ({
    title: prefix + s.title,
    facts: s.fields.filter(f => !f.label.startsWith('Transcription')).map(f => clean([f.label, f.value].filter(Boolean).join(' : '))),
  }))

/** Tous les faits saisis, dans l'ordre du dossier, sans sélection. */
export function factGroups(bilan: BilanRecord, suivis: BilanIntermediaireRecord[] = [], notes: NoteSeanceRecord[] = []): FactGroup[] {
  return [
    ...bilanGroups(bilan.bilanData, ''),
    { title: 'Notes', facts: bilan.notes?.trim() ? [clean(bilan.notes)] : [] },
    ...suivis.flatMap(r => bilanGroups(r.data, `${r.type === 'sortie' ? 'Sortie' : 'Bilan'} du ${day(r.dateBilan)} · `)),
    ...notes.map(({ data: d, numSeance, dateSeance }) => ({
      title: `Séance n°${numSeance} du ${day(dateSeance)}`,
      facts: ([
        ['Douleur (EVN)', d.eva], ['Évolution', d.evolution], ['Ressenti', d.noteSubjective], ['Traitement', d.interventions?.join(', ')],
        ['Tests et mesures', formatMeasures(d.mesures)], ['Tolérance', [d.tolerance, d.toleranceDetail].filter(Boolean).join(', ')], ['Note', d.notePlan],
      ] as const).filter(([, v]) => v?.trim()).map(([label, v]) => clean(`${label} : ${v}`)),
    })),
  ].map(g => ({ ...g, facts: [...new Set(g.facts)] })).filter(g => g.facts.length > 0)
}

export const SENS = [
  { id: 'pour', label: 'Pour' },
  { id: 'contre', label: 'Contre' },
  { id: 'verifier', label: 'À vérifier' },
] as const

export const STATUTS = [
  { id: 'ouverte', label: 'En cours' },
  { id: 'retenue', label: 'Retenue' },
  { id: 'ecartee', label: 'Écartée' },
] as const

/** Questions de méthode, les mêmes pour tous les patients et toutes les zones. */
export const METHODE = [
  'Quel fait, s’il était faux, ferait tomber cette hypothèse ?',
  'Quelle autre explication rendrait compte des mêmes faits ?',
  'Quels faits n’entrent dans aucune de vos hypothèses ?',
  'Qu’avez-vous cherché pour la contredire, et pas seulement pour la confirmer ?',
  'Qu’est-ce qui vous ferait changer d’avis à la prochaine séance ?',
  'La situation relève-t-elle de votre champ, ou d’un avis médical ?',
]

export const hasRaisonnement = (r?: Raisonnement): r is Raisonnement =>
  !!r && (!!r.conclusion?.trim() || r.hypotheses.some(h => h.texte.trim()))

const LINES = { pour: 'Éléments en faveur', contre: 'Éléments contre', verifier: 'À vérifier' } as const

/** Texte repris tel quel dans le bilan PDF. Vide si le praticien ne l'a pas voulu. */
export function raisonnementText(r?: Raisonnement, markdown = false): string {
  if (!hasRaisonnement(r) || r.horsPdf) return ''
  const bold = (s: string) => (markdown ? `**${s}**` : s)
  // Un astérisque ou un dièse dicté ne doit pas changer la mise en page.
  const safe = (s: string) => (markdown ? clean(s).replace(/[*#|]/g, '') : clean(s))
  const blocks = r.hypotheses.filter(h => h.texte.trim()).map(h => [
    bold(`${safe(h.texte)} (${{ ouverte: 'hypothèse en cours', retenue: 'hypothèse retenue', ecartee: 'hypothèse écartée' }[h.statut]}${h.statut !== 'ouverte' && h.decideLe ? ` le ${readableDate(h.decideLe)}` : ''})`),
    ...SENS.flatMap(({ id }) => {
      const facts = h.faits.filter(f => f.sens === id).map(f => safe(f.texte))
      return facts.length ? [`- ${LINES[id]} : ${facts.join(' ; ')}`] : []
    }),
  ].join('\n'))
  if (r.conclusion?.trim()) blocks.push(`${bold('Conclusion')} : ${safe(r.conclusion)}`)
  return blocks.join('\n\n')
}

/** Ajoute le raisonnement avant le projet thérapeutique, à défaut à la fin. */
export function insertRaisonnement(document: string, r?: Raisonnement): string {
  const text = raisonnementText(r, true)
  if (!text) return document
  const section = `### Raisonnement clinique\n${text}`
  const at = document.search(/^###\s+(?:\d+[.)]\s*)?Projet thérapeutique/m)
  return at < 0 ? `${document.trim()}\n\n${section}` : `${document.slice(0, at)}${section}\n\n${document.slice(at)}`
}
