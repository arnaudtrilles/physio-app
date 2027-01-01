import type { Lecture } from '../../types'
import type { ReactNode } from 'react'
import { frenchSpaces } from '../../utils/typography'
import { trendLine, type MeasureTrend } from '../../utils/measureTrends'

interface LecturePanelProps {
  lecture: Lecture
  /** Réponses « Oui » aux drapeaux et contre-indications : recopiées par l'app, sans IA. */
  flags: string[]
  /** Comparaisons calculées par l'app, sans IA. */
  trends: MeasureTrend[]
  outdated: boolean
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return <section><h6>{title}</h6>{children}</section>
}
const Source = ({ children }: { children: string }) => (children ? <small> {children}</small> : null)
const Facts = ({ items }: { items: Lecture['suspens'] }) => (
  <ul>{items.map((f, i) => <li key={i}>{frenchSpaces(f.texte)}<Source>{f.source}</Source></li>)}</ul>
)

/** Ce que le dossier dit, rapproché. L'interprétation reste au praticien. */
export function LecturePanel({ lecture: l, flags, trends, outdated }: LecturePanelProps) {
  return (
    <div className="entry-detail entry-ai lecture">
      <h5>Lecture du dossier</h5>
      {outdated && <p className="lecture-old">Le dossier a changé depuis cette lecture.</p>}
      {l.essentiel && <p>{frenchSpaces(l.essentiel)}</p>}
      {flags.length > 0 && <Block title="Drapeaux notés « Oui »"><p>{flags.join(', ')}</p></Block>}
      {trends.length > 0 && <Block title="Mesures depuis le départ"><ul>{trends.map((t, i) => <li key={i}>{frenchSpaces(trendLine(t))}</li>)}</ul></Block>}
      {l.regards.length > 0 && (
        <Block title="À mettre en regard">
          {l.regards.map((g, i) => <div key={i} className="lecture-group">{g.titre && <b>{frenchSpaces(g.titre)}</b>}<Facts items={g.faits} /></div>)}
        </Block>
      )}
      {l.ecarts.length > 0 && (
        <Block title="Ne concorde pas">{l.ecarts.map((e, i) => <div key={i} className="lecture-group"><Facts items={e.faits} /></div>)}</Block>
      )}
      {l.suites.length > 0 && (
        <Block title="Fait, puis noté">
          <ul>{l.suites.map((s, i) => <li key={i}><b>{frenchSpaces(s.fait)}</b><br />{frenchSpaces(s.suite)}<Source>{s.source}</Source></li>)}</ul>
        </Block>
      )}
      {l.suspens.length > 0 && <Block title="Resté en suspens"><Facts items={l.suspens} /></Block>}
      {l.patient.length > 0 && <Block title="Ce qui compte pour le patient"><Facts items={l.patient} /></Block>}
      <p className="lecture-note">L’IA relit et rapproche vos notes. Vérifiez les faits, l’interprétation vous revient.</p>
    </div>
  )
}
