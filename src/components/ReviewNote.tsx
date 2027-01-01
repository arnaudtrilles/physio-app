import { useMemo } from 'react'
import { unknownNumbers } from '../utils/measureTrends'

/** De quoi relire un document rédigé par l'IA avant de l'envoyer. */
export interface DocumentReview {
  /** Ce qui a été transmis à l'IA. */
  source: string
  /** Mesures qui se sont dégradées. */
  worsened: string[]
  hasDocuments: boolean
  bilanDate?: string
}

export function ReviewNote({ review, markdown }: { review: DocumentReview; markdown: string }) {
  const numbers = useMemo(() => unknownNumbers(markdown, review.source), [markdown, review.source])
  const warn = numbers.length > 0 || review.worsened.length > 0
  return (
    <div role="status" style={{ marginBottom: 12, padding: '0.8rem 0.95rem', borderRadius: 'var(--radius-lg)', fontSize: '0.95rem', lineHeight: 1.5, color: 'var(--text-main)', background: warn ? 'var(--warning-soft)' : 'var(--success-soft)' }}>
      {!warn && 'Tous les chiffres du document se retrouvent dans la saisie.'}
      {warn && <strong>À vérifier avant l’envoi</strong>}
      {review.worsened.length > 0 && <div>{review.worsened.length > 1 ? 'Mesures dégradées' : 'Mesure dégradée'} depuis le bilan initial : {review.worsened.join(', ')}. Le texte doit le dire.</div>}
      {numbers.length > 0 && <div>{numbers.length > 1 ? 'Chiffres absents' : 'Chiffre absent'} de la saisie : {numbers.join(' ; ')}.{review.hasDocuments ? ' Ils peuvent venir d’un document joint.' : ''}</div>}
    </div>
  )
}
