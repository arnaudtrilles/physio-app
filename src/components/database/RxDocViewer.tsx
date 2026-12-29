import type { PrescriptionDocument } from '../../types'
import { useCloudFile } from '../../hooks/useCloudFile'

export function RxDocViewer({ doc, onClose }: { doc: PrescriptionDocument; onClose: () => void }) {
  const { data, loading } = useCloudFile(doc.data, doc.storagePath)

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 6000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
      onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{ background: 'var(--surface)', borderRadius: 'var(--radius-xl)', padding: '1rem', maxWidth: '90vw', maxHeight: '90vh', overflow: 'auto', boxShadow: 'var(--shadow-2xl)', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--primary-dark)' }}>Ordonnance</span>
          <button onClick={onClose} aria-label="Fermer" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        {!data ? (
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            {loading ? 'Chargement…' : 'Ce fichier n\'est pas disponible. Vérifiez votre connexion, ou ajoutez à nouveau l\'ordonnance.'}
          </p>
        ) : doc.mimeType === 'application/pdf' ? (
          <iframe title="Ordonnance" src={`data:application/pdf;base64,${data}`} style={{ width: '80vw', height: '75vh', border: 'none', borderRadius: 8 }} />
        ) : (
          <img src={`data:${doc.mimeType};base64,${data}`} alt="Ordonnance" style={{ maxWidth: '80vw', maxHeight: '75vh', objectFit: 'contain', borderRadius: 8 }} />
        )}
      </div>
    </div>
  )
}
