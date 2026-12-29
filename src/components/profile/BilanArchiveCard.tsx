import { useState } from 'react'
import type { BilanIntermediaireRecord, BilanRecord } from '../../types'
import type { BilanArchive } from '../../utils/bilanArchive'
import type { SyncStatus } from '../../lib/syncSession'

interface BilanArchiveCardProps {
  bilans: BilanRecord[]
  followUps: BilanIntermediaireRecord[]
  ready: boolean
  syncStatus: SyncStatus
}

async function saveFile(file: File) {
  // App installée sur iPad/iPhone : le téléchargement classique n'y est pas fiable.
  const installed = window.matchMedia('(display-mode: standalone)').matches
  if (installed && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function BilanArchiveCard({ bilans, followUps, ready, syncStatus }: BilanArchiveCardProps) {
  const [progress, setProgress] = useState<string | null>(null)
  const [archive, setArchive] = useState<BilanArchive | null>(null)
  const [error, setError] = useState('')
  const total = bilans.length + followUps.length

  const prepare = async () => {
    setError('')
    setArchive(null)
    setProgress('Préparation…')
    try {
      const { buildBilanArchive } = await import('../../utils/bilanArchive')
      setArchive(await buildBilanArchive(bilans, followUps, (done, all) => setProgress(`${done} / ${all} bilans…`)))
    } catch {
      setError("L'export a échoué. Réessayez.")
    } finally {
      setProgress(null)
    }
  }

  const disabled = !ready || total === 0 || progress !== null
  const label = progress ?? (archive ? 'Enregistrer le fichier (.zip)' : 'Exporter tous les bilans (PDF)')
  return (
    <div style={{ background: 'var(--surface)', borderRadius: 'var(--radius-xl)', padding: '1.25rem', marginBottom: '1.25rem', boxShadow: 'var(--shadow-sm)', border: '1px solid var(--border-color)' }}>
      <div style={{ fontWeight: 700, color: 'var(--primary-dark)', marginBottom: '0.5rem', fontSize: '0.92rem' }}>Bilans en PDF</div>
      <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 0 1rem', lineHeight: 1.5 }}>
        Un PDF par bilan (initial, intermédiaire, sortie), rangé dans un dossier par patient, archives comprises.
        Le fichier contient des données de santé nominatives et n'est pas chiffré : gardez-le en lieu sûr.
      </p>
      {(syncStatus === 'syncing' || syncStatus === 'error') && (
        <p style={{ fontSize: '0.78rem', color: '#b45309', margin: '0 0 0.75rem' }}>
          Synchronisation non terminée : des bilans saisis sur un autre appareil peuvent manquer.
        </p>
      )}
      <button type="button" disabled={disabled} onClick={() => { void (archive ? saveFile(archive.file) : prepare()) }}
        style={{ width: '100%', padding: '0.75rem', borderRadius: 10, background: disabled ? 'var(--secondary)' : 'var(--primary)', border: 'none', color: disabled ? 'var(--text-muted)' : 'white', fontWeight: 700, fontSize: '0.88rem', cursor: disabled ? 'default' : 'pointer' }}>
        {total === 0 && ready ? 'Aucun bilan à exporter' : label}
      </button>
      <div role="status" style={{ fontSize: '0.78rem', marginTop: 8, color: 'var(--text-muted)' }}>
        {archive && `${archive.count} bilan${archive.count > 1 ? 's' : ''} prêt${archive.count > 1 ? 's' : ''}.`}
        {archive && archive.failed.length > 0 && (
          <span style={{ color: '#b91c1c' }}> Non exportés : {archive.failed.join(', ')}.</span>
        )}
        {error && <span style={{ color: '#b91c1c' }}>{error}</span>}
      </div>
    </div>
  )
}
