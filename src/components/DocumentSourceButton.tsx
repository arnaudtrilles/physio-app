import { useRef, useState } from 'react'
import { ActionSheet } from '../design/sheets'
import { IconCamera, IconFile, IconImage, IconPlus } from '../design/icons'

/** Bouton d'ajout de document : appareil photo, photothèque ou fichiers. */
export function DocumentSourceButton({ onFiles, primary }: { onFiles: (files: File[]) => void; primary?: boolean }) {
  const [open, setOpen] = useState(false)
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const files = useRef<HTMLInputElement>(null)
  const picked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (list.length > 0) onFiles(list)
  }
  return (
    <>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={picked} />
      <input ref={gallery} type="file" accept="image/*" multiple hidden onChange={picked} />
      <input ref={files} type="file" accept="application/pdf,image/*" multiple hidden onChange={picked} />
      <button type="button" className={`ui-btn${primary ? ' primary' : ''}`} onClick={() => setOpen(true)}><IconPlus size={18} />Ajouter un document</button>
      <ActionSheet open={open} onClose={() => setOpen(false)} title="Ajouter un document" actions={[
        { label: 'Prendre une photo', icon: <IconCamera />, onClick: () => camera.current?.click() },
        { label: 'Choisir dans les photos', icon: <IconImage />, onClick: () => gallery.current?.click() },
        { label: 'Choisir un fichier', icon: <IconFile />, onClick: () => files.current?.click() },
      ]} />
    </>
  )
}
