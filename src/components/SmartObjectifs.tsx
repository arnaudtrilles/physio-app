import { memo, useState } from 'react'
import type { SmartObjectif } from '../types'
import { IconCheckCircle, IconEdit, IconFlag, IconPlus, IconRefresh, IconTrash } from '../design/icons'

interface SmartObjectifsProps {
  objectifs: SmartObjectif[]
  patientKey: string
  onUpdate: (objectifs: SmartObjectif[]) => void
}

const ZONES = ['Épaule', 'Genou', 'Hanche', 'Cheville', 'Cervical', 'Lombaire', 'Général']
const EMPTY = { titre: '', cible: '', dateCible: '', zone: '' }
type Draft = typeof EMPTY

const formatDate = (raw: string) => (raw.includes('-') ? raw.split('-').reverse().join('/') : raw)

/** Objectifs mesurables et datés du patient. */
export const SmartObjectifs = memo(function SmartObjectifs({ objectifs, patientKey, onUpdate }: SmartObjectifsProps) {
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const mine = objectifs.filter(o => o.patientKey === patientKey)
  const current = mine.filter(o => o.status === 'en_cours')
  const done = mine.filter(o => o.status !== 'en_cours')

  const setStatus = (id: number, status: SmartObjectif['status']) => onUpdate(objectifs.map(o => (o.id === id ? { ...o, status } : o)))
  const remove = (id: number) => onUpdate(objectifs.filter(o => o.id !== id))
  const save = (draft: Draft) => {
    const fields = { titre: draft.titre.trim(), cible: draft.cible.trim(), dateCible: draft.dateCible, zone: draft.zone || 'Général' }
    onUpdate(editing === 'new'
      ? [...objectifs, { id: Date.now(), patientKey, ...fields, status: 'en_cours', createdAt: new Date().toLocaleDateString('fr-FR') }]
      : objectifs.map(o => (o.id === editing ? { ...o, ...fields } : o)))
    setEditing(null)
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {current.map(o => editing === o.id ? (
        <GoalForm key={o.id} initial={{ titre: o.titre, cible: o.cible, dateCible: o.dateCible, zone: o.zone }} onSave={save} onCancel={() => setEditing(null)} />
      ) : (
        <article key={o.id} className="ui-card pad">
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, lineHeight: 1.35 }}>{o.titre}</h3>
          <p style={{ marginTop: 3, color: 'var(--text-soft)', lineHeight: 1.45 }}>{o.cible}</p>
          <p style={{ marginTop: 3, fontSize: '0.9rem', color: 'var(--text-muted)' }}>{[o.zone, o.dateCible && `échéance le ${formatDate(o.dateCible)}`].filter(Boolean).join(', ')}</p>
          <div className="ui-row-actions" style={{ marginTop: 14 }}>
            <button type="button" className="ui-btn soft small" onClick={() => setStatus(o.id, 'atteint')}><IconCheckCircle size={17} />Atteint</button>
            <button type="button" className="ui-btn small" onClick={() => setStatus(o.id, 'non_atteint')}>Non atteint</button>
            <button type="button" className="ui-icon-btn" style={{ marginLeft: 'auto' }} aria-label="Modifier l’objectif" onClick={() => setEditing(o.id)}><IconEdit size={18} /></button>
            <button type="button" className="ui-icon-btn" aria-label="Supprimer l’objectif" onClick={() => remove(o.id)}><IconTrash size={18} /></button>
          </div>
        </article>
      ))}

      {editing === 'new' ? <GoalForm initial={EMPTY} onSave={save} onCancel={() => setEditing(null)} /> : mine.length === 0 ? (
        <div className="ui-card ui-empty">
          <span className="ui-avatar large tone-primary"><IconFlag size={26} /></span>
          <strong>Aucun objectif fixé</strong>
          Un objectif mesurable et daté aide le patient à se situer.
          <button type="button" className="ui-btn primary" onClick={() => setEditing('new')}><IconPlus size={18} />Ajouter un objectif</button>
        </div>
      ) : (
        <button type="button" className="ui-btn soft" onClick={() => setEditing('new')}><IconPlus size={18} />Ajouter un objectif</button>
      )}

      {done.length > 0 && (
        <section>
          <div className="ui-section-head"><h2>Terminés</h2></div>
          <div className="ui-card">
            {done.map(o => (
              <div key={o.id} className="set-row">
                <span className="ui-row-text" style={{ fontWeight: 600 }}>{o.titre}</span>
                <span className={`ui-badge tone-${o.status === 'atteint' ? 'success' : 'danger'}`}>{o.status === 'atteint' ? 'Atteint' : 'Non atteint'}</span>
                <button type="button" className="ui-icon-btn" aria-label="Reprendre l’objectif" onClick={() => setStatus(o.id, 'en_cours')}><IconRefresh size={17} /></button>
                <button type="button" className="ui-icon-btn" aria-label="Supprimer l’objectif" onClick={() => remove(o.id)}><IconTrash size={17} /></button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
})

function GoalForm({ initial, onSave, onCancel }: { initial: Draft; onSave: (draft: Draft) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(initial)
  const set = (key: keyof Draft, value: string) => setDraft(d => ({ ...d, [key]: value }))
  return (
    <form className="ui-card pad ui-form" onSubmit={e => { e.preventDefault(); onSave(draft) }}>
      <label><span className="ui-label">Objectif</span><input autoFocus type="text" className="input-luxe" placeholder="Ex : récupérer la flexion complète" value={draft.titre} onChange={e => set('titre', e.target.value)} /></label>
      <label><span className="ui-label">Cible mesurable</span><input type="text" className="input-luxe" placeholder="Ex : flexion du genou à 120°" value={draft.cible} onChange={e => set('cible', e.target.value)} /></label>
      <div className="ui-form-pair">
        <label><span className="ui-label">Échéance</span><input type="date" className="input-luxe" value={draft.dateCible} onChange={e => set('dateCible', e.target.value)} /></label>
        <label><span className="ui-label">Zone</span>
          <select className="input-luxe" value={draft.zone} onChange={e => set('zone', e.target.value)}>
            <option value="">Choisir</option>
            {[...new Set([...ZONES, draft.zone].filter(Boolean))].map(z => <option key={z} value={z}>{z}</option>)}
          </select>
        </label>
      </div>
      <div className="ui-row-actions">
        <button type="button" className="ui-btn small" onClick={onCancel}>Annuler</button>
        <button type="submit" className="ui-btn primary small grow" disabled={!draft.titre.trim() || !draft.cible.trim()}>Enregistrer</button>
      </div>
    </form>
  )
}
