import type { BilanIntermediaireRecord, BilanRecord, NoteSeanceRecord } from '../types'
import type { EvolutionPoint } from '../components/EvolutionChart'
import { parseFrDate } from './parseFrDate'

export const toNumber = (...values: unknown[]): number | null => {
  for (const v of values) {
    const n = parseFloat(String(v ?? '').replace(',', '.'))
    if (!isNaN(n)) return n
  }
  return null
}

/** EVN du bilan initial, à défaut la première mesure renseignée dans la partie douleur. */
export const bilanPain = (b: BilanRecord) => {
  const d = b.bilanData?.douleur as Record<string, unknown> | undefined
  return toNumber(b.evn, d?.evnPire, d?.evnMoy, d?.evnMvt, d?.evnRepos, d?.evnMieux)
}
export const intermPain = (r: BilanIntermediaireRecord) => {
  const evn = (r.data?.troncCommun as { evn?: Record<string, unknown> } | undefined)?.evn
  return toNumber(evn?.pireActuel, evn?.moyActuel, r.type === 'sortie' ? r.data?.evnFinal : undefined)
}

/** Douleur au fil du suivi, imprimée dans les documents. `until` : date du document. */
export function painSeries(bilans: BilanRecord[], interms: BilanIntermediaireRecord[], notes: NoteSeanceRecord[], until?: string): EvolutionPoint[] {
  const end = until ? parseFrDate(until) : Infinity
  return [
    ...bilans.map(b => ({ date: b.dateBilan, value: bilanPain(b), kind: 'bilan' as const, label: `Bilan · ${b.dateBilan}` })),
    ...interms.map(r => ({ date: r.dateBilan, value: intermPain(r), kind: 'intermediaire' as const, label: `${r.type === 'sortie' ? 'Bilan de sortie' : 'Bilan intermédiaire'} · ${r.dateBilan}` })),
    ...notes.map(n => ({ date: n.dateSeance, value: toNumber(n.data.eva), kind: 'note' as const, label: `Séance n°${n.numSeance} · ${n.dateSeance}` })),
  ].filter((p): p is EvolutionPoint => p.value !== null && parseFrDate(p.date) > 0 && parseFrDate(p.date) <= end)
    .sort((a, b) => parseFrDate(a.date) - parseFrDate(b.date))
}
