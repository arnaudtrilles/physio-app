import type { Toast, ToastType } from '../../hooks/useToast'
import { AiActivityCard } from './AiActivityCard'

interface ToastContainerProps {
  toasts: Toast[]
  onRemove: (id: number) => void
}

function getToastStyle(type: ToastType) {
  switch (type) {
    case 'success': return { background: 'var(--success-soft)', border: '1px solid var(--success-border)', color: 'var(--success)' }
    case 'error':   return { background: 'var(--danger-soft)', border: '1px solid var(--danger-border)', color: 'var(--danger)' }
    case 'info':    return { background: 'var(--info-soft)', border: '1px solid var(--info-bg)', color: 'var(--primary)' }
    case 'warning': return { background: 'var(--warning-soft)', border: '1px solid var(--warning-border)', color: 'var(--warning)' }
  }
}

function ToastIcon({ type }: { type: ToastType }) {
  if (type === 'success') return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  )
  if (type === 'error') return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  )
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
    </svg>
  )
}

export function ToastContainer({ toasts, onRemove }: ToastContainerProps) {
  return (
    <div style={{ position: 'fixed', bottom: 'calc(104px + env(safe-area-inset-bottom, 0px))', left: '50%', transform: 'translateX(-50%)', zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 390, width: '90%', pointerEvents: 'none' }}>
      <AiActivityCard />
      {toasts.map(toast => {
        const style = getToastStyle(toast.type)
        return (
          <div
            key={toast.id}
            style={{
              ...style,
              pointerEvents: 'auto',
              borderRadius: 16,
              padding: '14px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '1rem',
              fontWeight: 600,
              boxShadow: 'var(--shadow-lg)',
              animation: 'toast-in 0.2s ease',
            }}
          >
            <ToastIcon type={toast.type} />
            <span style={{ flex: 1 }}>{toast.message}</span>

            {/* Bouton d'action (ex: "Voir les forfaits") */}
            {toast.onAction && (
              <button
                onClick={() => { toast.onAction!(); onRemove(toast.id) }}
                style={{
                  flexShrink: 0,
                  padding: '0.25rem 0.6rem',
                  borderRadius: 6,
                  border: `1px solid currentColor`,
                  background: 'transparent',
                  color: 'inherit',
                  fontWeight: 700,
                  fontSize: '0.925rem',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {toast.actionLabel ?? 'Voir'}
              </button>
            )}

            {/* Bouton fermer */}
            <button
              onClick={() => onRemove(toast.id)}
              style={{
                flexShrink: 0,
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: 'inherit',
                opacity: 0.6,
                padding: '0 2px',
                display: 'flex',
                alignItems: 'center',
              }}
              aria-label="Fermer"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        )
      })}
    </div>
  )
}
