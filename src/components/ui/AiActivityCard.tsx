import { useBackgroundActivities } from '../../utils/aiActivity'
import { KnodeRings } from './KnodeRings'

/** Génération que le praticien n'a pas sous les yeux : son bouton, lui, porte déjà les anneaux. */
export function AiActivityCard() {
  const activities = useBackgroundActivities()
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
