import { claimActivity, STEP_START, useAiActivities } from '../../utils/aiActivity'
import { useEffect } from 'react'
import { KnodeRings } from './KnodeRings'

interface AiProgressProps {
  /** Tâche suivie ; sans elle, la dernière lancée. */
  task?: string
  size?: number
}

/** Prend la place du contenu d'un bouton pendant qu'il travaille : les anneaux et l'étape réelle. */
export function AiProgress({ task, size = 24 }: AiProgressProps) {
  const activities = useAiActivities()
  useEffect(() => claimActivity(task), [task])
  const step = activities.filter(a => !task || a.task === task).pop()?.step ?? STEP_START
  return (
    <span className="ai-inline">
      <KnodeRings size={size} />
      <span key={step} className="ai-inline-step">{step}</span>
    </span>
  )
}
