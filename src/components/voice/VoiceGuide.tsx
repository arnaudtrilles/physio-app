import { useState } from 'react'
import { IconCheck } from '../../design/icons'
import { heardItems, type GuideItem } from './guideItems'

const KEY = 'physio_pense_bete'
const readShown = () => { try { return localStorage.getItem(KEY) !== 'non' } catch { return true } }

export function VoiceGuide({ items, text }: { items: GuideItem[]; text: string }) {
  const [shown, setShown] = useState(readShown)
  // Le choix manuel l'emporte : on peut recocher un point entendu à tort.
  const [manual, setManual] = useState<Record<string, boolean>>({})
  const heard = heardItems(items, text)
  const toggleShown = () => {
    setShown(!shown)
    try { localStorage.setItem(KEY, shown ? 'non' : 'oui') } catch { /* stockage indisponible */ }
  }
  return (
    <aside className="voice-guide" aria-label="Pense-bête">
      <button type="button" className="voice-guide-toggle" aria-expanded={shown} onClick={toggleShown}>{shown ? 'Masquer le pense-bête' : 'Afficher le pense-bête'}</button>
      {shown && (
        <ul>
          {items.map(i => {
            const done = manual[i.id] ?? heard.has(i.id)
            return (
              <li key={i.id}>
                <button type="button" aria-pressed={done} onClick={() => setManual(m => ({ ...m, [i.id]: !done }))}>
                  <span className="voice-guide-dot">{done && <IconCheck size={12} strokeWidth={3} />}</span>
                  <span>{i.label}{i.hint && !done && <small>{i.hint}</small>}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </aside>
  )
}
