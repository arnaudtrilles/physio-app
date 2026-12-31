import { createPortal } from 'react-dom'
import { ActionSheet } from '../design/sheets'
import { ConfirmDialog } from '../design/ui'
import { IconClose, IconDownload, IconEdit, IconExternal, IconFile, IconFileText, IconImage, IconLock, IconMoreH, IconTrash } from '../design/icons'
import { DocumentSourceButton } from './DocumentSourceButton'
import { memo, useEffect, useMemo, useState } from 'react'
import type { BilanRecord, PatientDocument, PatientDocumentSource } from '../types'
import { sourceBadgeLabel } from '../utils/pdfPersistence'
import { useCloudFile } from '../hooks/useCloudFile'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type RenameTarget =
  | { kind: 'bilan'; bilanId: number; docIndex: number }
  | { kind: 'standalone'; docId: string }

export type DeleteTarget =
  | { kind: 'bilan'; bilanId: number; docIndex: number }
  | { kind: 'standalone'; docId: string }

interface UnifiedDoc {
  key: string
  name: string
  mimeType: string
  data: string          // version caviardée (ou brute si non masqué)
  originalData?: string // version originale pour affichage/impression
  masked?: boolean
  addedAt: string
  // source
  kind: 'bilan' | 'standalone'
  bilanId?: number
  bilanZone?: string
  bilanDate?: string
  docIndex?: number
  docId?: string
  /** Origine d'un document standalone (upload vs PDF auto-généré). */
  patientDocSource?: PatientDocumentSource
  /** true = PDF auto-généré par l'app (badge dédié). */
  generated?: boolean
  /** Chemin Supabase Storage pour récupération lazy si `data` est vide. */
  storagePath?: string
}

interface DossierDocumentsProps {
  bilans: BilanRecord[]
  standaloneDocs: PatientDocument[]
  onRename: (target: RenameTarget, newName: string) => void
  onDelete: (target: DeleteTarget) => void
  onAddRaw: (dataUrl: string, name: string, mimeType: string) => void
  /** Relancer le caviardage sur un document standalone existant */
  onRemask?: (docId: string) => void
  /**
   * Persiste localement le binaire récupéré depuis Supabase Storage
   * (cas : ouverture cross-device d'un doc sans `data`). Si absent,
   * le doc est juste affiché sans cacher localement.
   */
  onHydrateBinary?: (
    target: { kind: 'bilan'; bilanId: number; docIndex: number } | { kind: 'standalone'; docId: string },
    base64: string,
  ) => void
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatSize(b64: string | undefined): string {
  if (!b64) return ''
  const raw = b64.startsWith('data:') ? b64.slice(b64.indexOf(',') + 1) : b64
  const bytes = Math.round((raw.length * 3) / 4)
  if (bytes < 1024) return `${bytes} o`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`
}

function ensureDataUrl(data: string | undefined, mimeType: string): string {
  if (!data) return ''
  return data.startsWith('data:') ? data : `data:${mimeType};base64,${data}`
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' })
  } catch {
    return ''
  }
}

/** Renvoie l'original si disponible, sinon la version masquée. Peut être undefined si le doc est corrompu/incomplet. */
function getDisplayData(doc: UnifiedDoc): string | undefined {
  return doc.originalData ?? doc.data
}

/**
 * Convertit base64 (avec ou sans préfixe data:) → Blob.
 * Indispensable pour iOS Safari : les data: URL bloquent l'affichage iframe au-delà de la 1ʳᵉ
 * page d'un PDF, et l'attribut `download` est ignoré sur les data: URLs. Les blob: URLs
 * fonctionnent dans les deux cas.
 */
function dataToBlob(data: string | undefined, mimeType: string): Blob | null {
  if (!data) return null
  const base64 = data.startsWith('data:') ? data.slice(data.indexOf(',') + 1) : data
  try {
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return new Blob([bytes], { type: mimeType })
  } catch {
    return null
  }
}

function triggerDownload(doc: UnifiedDoc) {
  const blob = dataToBlob(getDisplayData(doc), doc.mimeType)
  if (!blob) return
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = doc.name
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  // Délai avant revoke : Safari iOS a besoin de quelques ms pour démarrer le téléchargement
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

function DocViewer({ doc, onClose, onHydrated }: {
  doc: UnifiedDoc
  onClose: () => void
  onHydrated?: (base64: string) => void
}) {
  const isImg = doc.mimeType.startsWith('image/')
  const isPdf = doc.mimeType === 'application/pdf'

  const localData = getDisplayData(doc)
  const { data: effectiveData, loading: hydrating, error: hydrateError } = useCloudFile(localData, doc.storagePath)
  useEffect(() => {
    if (!localData && effectiveData) onHydrated?.(effectiveData)
    // Une seule fois par téléchargement, même si le parent recrée le callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localData, effectiveData])

  // Pour les PDF : on convertit en blob URL (iframe data: URL n'affiche que la 1ʳᵉ page sur iOS Safari).
  // Pour les images : data URL marche bien et reste plus simple.
  const blob = useMemo(() => isPdf ? dataToBlob(effectiveData, doc.mimeType) : null, [effectiveData, doc.mimeType, isPdf])
  const blobUrl = useMemo(() => blob ? URL.createObjectURL(blob) : null, [blob])
  useEffect(() => {
    return () => { if (blobUrl) URL.revokeObjectURL(blobUrl) }
  }, [blobUrl])

  const url = isPdf ? blobUrl : ensureDataUrl(effectiveData, doc.mimeType)
  return createPortal(
    <div className="doc-viewer" role="dialog" aria-modal="true" aria-label={doc.name}>
      <header>
        <strong>{doc.name}</strong>
        {/* Sur iPhone et iPad, l'aperçu intégré peut se limiter à la première page. */}
        {isPdf && url && <a className="ui-btn small" href={url} target="_blank" rel="noopener noreferrer"><IconExternal size={16} />Toutes les pages</a>}
        <button type="button" className="ui-icon-btn" onClick={onClose} aria-label="Fermer"><IconClose size={20} /></button>
      </header>
      {!url ? (
        <div className="ui-empty">
          <strong>{hydrating ? 'Téléchargement en cours' : 'Document indisponible'}</strong>
          <p>{hydrating
            ? 'Le document arrive depuis votre espace en ligne.'
            : hydrateError
              ? 'Le téléchargement a échoué. Vérifiez votre connexion, puis rouvrez le document.'
              : 'Son contenu est introuvable sur cet appareil et en ligne. Vous pouvez le supprimer du dossier.'}</p>
        </div>
      ) : isImg ? <img src={url} alt={doc.name} /> : <iframe src={url} title={doc.name} />}
    </div>,
    document.body,
  )
}

export const DossierDocuments = memo(function DossierDocuments({ bilans, standaloneDocs, onRename, onDelete, onAddRaw, onRemask, onHydrateBinary }: DossierDocumentsProps) {
  const [menuDoc, setMenuDoc] = useState<UnifiedDoc | null>(null)
  const [renaming, setRenaming] = useState<UnifiedDoc | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [deleting, setDeleting] = useState<UnifiedDoc | null>(null)
  const [viewingDoc, setViewingDoc] = useState<UnifiedDoc | null>(null)

  // Build unified list
  const unified: UnifiedDoc[] = []
  for (const b of bilans) {
    const docs = b.documents ?? []
    docs.forEach((d, i) => {
      unified.push({
        key: `bilan-${b.id}-${i}`,
        name: d.name,
        mimeType: d.mimeType,
        data: d.data,
        originalData: d.originalData,
        masked: d.masked,
        addedAt: d.addedAt,
        kind: 'bilan',
        bilanId: b.id,
        bilanZone: b.zone,
        bilanDate: b.dateBilan,
        docIndex: i,
        storagePath: d.storagePath,
      })
    })
  }
  for (const d of standaloneDocs) {
    unified.push({
      key: `std-${d.id}`,
      name: d.name,
      mimeType: d.mimeType,
      data: d.data,
      originalData: d.originalData,
      masked: d.masked,
      addedAt: d.addedAt,
      kind: 'standalone',
      docId: d.id,
      patientDocSource: d.source,
      generated: d.generated,
      storagePath: d.storagePath,
    })
  }
  unified.sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1))

  const target = (doc: UnifiedDoc): DeleteTarget | null =>
    doc.kind === 'bilan' && doc.bilanId != null && doc.docIndex != null ? { kind: 'bilan', bilanId: doc.bilanId, docIndex: doc.docIndex }
      : doc.kind === 'standalone' && doc.docId ? { kind: 'standalone', docId: doc.docId }
        : null

  const commitRename = () => {
    const name = renameValue.trim()
    const t = renaming && target(renaming)
    if (t && name && name !== renaming.name) onRename(t, name)
    setRenaming(null)
  }

  const handleFiles = async (files: File[]) => {
    for (const file of files) {
      if (!file.type.startsWith('image/') && file.type !== 'application/pdf') continue
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as string)
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(file)
      })
      onAddRaw(dataUrl, file.name, file.type)
    }
  }

  const origin = (doc: UnifiedDoc) => doc.kind === 'bilan'
    ? `${doc.bilanZone ?? 'Bilan'} du ${doc.bilanDate}`
    : doc.generated ? sourceBadgeLabel(doc.patientDocSource, doc.mimeType) ?? 'Créé par l’application' : 'Ajouté au dossier'

  return (
    <div className="docs">
      {unified.length === 0 ? (
        <div className="ui-empty">
          <IconFile size={30} />
          <strong>Aucun document</strong>
          <p>Ordonnances, radios, comptes rendus : tout se range ici.</p>
        </div>
      ) : (
        <ul className="ui-card docs-list">
          {unified.map(doc => (
            <li key={doc.key}>
              <button type="button" className="docs-open" onClick={() => setViewingDoc(doc)}>
                <span className="docs-icon">{doc.mimeType.startsWith('image/') ? <IconImage size={20} /> : <IconFileText size={20} />}</span>
                <span>
                  <strong>{doc.name}</strong>
                  <small>{[origin(doc), formatDate(doc.addedAt), formatSize(getDisplayData(doc))].filter(Boolean).join(' · ')}</small>
                  {doc.originalData && <span className={`ui-badge ${doc.masked ? 'tone-success' : 'tone-warning'}`}>{doc.masked ? 'Anonymisé pour l’IA' : 'Non anonymisé'}</span>}
                </span>
              </button>
              <button type="button" className="ui-icon-btn" aria-label={`Actions pour ${doc.name}`} onClick={() => setMenuDoc(doc)}><IconMoreH size={20} /></button>
            </li>
          ))}
        </ul>
      )}
      <DocumentSourceButton onFiles={handleFiles} />

      <ActionSheet open={!!menuDoc} onClose={() => setMenuDoc(null)} title={menuDoc?.name} actions={menuDoc ? [
        { label: 'Télécharger', icon: <IconDownload />, disabled: !getDisplayData(menuDoc), onClick: () => triggerDownload(menuDoc) },
        { label: 'Renommer', icon: <IconEdit />, onClick: () => { setRenameValue(menuDoc.name); setRenaming(menuDoc) } },
        ...(menuDoc.originalData && !menuDoc.masked && menuDoc.docId && onRemask
          ? [{ label: 'Anonymiser', icon: <IconLock />, onClick: () => onRemask(menuDoc.docId!) }] : []),
        { label: 'Supprimer', icon: <IconTrash />, tone: 'danger' as const, onClick: () => setDeleting(menuDoc) },
      ] : []} />

      {renaming && (
        <ConfirmDialog title="Renommer le document" confirmLabel="Renommer" onConfirm={commitRename} onCancel={() => setRenaming(null)}>
          <input className="input-luxe" aria-label="Nom du document" autoFocus value={renameValue} onChange={e => setRenameValue(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') commitRename() }} />
        </ConfirmDialog>
      )}
      {deleting && (
        <ConfirmDialog title="Supprimer ce document ?" confirmLabel="Supprimer" danger onCancel={() => setDeleting(null)} onConfirm={() => { const t = target(deleting); if (t) onDelete(t); setDeleting(null) }}>
          « {deleting.name} » sera retiré du dossier.
        </ConfirmDialog>
      )}

      {viewingDoc && (
        <DocViewer
          doc={viewingDoc}
          onClose={() => setViewingDoc(null)}
          onHydrated={base64 => {
            if (!onHydrateBinary) return
            if (viewingDoc.kind === 'bilan' && viewingDoc.bilanId != null && viewingDoc.docIndex != null) {
              onHydrateBinary({ kind: 'bilan', bilanId: viewingDoc.bilanId, docIndex: viewingDoc.docIndex }, base64)
            } else if (viewingDoc.kind === 'standalone' && viewingDoc.docId) {
              onHydrateBinary({ kind: 'standalone', docId: viewingDoc.docId }, base64)
            }
          }}
        />
      )}
    </div>
  )
})
