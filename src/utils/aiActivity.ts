import { useSyncExternalStore } from 'react'

/**
 * Ce que l'IA est en train de faire, affiché pendant toute génération.
 * Les étapes viennent du flux du serveur, jamais d'un minuteur.
 */
export interface AiActivity { id: number; task: string; step: string }

let activities: AiActivity[] = []
let nextId = 0
const listeners = new Set<() => void>()
const set = (next: AiActivity[]) => { activities = next; listeners.forEach(l => l()) }

// Courtes : elles s'affichent dans le bouton pressé.
export const STEP_START = 'Se prépare'
export const STEP_READ = 'Lit le dossier'
export const STEP_PREPARE = 'Organise les faits'
export const STEP_WRITE = 'Rédige'

export function startActivity(task: string): { step: (step: string) => void; end: () => void } {
  const id = ++nextId
  set([...activities, { id, task, step: STEP_READ }])
  return {
    step: step => { if (activities.some(a => a.id === id && a.step !== step)) set(activities.map(a => (a.id === id ? { ...a, step } : a))) },
    end: () => set(activities.filter(a => a.id !== id)),
  }
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
export const useAiActivities = (): AiActivity[] => useSyncExternalStore(subscribe, () => activities)

// Tâches déjà montrées dans le bouton qui les a lancées. `undefined` : toutes.
let claims: (string | undefined)[] = []
export function claimActivity(task?: string): () => void {
  claims = [...claims, task]
  set([...activities])
  return () => { claims = claims.filter((_, i) => i !== claims.indexOf(task)); set([...activities]) }
}
/** Générations sans bouton visible : lancées en arrière-plan, ou écran quitté entre-temps. */
export const useBackgroundActivities = (): AiActivity[] =>
  useAiActivities().filter(a => !claims.some(c => c === undefined || c === a.task))

/** Rubriques des réponses structurées, telles que l'écran les nomme. */
const FIELDS: Record<string, string> = {
  anamnese: 'Anamnèse', symptomatologie: 'Symptomatologie', drapeaux: 'Drapeaux', examenClinique: 'Examen clinique',
  testsSpecifiques: 'Tests spécifiques', projetTherapeutique: 'Projet thérapeutique', conseilsPatient: 'Conseils au patient',
  resume: 'Résumé', tableauInitial: 'Tableau initial', evolutionClinique: 'Évolution clinique', progression: 'Chronologie',
  interventionsRealisees: 'Traitement réalisé', etatActuel: 'État actuel', pointsForts: 'Ce qui a progressé', pointsVigilance: 'Ce qui n’a pas progressé',
  essentiel: 'L’essentiel', regards: 'Les rapprochements', ecarts: 'Les écarts', suites: 'Ce qui a suivi', suspens: 'Ce qui reste en suspens',
}

/** Étape en cours d'après le texte déjà reçu : la dernière rubrique commencée. */
export function writingStep(text: string): string {
  let title = ''
  for (const m of text.matchAll(/^#{3,4}\s+(.+)\n/gm)) title = m[1].replace(/^\d+[.)]\s*|\*\*/g, '').trim()
  if (!title) for (const m of text.matchAll(/"(\w+)"\s*:/g)) title = FIELDS[m[1]] ?? title
  return title ? `${STEP_WRITE} : ${title}` : STEP_WRITE
}
