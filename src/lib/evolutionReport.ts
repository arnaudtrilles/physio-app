import type { EvolutionIA } from '../types'
import { parseFrDate } from '../utils/parseFrDate'

interface EvolutionFacts {
  feminin: boolean
  age: number | null
  profession?: string
  sport?: string
  motif: string
  bilans: number
  seances: number
  dates: string[]
  /** Douleur notée à chaque date, pour les étapes où l'IA ne l'a pas reprise. */
  pain?: { date: string; value: number }[]
  /** Le tableau des mesures comparées suit : inutile de redire ce qui a progressé. */
  compared?: boolean
}

const filled = (...v: (string | null | undefined)[]) => v.map(s => s?.trim() ?? '').filter(Boolean)
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

/** Rapport d'évolution : le contexte vient de l'app, le récit de l'IA. Une rubrique vide n'est pas imprimée. */
export function evolutionMarkdown(evolution: EvolutionIA, { feminin, age, profession, sport, motif, bilans, seances, dates, pain = [], compared = false }: EvolutionFacts): string {
  const sorted = dates.filter(d => parseFrDate(d) > 0).sort((a, b) => parseFrDate(a) - parseFrDate(b))
  const [first, last] = [sorted[0], sorted[sorted.length - 1]]
  const counts = [bilans > 0 && plural(bilans, 'bilan'), seances > 0 && plural(seances, 'séance')].filter(Boolean).join(' et ')
  const context = [
    `${feminin ? 'Patiente' : 'Patient'}${age !== null ? ` de ${age} ans` : ''}${motif ? `, ${feminin ? 'suivie' : 'suivi'} pour la zone « ${motif} »` : ''}.`,
    profession?.trim() && `Profession : ${profession.trim()}.`,
    sport?.trim() && `Activité physique : ${sport.trim()}.`,
    first && `${first === last ? `Suivi le ${first}` : `Suivi du ${first} au ${last}`}${counts ? `, ${counts}` : ''}.`,
  ].filter(Boolean).join('\n\n')
  const painAt = (date: string, evn: number | null | undefined) => {
    const value = evn ?? pain.find(p => parseFrDate(p.date) === parseFrDate(date))?.value
    return value == null ? '' : `${String(value).replace('.', ',')}/10`
  }
  const cell = (v: string | null | undefined) => v?.replace(/\|/g, '/').replace(/\s+/g, ' ').trim() || '–'
  const { evolutionClinique: ev, interventionsRealisees: ir, etatActuel: now } = evolution
  const list = (title: string, items: string[]) => (items.length ? `**${title}**\n${items.map(i => `- ${i.replace(/\.$/, '')}`).join('\n')}` : '')
  const sections: [string, string[]][] = [
    ['En bref', filled(evolution.resume)],
    ['Contexte de la prise en charge', [context]],
    ['Tableau clinique initial', filled(evolution.tableauInitial)],
    ['Évolution clinique', filled(ev?.syntheseGlobale, ev?.evolutionSymptomatique, ev?.evolutionFonctionnelle, ev?.evolutionObjective)],
    ['Chronologie du suivi', evolution.progression.length ? [[
      '| Date | Étape | Douleur | Observation |', '| --- | --- | --- | --- |',
      ...evolution.progression.map(p => `| ${[p.date, p.etape ?? `Étape ${p.bilanNum}`, painAt(p.date, p.evn), p.commentaire].map(cell).join(' | ')} |`),
    ].join('\n')] : []],
    ['Traitement réalisé', filled(ir?.techniquesManuelles, ir?.exercicesProgrammes, ir?.educationConseils)],
    ['État actuel', filled(now?.symptomes, now?.fonctionnel, now?.objectif, compared ? '' : list('Ce qui a progressé', evolution.pointsForts), list('Ce qui n’a pas progressé', evolution.pointsVigilance))],
  ]
  return sections.filter(([, body]) => body.length).map(([title, body]) => `### ${title}\n${body.join('\n\n')}`).join('\n\n')
}
