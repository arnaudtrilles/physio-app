import { useEffect, useState } from 'react'
import { IconDownload, IconSend } from '../design/icons'
import { loadDocumentFonts } from '../lib/pdf/layout'

export interface BuiltPdf { blob: Blob; fileName: string; save: () => void }

const canShareFiles = (): boolean => {
  try { return !!navigator.canShare?.({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] }) } catch { return false }
}

/**
 * Sortir un document. Sur iPhone et iPad, la feuille de partage réunit l'envoi,
 * l'impression et l'enregistrement ; ailleurs, le fichier est téléchargé.
 */
export function PdfButtons({ build, onDone, shareLabel = 'Partager ou imprimer' }: { build: () => BuiltPdf; onDone?: (pdf: BuiltPdf) => void; shareLabel?: string }) {
  const [shareable] = useState(canShareFiles)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  // Le partage doit suivre le geste de près : la police est déjà là quand on touche le bouton.
  useEffect(() => { void loadDocumentFonts() }, [])

  const run = async (share: boolean) => {
    setBusy(true)
    setError('')
    try {
      await loadDocumentFonts()
      const pdf = build()
      if (share) await navigator.share({ files: [new File([pdf.blob], pdf.fileName, { type: 'application/pdf' })] })
      else pdf.save()
      onDone?.(pdf)
      setDone(true)
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError(`Le PDF n’a pas pu être créé : ${e instanceof Error ? e.message : 'erreur inconnue'}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {error && <p role="alert" style={{ color: 'var(--danger)', fontSize: '0.95rem' }}>{error}</p>}
      {shareable && <button type="button" className="ui-btn primary" disabled={busy} onClick={() => run(true)}><IconSend size={18} />{shareLabel}</button>}
      <button type="button" className={`ui-btn${shareable ? '' : ' primary'}`} disabled={busy} onClick={() => run(false)}>
        <IconDownload size={18} />{busy ? 'Création du PDF…' : done && !shareable ? 'Télécharger à nouveau' : 'Télécharger le PDF'}
      </button>
    </>
  )
}
