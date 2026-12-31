import { useState } from 'react'
import type { BilanMode, BilanType } from '../../types'

export interface BilanSection {
  id: string
  title: string
  color: string
  priority: 'noyau' | 'approfondissement'
  /** La rubrique contient des tests ou champs supplémentaires, affichés à la demande. */
  more?: boolean
  /** Dépistage de sécurité : ne peut pas être masqué. */
  locked?: boolean
}

export interface LayoutPrefs {
  /** Choix explicites du praticien ; sans choix, seul le noyau recommandé est affiché. */
  shown: Record<string, boolean>
  detailed: Record<string, boolean>
}

const KEY = 'physio_bilan_rubriques'

function readAll(): Partial<Record<BilanType, LayoutPrefs>> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '')
    return saved && typeof saved === 'object' ? saved as Partial<Record<BilanType, LayoutPrefs>> : {}
  } catch { return {} }
}

export function loadLayout(type: BilanType): LayoutPrefs {
  const saved = readAll()[type]
  return { shown: { ...saved?.shown }, detailed: { ...saved?.detailed } }
}

function saveLayout(type: BilanType, prefs: LayoutPrefs) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [type]: prefs })) } catch { /* stockage indisponible */ }
}

export const isShown = (s: BilanSection, prefs: LayoutPrefs) =>
  !!s.locked || (prefs.shown[s.id] ?? s.priority === 'noyau')

export interface BilanLayout {
  all: BilanSection[]
  sections: BilanSection[]
  isDetailed: (id: string) => boolean
  toggleDetail: (id: string) => void
  setShown: (id: string, shown: boolean) => void
  /** À enregistrer avec le bilan : s'il déborde du noyau, il se rouvre en entier, sur n'importe quel appareil. */
  savedMode: BilanMode
}

export function useBilanLayout(type: BilanType, all: BilanSection[], mode: BilanMode): BilanLayout {
  // Un bilan enregistré en version complète montre tout, sinon des réponses resteraient invisibles.
  const [prefs, setPrefs] = useState<LayoutPrefs>(() => {
    if (mode !== 'complet') return loadLayout(type)
    const every = Object.fromEntries(all.map(s => [s.id, true]))
    return { shown: every, detailed: every }
  })
  const isDetailed = (id: string) => !!prefs.detailed[id]
  const sections = all.filter(s => isShown(s, prefs))
  const extended = sections.some(s => s.priority !== 'noyau' || (s.more && isDetailed(s.id)))
  // Seul le choix que le praticien vient de faire est retenu pour ses prochains bilans.
  const set = (kind: keyof LayoutPrefs, id: string, value: boolean) => {
    const merge = (p: LayoutPrefs) => ({ ...p, [kind]: { ...p[kind], [id]: value } })
    setPrefs(merge)
    saveLayout(type, merge(loadLayout(type)))
  }
  return {
    all, sections, isDetailed,
    toggleDetail: id => set('detailed', id, !isDetailed(id)),
    setShown: (id, shown) => set('shown', id, shown),
    savedMode: mode === 'vocal' ? 'vocal' : extended ? 'complet' : 'noyau',
  }
}
