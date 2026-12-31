import { useState } from 'react'
import type { NoteSeanceRecord } from '../../types'
import { BottomSheet } from '../../design/sheets'
import { IconClose, IconPlus } from '../../design/icons'
import { addUnique, lastResult, type SessionMeasure } from './sessionModel'

interface Props {
  measures: SessionMeasure[]
  onChange: (next: SessionMeasure[]) => void
  suggestions: string[]
  previous: NoteSeanceRecord[]
}

/** Le praticien compose sa liste ; le résultat précédent reste visible pour comparer. */
export function TestsBlock({ measures, onChange, suggestions, previous }: Props) {
  const [picking, setPicking] = useState(false)
  const [query, setQuery] = useState('')
  const names = measures.map(m => m.nom)
  const set = (i: number, resultat: string) => onChange(measures.map((m, j) => (j === i ? { ...m, resultat } : m)))
  const toggle = (nom: string) => onChange(names.includes(nom) ? measures.filter(m => m.nom !== nom) : [...measures, { nom, resultat: '' }])
  const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const options = names.reduce(addUnique, suggestions).filter(s => fold(s).includes(fold(query.trim())))
  const isNew = query.trim() && !options.some(o => fold(o) === fold(query.trim()))
  const addTyped = () => { if (isNew) toggle(query.trim()); setQuery('') }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {measures.length > 0 && (
        <div className="ui-card">
          {measures.map((m, i) => {
            const last = lastResult(previous, m.nom)
            return (
              <div key={m.nom} className="session-row test-row">
                <div style={{ flex: '1 1 150px', minWidth: 0 }}><b>{m.nom}</b>{last && <small>{last.resultat} le {last.date}</small>}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {['Négatif', 'Positif'].map((v, k) => (
                    <button key={v} type="button" className="ui-chip" aria-label={`${m.nom} ${v.toLowerCase()}`} aria-pressed={m.resultat === v} onClick={() => set(i, m.resultat === v ? '' : v)}>{k ? '+' : '−'}</button>
                  ))}
                  <input type="text" className="input-luxe" aria-label={`Résultat ${m.nom}`} placeholder="Valeur" value={m.resultat} onChange={e => set(i, e.target.value)} />
                  <button type="button" className="ui-icon-btn" aria-label={`Retirer ${m.nom}`} onClick={() => toggle(m.nom)}><IconClose size={16} /></button>
                </div>
              </div>
            )
          })}
        </div>
      )}
      <button type="button" className="ui-btn soft small" style={{ justifySelf: 'start' }} onClick={() => setPicking(true)}><IconPlus size={17} />{measures.length ? 'Ajouter ou retirer des tests' : 'Choisir des tests'}</button>

      <BottomSheet open={picking} onClose={() => { setPicking(false); setQuery('') }} title="Tests et mesures"
        footer={<button type="button" className="ui-btn primary" style={{ width: '100%' }} onClick={() => { setPicking(false); setQuery('') }}>Terminé</button>}>
        <form onSubmit={e => { e.preventDefault(); addTyped() }}>
          <input type="text" className="input-luxe" aria-label="Chercher ou ajouter un test" placeholder="Chercher, ou écrire votre propre test" value={query} onChange={e => setQuery(e.target.value)} />
        </form>
        <div className="chip-wrap" style={{ marginTop: 14, minHeight: 180, alignContent: 'flex-start' }}>
          {isNew && <button type="button" className="ui-chip" onClick={addTyped}>Ajouter « {query.trim()} »</button>}
          {options.map(o => <button key={o} type="button" className="ui-chip" aria-pressed={names.includes(o)} onClick={() => toggle(o)}>{o}</button>)}
        </div>
      </BottomSheet>
    </div>
  )
}
