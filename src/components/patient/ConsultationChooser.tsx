import type { ReactNode } from 'react'
import { BottomSheet } from '../../design/sheets'
import { IconChevronRight, IconClipboard, IconFlag, IconMail, IconRefresh } from '../../design/icons'

interface ConsultationChooserProps {
  open: boolean
  onClose: () => void
  /** Prises en charge ouvertes qui ont déjà un bilan initial. */
  reviewableZones: number
  hasAnyBilan: boolean
  onPickIntermediaire: () => void
  onPickNouveauBilan: () => void
  onPickBilanSortie: () => void
  onPickCourrier: () => void
}

/** Tous les actes autres que la séance, qui a son propre bouton dans le dossier. */
export function ConsultationChooser({ open, onClose, reviewableZones, hasAnyBilan, onPickIntermediaire, onPickNouveauBilan, onPickBilanSortie, onPickCourrier }: ConsultationChooserProps) {
  const pick = (action: () => void) => () => { action(); onClose() }
  return (
    <BottomSheet open={open} onClose={onClose} title="Bilan ou courrier" maxHeight="min(92dvh, 92vh)">
      {reviewableZones > 0 && (
        <Choice tone="interm" icon={<IconRefresh size={20} />} title="Bilan intermédiaire" description="Refaire le point en cours de traitement" onClick={pick(onPickIntermediaire)} />
      )}
      <Choice tone="primary" icon={<IconClipboard size={20} />} title="Nouveau bilan initial" description="Nouvelle zone ou nouvelle pathologie" onClick={pick(onPickNouveauBilan)} />
      {hasAnyBilan && (
        <>
          <Choice tone="success" icon={<IconFlag size={20} />} title="Bilan de sortie" description="Récapituler la fin de la prise en charge" onClick={pick(onPickBilanSortie)} />
          <Choice tone="seance" icon={<IconMail size={20} />} title="Courrier médecin" description="Compte rendu, demande ou fin de prise en charge" onClick={pick(onPickCourrier)} />
        </>
      )}
    </BottomSheet>
  )
}

function Choice({ tone, icon, title, description, onClick }: { tone: string; icon: ReactNode; title: string; description: string; onClick: () => void }) {
  return (
    <button type="button" className="choice" onClick={onClick}>
      <span className={`entry-icon tone-${tone}`}>{icon}</span>
      <span className="ui-row-text">
        <span className="ui-row-title" style={{ display: 'block' }}>{title}</span>
        <span className="ui-row-sub" style={{ display: 'block', whiteSpace: 'normal' }}>{description}</span>
      </span>
      <IconChevronRight size={18} style={{ color: 'var(--text-faint)', flexShrink: 0 }} />
    </button>
  )
}
