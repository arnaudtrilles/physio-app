import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconBack } from './icons'
import './ui.css'

const AVATAR_TONES = ['primary', 'seance', 'interm', 'warning', 'success']

/** Pastille d'initiales ; la teinte est stable pour un même nom. */
export function Avatar({ name, photo, large }: { name: string; photo?: string | null; large?: boolean }) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const initials = ((words[0]?.[0] ?? '?') + (words[words.length - 1] !== words[0] ? words[words.length - 1][0] : '')).toUpperCase()
  const tone = AVATAR_TONES[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATAR_TONES.length]
  return (
    <span className={`ui-avatar tone-${tone}${large ? ' large' : ''}`} aria-hidden="true">
      {photo ? <img src={photo} alt="" /> : initials}
    </span>
  )
}

export function BackButton({ onClick, label = 'Retour' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className="btn-back" onClick={onClick} aria-label={label}>
      <IconBack size={20} strokeWidth={2.4} />
    </button>
  )
}

export function ScreenHeader({ title, subtitle, onBack, actions }: { title: string; subtitle?: ReactNode; onBack?: () => void; actions?: ReactNode }) {
  return (
    <header className="screen-header">
      {onBack && <BackButton onClick={onBack} />}
      <div>
        <h1 className="title-section">{title}</h1>
        {subtitle && <div className="ui-subtitle">{subtitle}</div>}
      </div>
      {actions}
    </header>
  )
}

interface ConfirmDialogProps {
  title: string
  children: ReactNode
  confirmLabel: string
  danger?: boolean
  disabled?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({ title, children, confirmLabel, danger, disabled, onConfirm, onCancel }: ConfirmDialogProps) {
  return createPortal(
    <div className="ui-dialog-backdrop" onClick={onCancel} onKeyDown={e => e.key === 'Escape' && onCancel()}>
      <div role="alertdialog" aria-modal="true" aria-label={title} className="ui-dialog" onClick={e => e.stopPropagation()}>
        <h2>{title}</h2>
        <div className="ui-dialog-body">{children}</div>
        <div className="ui-dialog-actions">
          <button type="button" className="ui-btn grow" onClick={onCancel} autoFocus>Annuler</button>
          <button type="button" className={`ui-btn grow ${danger ? 'danger' : 'primary'}`} disabled={disabled} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
