/** Rubrique « Infos générales » d'un bilan, enregistrée dans ses données. */
export const GENERAL_FIELDS = ['profession', 'sport', 'famille', 'chirurgie', 'notes'] as const
export type GeneralInfo = Record<typeof GENERAL_FIELDS[number], string>

type Rec = { id: number; bilanData?: Record<string, unknown> }

export const pickGeneralInfo = (source: Partial<Record<string, unknown>> | undefined): GeneralInfo =>
  Object.fromEntries(GENERAL_FIELDS.map(k => [k, typeof source?.[k] === 'string' ? source[k] : ''])) as GeneralInfo

/** Celles du bilan ouvert, sinon les dernières connues de ce patient. `records` : ses bilans, et eux seuls. */
export function generalInfoFor(records: Rec[], bilanId: number | null): GeneralInfo {
  const saved = (r: Rec | undefined) => r?.bilanData?.infosGenerales as Partial<GeneralInfo> | undefined
  const own = saved(records.find(r => r.id === bilanId))
  return pickGeneralInfo(own ?? saved([...records].sort((a, b) => b.id - a.id).find(saved)))
}

/** Ajoute la rubrique aux données du bilan, si elle contient quelque chose. */
export function withGeneralInfo(data: Record<string, unknown> | null, form: Partial<Record<string, unknown>>): Record<string, unknown> | null {
  const info = pickGeneralInfo(form)
  return data && { infosGenerales: info, ...data }
}
