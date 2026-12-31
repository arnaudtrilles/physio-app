import { useState } from 'react'
import { DictableTextarea } from '../VoiceMic'

// ─── MRC scale description ─────────────────────────────────────────────────
const MRC_DESCRIPTIONS = [
  { grade: '0',  desc: 'Aucune contraction musculaire' },
  { grade: '1',  desc: 'Trace de contraction, pas de mouvement' },
  { grade: '2',  desc: 'Mouvement possible sans gravité' },
  { grade: '3',  desc: 'Mouvement complet contre gravité' },
  { grade: '3+', desc: 'Contre gravité avec légère résistance' },
  { grade: '4-', desc: 'Résistance légère' },
  { grade: '4',  desc: 'Contre résistance modérée' },
  { grade: '4+', desc: 'Résistance modérée à forte' },
  { grade: '5',  desc: 'Force normale (complet)' },
]

export const MRC_GRADES = ['0', '1', '2', '3', '3+', '4-', '4', '4+']

// ─── MRC info tooltip ──────────────────────────────────────────────────────
export function MRCInfo() {
  const [visible, setVisible] = useState(false)
  return (
    <span style={{ position: 'relative', display: 'inline-block', verticalAlign: 'middle', marginLeft: 6 }}>
      <button
        onClick={() => setVisible(v => !v)}
        style={{ width: 18, height: 18, borderRadius: '50%', border: '1.5px solid var(--primary)', background: visible ? 'var(--primary)' : 'transparent', color: visible ? 'white' : 'var(--primary)', fontSize: '0.875rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1, padding: 0, flexShrink: 0 }}
        aria-label="Échelle MRC"
      >
        i
      </button>
      {visible && (
        <div
          onClick={() => setVisible(false)}
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9998, background: 'rgba(0,0,0,0.15)' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', background: 'rgba(15,23,42,0.72)', borderRadius: 14, padding: '1rem 1.25rem', zIndex: 9999, minWidth: 260, maxWidth: 320, boxShadow: '0 8px 32px rgba(0,0,0,0.2)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}>
            <div style={{ fontWeight: 700, color: 'white', fontSize: '0.975rem', marginBottom: '0.6rem' }}>Échelle MRC</div>
            {MRC_DESCRIPTIONS.map(({ grade, desc }) => (
              <div key={grade} style={{ display: 'flex', gap: 8, marginBottom: '0.3rem' }}>
                <span style={{ fontWeight: 700, color: 'var(--info-border)', minWidth: 24, fontSize: '0.925rem' }}>{grade}</span>
                <span style={{ color: 'rgba(255,255,255,0.82)', fontSize: '0.925rem', lineHeight: 1.4 }}>{desc}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </span>
  )
}

// ─── AmplitudeInput ────────────────────────────────────────────────────────
// value: '' = complet by default (nothing shown), anything else = incomplet + text
export function AmplitudeInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const isIncomplet = value !== '' && value !== 'complet'
  const [editing, setEditing] = useState(isIncomplet)

  const toggle = () => {
    if (editing) { onChange(''); setEditing(false) }
    else { setEditing(true) }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <button
        onClick={toggle}
        style={{
          padding: '3px 9px', fontSize: '0.875rem', fontWeight: editing ? 600 : 400, cursor: 'pointer', lineHeight: '18px',
          transition: 'all 0.18s', borderRadius: 'var(--radius-full)', flexShrink: 0, alignSelf: 'flex-start',
          background: editing ? 'var(--info-soft)' : 'var(--input-bg)',
          color: editing ? 'var(--primary-dark)' : 'var(--text-muted)',
          boxShadow: editing ? 'none' : '0 1px 2px rgba(0,0,0,0.04)',
          border: editing ? '2px solid var(--primary)' : '1.5px solid var(--border-color)',
        }}
      >
        Incomplet
      </button>
      {editing && (
        <input
          value={value === 'complet' ? '' : value}
          onChange={e => onChange(e.target.value)}
          placeholder="ex: 45°"
          style={{ width: '100%', maxWidth: 100, fontSize: '0.925rem', color: 'var(--text-main)', background: 'var(--input-bg)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', padding: '4px 8px', outline: 'none' }}
          autoFocus
        />
      )}
    </div>
  )
}

// ─── ForceInput ────────────────────────────────────────────────────────────
// value: '' = neutral, 'complet' = MRC 5, '0'/'1'/'2'/'3'/'3+'/'4-'/'4'/'4+' = grade
// ─── OuiNon ────────────────────────────────────────────────────────────────
export function OuiNon({ label, value, onChange, detail, onDetailChange }: { label: string; value: string; onChange: (v: string) => void; detail?: string; onDetailChange?: (v: string) => void }) {
  return (
    <div className="oui-non-group" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="oui-non-label">{label}</span>
        <div className="oui-non-btns">
          {['Oui', 'Non'].map(v => (
            <button key={v} className={`oui-non-btn${value === v.toLowerCase() ? ' active' : ''}`} onClick={() => onChange(value === v.toLowerCase() ? '' : v.toLowerCase())}>{v}</button>
          ))}
        </div>
      </div>
      {value === 'oui' && onDetailChange && (
        <DictableTextarea value={detail ?? ''} onChange={e => onDetailChange(e.target.value)} placeholder="Préciser…" rows={2}
          textareaStyle={{ marginTop: 6, width: '100%', padding: '0.45rem 0.7rem', fontSize: '0.975rem', color: 'var(--text-main)', background: 'var(--input-bg)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', resize: 'vertical', boxSizing: 'border-box' }} />
      )}
    </div>
  )
}

// ─── SectionHeader ─────────────────────────────────────────────────────────
export function SectionHeader({ title, open, onToggle, color = 'var(--text-main)' }: { title: string; open: boolean; onToggle: () => void; color?: string }) {
  return (
    <button type="button" className="bilan-collapsible-header" aria-expanded={open} onClick={onToggle}>
      <span className="bilan-collapsible-title" style={{ color }}>{title}</span>
      <svg className={`bilan-collapsible-chevron${open ? ' open' : ''}`} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="6 9 12 15 18 9"/>
      </svg>
    </button>
  )
}

// ─── Écrit ou vocal ────────────────────────────────────────────────────────
export function ModeTabs({ vocal, onChange, disabled }: { vocal: boolean; onChange: (vocal: boolean) => void; disabled?: boolean }) {
  return (
    <div className="ui-tabs" role="tablist" aria-label="Mode de saisie" style={{ margin: '0 0 22px' }}>
      {[false, true].map(v => (
        <button key={String(v)} type="button" role="tab" aria-selected={vocal === v} disabled={disabled && vocal !== v} onClick={() => onChange(v)}>{v ? 'Vocal' : 'Écrit'}</button>
      ))}
    </div>
  )
}

// ─── ScoreRow ──────────────────────────────────────────────────────────────
export interface ScoreRowResult {
  display?: string
  interpretation?: string
  subscores?: Record<string, number | string>
  color?: 'green' | 'orange' | 'red' | 'gray'
}

export function ScoreRow({ label, value, onChange, onOpenQuestionnaire, result }: {
  label: string
  value: string
  onChange: (v: string) => void
  onOpenQuestionnaire?: () => void
  result?: ScoreRowResult
}) {
  const colorFor = (c?: string): string =>
    c === 'green' ? 'var(--success)' : c === 'orange' ? 'var(--warning)' : c === 'red' ? 'var(--danger)' : 'var(--text-muted)'

  const hasResult = result && (result.display || result.interpretation || result.subscores)

  return (
    <div style={{ borderBottom: hasResult ? '1px solid var(--border-color)' : undefined, paddingBottom: hasResult ? 8 : 0, marginBottom: hasResult ? 6 : 0 }}>
      <div className="oui-non-group" style={{ borderBottom: 'none', marginBottom: 0 }}>
        <span className="oui-non-label" style={{ fontSize: '0.975rem' }}>{label}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {!hasResult && (
            <input value={value} onChange={e => onChange(e.target.value)}
              style={{ width: 80, textAlign: 'right', border: 'none', borderBottom: '1px solid var(--border-color)', background: 'transparent', fontSize: '1rem', color: 'var(--text-main)', padding: '0.1rem 0.3rem' }} placeholder="—" />
          )}
          {onOpenQuestionnaire && (
            <button
              onClick={onOpenQuestionnaire}
              title="Remplir le questionnaire interactif"
              style={{
                background: hasResult ? 'var(--secondary)' : 'var(--primary)',
                color: hasResult ? 'var(--primary)' : 'white',
                border: hasResult ? '1px solid var(--primary)' : 'none',
                borderRadius: 6, padding: '3px 8px', fontSize: '0.9rem', fontWeight: 600,
                cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, lineHeight: 1,
              }}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>
                <rect width="8" height="4" x="8" y="2" rx="1" ry="1"/>
              </svg>
              {hasResult ? 'Modifier' : 'Remplir'}
            </button>
          )}
        </div>
      </div>
      {hasResult && (
        <div style={{ marginTop: 6, paddingLeft: 2 }}>
          {result?.display && (
            <div style={{ fontSize: '0.9rem', fontWeight: 600, color: colorFor(result.color), fontVariantNumeric: 'tabular-nums' }}>
              {result.display}
            </div>
          )}
          {result?.interpretation && (
            <div style={{ fontSize: '0.9rem', color: colorFor(result.color), marginTop: 1 }}>
              {result.interpretation}
            </div>
          )}
          {result?.subscores && Object.keys(result.subscores).length > 0 && (
            <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: 2, lineHeight: 1.4 }}>
              {Object.entries(result.subscores).map(([k, v]) => (
                <span key={k} style={{ display: 'inline-block', marginRight: 8 }}>
                  <strong style={{ fontWeight: 600 }}>{k}:</strong> {v}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── EVA Scale (0-10, button-row style) ───────────────────────────────────
// Single source of truth for pain intensity input everywhere in the app.
// Visual: big colored number + row of 11 clickable buttons (0→10).
// Compact mode shrinks the layout for inline/grid contexts.
export function EVASlider({
  label = 'EVA', value, onChange, compact = false, disabled = false,
}: {
  label?: string
  value: string
  onChange: (v: string) => void
  compact?: boolean
  disabled?: boolean
}) {
  const num = value === '' ? null : Number(value)
  const tone = num === null ? '' : num <= 3 ? 'low' : num <= 6 ? 'mid' : 'high'
  return (
    <div className={`eva${compact ? ' compact' : ''}`} style={{ opacity: disabled ? 0.6 : 1 }}>
      {label && <div className="eva-label">{label}{num !== null && <b>{value}/10</b>}</div>}
      <div className="eva-scale" role="group" aria-label={`${label || 'Douleur'}, de 0 à 10`}>
        {Array.from({ length: 11 }, (_, i) => (
          <button key={i} type="button" disabled={disabled} aria-pressed={value === String(i)} className={value === String(i) ? tone : undefined}
            onClick={() => onChange(value === String(i) ? '' : String(i))}>{i}</button>
        ))}
      </div>
      {!compact && <div className="eva-ends"><span>Aucune douleur</span><span>Maximale</span></div>}
    </div>
  )
}

export function ForceInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const isIncomplet = value !== '' && value !== 'complet'
  const [editing, setEditing] = useState(isIncomplet)

  const toggle = () => {
    if (editing) { onChange(''); setEditing(false) }
    else { setEditing(true) }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <button
        onClick={toggle}
        style={{
          padding: '3px 9px', fontSize: '0.875rem', fontWeight: editing ? 600 : 400, cursor: 'pointer', lineHeight: '18px',
          transition: 'all 0.18s', borderRadius: 'var(--radius-full)', flexShrink: 0, alignSelf: 'flex-start',
          background: editing ? 'var(--info-soft)' : 'var(--input-bg)',
          color: editing ? 'var(--primary-dark)' : 'var(--text-muted)',
          boxShadow: editing ? 'none' : '0 1px 2px rgba(0,0,0,0.04)',
          border: editing ? '2px solid var(--primary)' : '1.5px solid var(--border-color)',
        }}
      >
        Incomplet
      </button>
      {editing && (
        <select
          value={value === 'complet' ? '' : value}
          onChange={e => onChange(e.target.value)}
          style={{ fontSize: '0.925rem', color: 'var(--text-main)', background: 'var(--input-bg)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-xl)', padding: '4px 8px', outline: 'none', cursor: 'pointer', maxWidth: 100 }}
          autoFocus
        >
          <option value="">—</option>
          {MRC_GRADES.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
      )}
    </div>
  )
}
