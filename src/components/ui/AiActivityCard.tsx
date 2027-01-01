import { useAiActivities } from '../../utils/aiActivity'
import { KnodeRings } from './KnodeRings'

/** Affichée tant qu'une génération est en cours, sans bloquer l'écran. */
export function AiActivityCard() {
  const activities = useAiActivities()
  const current = activities[activities.length - 1]
  if (!current) return null
  return (
    <div className="ai-activity" role="status">
      <KnodeRings />
      <div>
        <b>{current.task}{activities.length > 1 && ` (+${activities.length - 1})`}</b>
        <span key={current.step}>{current.step}</span>
      </div>
    </div>
  )
}
