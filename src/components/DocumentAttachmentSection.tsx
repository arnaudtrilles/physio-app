import { IconClose, IconImage } from '../design/icons'
import { DocumentSourceButton } from './DocumentSourceButton'
import type { BilanDocument } from '../types'
import type { ToastType } from '../hooks/useToast'

type Setter<T> = (value: T | ((prev: T) => T)) => void
type MaskingQueueItem = { dataUrl: string; name: string; mimeType: string }

interface DocumentAttachmentSectionProps {
  documents: BilanDocument[]
  setDocuments: Setter<BilanDocument[]>
  setMaskingQueue: Setter<MaskingQueueItem[]>
  showToast: (message: string, type?: ToastType) => void
}

/**
 * Section « Documents joints » d'un bilan : liste des pièces déjà attachées,
 * sélecteur de source (photo / galerie / fichiers) et conversion des PDF en
 * images. Les images brutes sont poussées dans la file de masquage (maskingQueue)
 * — le masquage des données patient reste géré par le parent.
 */
export function DocumentAttachmentSection({
  documents,
  setDocuments,
  setMaskingQueue,
  showToast,
}: DocumentAttachmentSectionProps) {
  const addFiles = (files: File[]) => {
    files.forEach(file => {
      const reader = new FileReader()
      reader.onload = async ev => {
        const dataUrl = ev.target?.result as string
        const mimeType = file.type || 'application/octet-stream'
        if (mimeType.startsWith('image/')) {
          setMaskingQueue(prev => [...prev, { dataUrl, name: file.name, mimeType }])
        } else if (mimeType === 'application/pdf') {
          showToast('Conversion du PDF en images…', 'info')
          try {
            const { pdfToImages } = await import('../utils/pdfToImages')
            const images = await pdfToImages(dataUrl)
            const baseName = file.name.replace(/\.pdf$/i, '')
            const items = images.map((imgDataUrl, i) => ({
              dataUrl: imgDataUrl,
              name: images.length > 1 ? `${baseName} — page ${i + 1}.jpg` : `${baseName}.jpg`,
              mimeType: 'image/jpeg',
            }))
            setMaskingQueue(prev => [...prev, ...items])
          } catch (err) {
            console.error('Erreur conversion PDF', err)
            showToast('Erreur lors de la conversion du PDF', 'error')
          }
        } else {
          showToast('Format non supporté. Uniquement images et PDF.', 'error')
        }
      }
      reader.readAsDataURL(file)
    })
  }

  return (
    <section className="docs bilan-docs">
      <div>
        <h3>Documents joints</h3>
        <p className="ui-subtitle">Radios, comptes rendus, IRM. Masquez le nom, la date de naissance et le numéro AVS ou de sécurité sociale avant l’envoi à l’IA.</p>
      </div>
      {documents.length > 0 && (
        <ul className="ui-card docs-list">
          {documents.map((doc, idx) => (
            <li key={idx}>
              <div className="docs-open"><span className="docs-icon"><IconImage size={20} /></span><span><strong>{doc.name}</strong></span></div>
              <button type="button" className="ui-icon-btn" aria-label={`Retirer ${doc.name}`} onClick={() => setDocuments(prev => prev.filter((_, i) => i !== idx))}><IconClose size={18} /></button>
            </li>
          ))}
        </ul>
      )}
      <DocumentSourceButton onFiles={addFiles} />
    </section>
  )
}
