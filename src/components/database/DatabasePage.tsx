import { useRef, useState, type TouchEvent } from 'react'
import { IconPlus, IconUsers } from '../../design/icons'
import { ScreenHeader } from '../../design/ui'
import { useDatabaseContext } from './DatabaseContext'
import { PatientListView } from './PatientListView'
import { PatientDetailView } from './PatientDetailView'

/**
 * Écran « Patients » : la liste et le dossier, côte à côte sur grand écran,
 * l'un après l'autre sinon (cf. `.patients` dans ui.css).
 */
export function DatabasePage() {
  const { selectedPatient, setSelectedPatient, setShowAddPatientChoice } = useDatabaseContext()
  const swipeBack = useEdgeSwipe(() => setSelectedPatient(null))

  return (
    <div className={`patients${selectedPatient ? ' has-selection' : ''}`}>
      <section className="patients-list" aria-label="Liste des patients">
        <ScreenHeader
          title="Patients"
          actions={
            <button type="button" className="ui-btn soft small" onClick={() => setShowAddPatientChoice(true)} aria-label="Ajouter un patient">
              <IconPlus size={17} />Ajouter
            </button>
          }
        />
        <PatientListView />
      </section>
      <section className="patients-detail" aria-label="Dossier du patient" {...swipeBack}>
        {selectedPatient ? <PatientDetailView key={selectedPatient} /> : (
          <div className="ui-empty" style={{ flex: 1 }}>
            <span className="ui-avatar large tone-primary"><IconUsers size={26} /></span>
            <strong>Choisissez un patient</strong>
            Son dossier s’affichera ici.
          </div>
        )}
      </section>
    </div>
  )
}

const EDGE = 32
const TRIGGER = 90

/** Retour à la liste en glissant depuis le bord gauche, comme dans les apps iOS. */
function useEdgeSwipe(onBack: () => void) {
  const start = useRef<{ x: number; y: number } | null>(null)
  const [offset, setOffset] = useState(0)
  return {
    onTouchStart: (e: TouchEvent<HTMLElement>) => {
      const { clientX: x, clientY: y } = e.touches[0]
      const sideBySide = e.currentTarget.getBoundingClientRect().left > EDGE
      start.current = !sideBySide && x < EDGE ? { x, y } : null
    },
    onTouchMove: (e: TouchEvent<HTMLElement>) => {
      if (!start.current) return
      const dx = e.touches[0].clientX - start.current.x
      if (offset === 0 && Math.abs(e.touches[0].clientY - start.current.y) > Math.abs(dx)) { start.current = null; return }
      setOffset(Math.max(0, dx))
    },
    onTouchEnd: () => {
      if (start.current && offset > TRIGGER) onBack()
      start.current = null
      setOffset(0)
    },
    style: offset ? { transform: `translateX(${offset}px)`, opacity: Math.max(0.4, 1 - offset / 500) } : undefined,
  }
}
