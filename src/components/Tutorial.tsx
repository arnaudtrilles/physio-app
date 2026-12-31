import { useState, type ReactNode } from 'react'
import { BottomSheet } from '../design/sheets'
import { IconActivity, IconClipboard, IconMic, IconUsers } from '../design/icons'

const PAGES: { icon: ReactNode; title: string; text: string }[] = [
  { icon: <IconUsers size={30} />, title: 'Tout part du patient', text: 'Ajoutez un patient depuis l’accueil. Son dossier réunit bilans, séances, objectifs et documents, zone par zone.' },
  { icon: <IconClipboard size={30} />, title: 'Vos bilans, à votre façon', text: 'Seul l’essentiel s’affiche. Ajoutez des tests ou choisissez vos rubriques : l’application s’en souvient.' },
  { icon: <IconMic size={30} />, title: 'Dictez, elle rédige', text: 'Dictez après la séance ou laissez-la écouter pendant. Un pense-bête discret rappelle ce qu’il reste à dire, et vous relisez avant d’enregistrer.' },
  { icon: <IconActivity size={30} />, title: 'Une séance en quelques gestes', text: 'Touchez « Nouvelle séance » : la précédente s’affiche, vous reprenez ses techniques et notez ce qui change.' },
]

export function Tutorial({ onDone }: { onDone: () => void }) {
  const [page, setPage] = useState(0)
  const last = page === PAGES.length - 1
  const { icon, title, text } = PAGES[page]
  return (
    <BottomSheet open onClose={onDone}>
      <div className="tour">
        <span className="gate-logo">{icon}</span>
        <h2>{title}</h2>
        <p>{text}</p>
        <div className="tour-dots" role="img" aria-label={`Page ${page + 1} sur ${PAGES.length}`}>{PAGES.map((_, i) => <i key={i} className={i === page ? 'on' : ''} />)}</div>
        <div className="gate-nav">
          {!last && <button type="button" className="ui-btn" onClick={onDone}>Passer</button>}
          <button type="button" className="ui-btn primary grow" onClick={() => last ? onDone() : setPage(page + 1)}>{last ? 'C’est parti' : 'Suivant'}</button>
        </div>
      </div>
    </BottomSheet>
  )
}
