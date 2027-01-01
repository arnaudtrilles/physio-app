import { useEffect, useRef, useState } from 'react'
import type { Hypothese, Raisonnement } from '../../types'
import { BottomSheet } from '../../design/sheets'
import { IconBack, IconChevronDown, IconPlus, IconTrash } from '../../design/icons'
import { DictableTextarea } from '../VoiceMic'
import { METHODE, SENS, STATUTS, type FactGroup } from '../../utils/raisonnement'

interface Props {
  initial?: Raisonnement
  groups: FactGroup[]
  onSave: (r: Raisonnement) => void
  onClose: () => void
}

const today = () => new Date().toLocaleDateString('fr-FR')
const AREA = { width: '100%', padding: '12px 14px', fontSize: '1rem', color: 'var(--text-main)', background: 'var(--surface)', border: '1px solid var(--border-color)', borderRadius: 14, boxSizing: 'border-box' } as const

/** Le praticien pose ses hypothèses et classe lui-même les faits. Rien n'est suggéré. */
export function RaisonnementSheet({ initial, groups, onSave, onClose }: Props) {
  const [value, setValue] = useState<Raisonnement>(initial ?? { hypotheses: [] })
  const [openId, setOpenId] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  // Enregistré au fil de la saisie, et à coup sûr à la fermeture.
  const pending = useRef<Raisonnement | null>(null)
  const save = useRef(onSave)
  useEffect(() => { save.current = onSave })
  useEffect(() => {
    const timer = setTimeout(() => { if (pending.current) { save.current(pending.current); pending.current = null } }, 500)
    return () => clearTimeout(timer)
  }, [value])
  useEffect(() => () => { if (pending.current) save.current(pending.current) }, [])

  const update = (change: (r: Raisonnement) => Raisonnement) => setValue(prev => (pending.current = change(prev)))
  const patch = (id: string, change: (h: Hypothese) => Hypothese) =>
    update(r => ({ ...r, hypotheses: r.hypotheses.map(h => (h.id === id ? change(h) : h)) }))

  const add = () => {
    const id = crypto.randomUUID()
    update(r => ({ ...r, hypotheses: [...r.hypotheses, { id, texte: '', statut: 'ouverte', poseeLe: today(), faits: [] }] }))
    setQuery('')
    setOpenId(id)
  }

  const current = value.hypotheses.find(h => h.id === openId)
  const classify = (texte: string, source: string, sens: (typeof SENS)[number]['id']) => patch(current!.id, h => {
    const same = (f: Hypothese['faits'][number]) => f.texte === texte && f.source === source
    const before = h.faits.find(same)
    if (!before) return { ...h, faits: [...h.faits, { texte, source, sens }] }
    return { ...h, faits: before.sens === sens ? h.faits.filter(f => !same(f)) : h.faits.map(f => (same(f) ? { ...f, sens } : f)) }
  })
  const row = (texte: string, source: string) => (
    <li key={`${source}|${texte}`}>
      <p>{texte}</p>
      <div className="chip-wrap" role="group" aria-label={texte}>
        {SENS.map(s => (
          <button key={s.id} type="button" className="ui-chip" onClick={() => classify(texte, source, s.id)}
            aria-pressed={current!.faits.some(f => f.texte === texte && f.source === source && f.sens === s.id)}>{s.label}</button>
        ))}
      </div>
    </li>
  )

  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const found = words.length
    ? groups.map(g => ({ ...g, facts: g.facts.filter(f => words.every(w => `${g.title} ${f}`.toLowerCase().includes(w))) })).filter(g => g.facts.length)
    : groups

  return (
    <BottomSheet open onClose={onClose} maxHeight="92dvh" title="Raisonnement clinique"
      subtitle={current ? undefined : 'Vos hypothèses, vos arguments, votre conclusion.'}
      footer={current
        ? <button type="button" className="ui-btn primary" style={{ width: '100%' }} onClick={() => setOpenId(null)}><IconBack size={18} />Toutes les hypothèses</button>
        : <button type="button" className="ui-btn primary" style={{ width: '100%' }} onClick={onClose}>Terminé</button>}>
      {current ? (
        <div className="ui-form" key={current.id}>
          <div>
            <span className="ui-label">Votre hypothèse</span>
            <DictableTextarea aria-label="Votre hypothèse" value={current.texte} rows={2} textareaStyle={AREA}
              placeholder="Écrivez ou dictez" onChange={e => patch(current.id, h => ({ ...h, texte: e.target.value }))} />
          </div>
          <div className="chip-wrap" role="group" aria-label="État de l’hypothèse">
            {STATUTS.map(s => (
              <button key={s.id} type="button" className="ui-chip" aria-pressed={current.statut === s.id}
                onClick={() => patch(current.id, h => ({ ...h, statut: s.id, decideLe: s.id === 'ouverte' ? undefined : today() }))}>{s.label}</button>
            ))}
          </div>
          <details className="ui-details">
            <summary>M’aider à la mettre à l’épreuve<IconChevronDown size={17} /></summary>
            <ul>{METHODE.map(q => <li key={q}>{q}</li>)}</ul>
          </details>
          {current.faits.length > 0 && (
            <section><span className="ui-label">Faits classés</span><ul className="facts">{current.faits.map(f => row(f.texte, f.source))}</ul></section>
          )}
          <section>
            <label className="ui-label" htmlFor="fact-search">Faits du dossier</label>
            <input id="fact-search" type="search" className="input-luxe" style={{ width: '100%', height: 46, padding: '0 14px' }}
              placeholder="Chercher dans vos saisies" value={query} onChange={e => setQuery(e.target.value)} />
            {found.map(g => (
              <details key={`${g.title}${words.length > 0}`} className="ui-details" open={words.length > 0}>
                <summary>{g.title}<IconChevronDown size={17} /></summary>
                <ul className="facts">{g.facts.map(f => row(f, g.title))}</ul>
              </details>
            ))}
            {found.length === 0 && <p className="session-hint">Aucun fait trouvé.</p>}
          </section>
          <button type="button" className="session-remove" style={{ margin: 0 }}
            onClick={() => { update(r => ({ ...r, hypotheses: r.hypotheses.filter(h => h.id !== current.id) })); setOpenId(null) }}>
            <IconTrash size={15} /> Supprimer cette hypothèse
          </button>
        </div>
      ) : (
        <div className="ui-form">
          {value.hypotheses.map(h => (
            <button key={h.id} type="button" className="hypothesis" onClick={() => { setQuery(''); setOpenId(h.id) }}>
              <b>{h.texte.trim() || 'Hypothèse à écrire'}</b>
              <small>{[STATUTS.find(s => s.id === h.statut)!.label, ...SENS.map(s => `${h.faits.filter(f => f.sens === s.id).length} ${s.label.toLowerCase()}`)].join(' · ')}</small>
            </button>
          ))}
          <button type="button" className="ui-btn soft" onClick={add}><IconPlus size={18} />Ajouter une hypothèse</button>
          <div>
            <span className="ui-label">Votre conclusion</span>
            <DictableTextarea aria-label="Votre conclusion" value={value.conclusion ?? ''} rows={3} textareaStyle={AREA}
              placeholder="Écrivez ou dictez" onChange={e => update(r => ({ ...r, conclusion: e.target.value }))} />
          </div>
          <label className="check-line">
            <input type="checkbox" checked={!value.horsPdf} onChange={e => update(r => ({ ...r, horsPdf: !e.target.checked }))} />
            Reprendre dans le bilan PDF
          </label>
        </div>
      )}
    </BottomSheet>
  )
}
