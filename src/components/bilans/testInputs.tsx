import { TestInfoButton } from './testInfo/TestInfoButton'
import { lblStyle } from './bilanSections'

// ─── Shared result parsing (backward-compatible with legacy free text) ───────
// Storage : JSON string { status: '+'|'-'|'', details: string }
// Legacy free text is parsed as { status: '', details: <text> }

export interface TestResult {
  status: '' | '+' | '-'
  details: string
}

export function parseTestResult(value: string | undefined): TestResult {
  if (!value) return { status: '', details: '' }
  if (value.startsWith('{')) {
    try {
      const obj = JSON.parse(value)
      if (obj && typeof obj === 'object') {
        const status = obj.status === '+' || obj.status === '-' ? obj.status : ''
        return { status, details: typeof obj.details === 'string' ? obj.details : '' }
      }
    } catch { /* fall through */ }
  }
  return { status: '', details: value }
}

export function stringifyTestResult(r: TestResult): string {
  if (!r.status && !r.details) return ''
  return JSON.stringify({ status: r.status, details: r.details })
}

// ─── Initial badge ───────────────────────────────────────────────────────────
// Discrete reminder of the result obtained at the initial bilan, displayed under
// the label of a test or cluster in BilanSortie.
function InitialBadge({ previousValue }: { previousValue?: string }) {
  if (!previousValue) return null
  const parsed = parseTestResult(previousValue)
  const hasStatus = parsed.status === '+' || parsed.status === '-'
  // Legacy 'positif' / 'negatif' (e.g. cheville) — fall through to free text
  const legacy = !hasStatus && (parsed.details === 'positif' || parsed.details === 'negatif')
  const isPos = hasStatus ? parsed.status === '+' : legacy && parsed.details === 'positif'
  const isNeg = hasStatus ? parsed.status === '-' : legacy && parsed.details === 'negatif'
  const labelStatus = isPos ? 'positif' : isNeg ? 'négatif' : null
  const color = isPos ? 'var(--danger)' : isNeg ? 'var(--success)' : 'var(--text-muted)'
  const trailing = legacy ? '' : (parsed.details ? ` — ${parsed.details}` : '')
  return (
    <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: -2, marginBottom: 6, lineHeight: 1.3 }}>
      <span style={{ fontWeight: 600 }}>Initial :</span>{' '}
      {labelStatus
        ? <span style={{ color, fontWeight: 700 }}>{labelStatus}</span>
        : (parsed.details ? <span style={{ color: 'var(--text-main)' }}>{parsed.details}</span> : <span>—</span>)}
      {trailing && <span>{trailing}</span>}
    </div>
  )
}

// ─── TestResultInput ─────────────────────────────────────────────────────────
// Row with label (+ optional info button), +/- buttons and free-text details.
export function TestResultInput({
  label, testKey, value, onChange, placeholder, previousValue,
}: {
  label: string
  testKey?: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  previousValue?: string
}) {
  const parsed = parseTestResult(value)
  const setStatus = (s: '+' | '-') => {
    const next = parsed.status === s ? '' : s
    onChange(stringifyTestResult({ status: next, details: parsed.details }))
  }
  const setDetails = (d: string) => {
    onChange(stringifyTestResult({ status: parsed.status, details: d }))
  }
  return (
    <div style={{ marginBottom: 10 }}>
      <label style={lblStyle}>
        {label}
        {testKey && <TestInfoButton testKey={testKey} />}
      </label>
      <InitialBadge previousValue={previousValue} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => setStatus('+')}
            style={{
              padding: '6px 14px', fontSize: '0.925rem', fontWeight: 700,
              border: `1.5px solid ${parsed.status === '+' ? 'var(--danger-border)' : 'var(--border-color)'}`,
              borderRadius: 10, cursor: 'pointer',
              background: parsed.status === '+' ? 'var(--danger-bg)' : 'var(--input-bg)',
              color: parsed.status === '+' ? 'var(--danger)' : 'var(--text-muted)',
              minWidth: 44,
              boxShadow: parsed.status === '+' ? '0 2px 6px rgba(153,27,27,0.15)' : '0 1px 3px rgba(0,0,0,0.06)',
              transition: 'all 0.15s',
            }}
          >+</button>
          <button
            type="button"
            onClick={() => setStatus('-')}
            style={{
              padding: '6px 14px', fontSize: '0.925rem', fontWeight: 700,
              border: `1.5px solid ${parsed.status === '-' ? 'var(--success-border)' : 'var(--border-color)'}`,
              borderRadius: 10, cursor: 'pointer',
              background: parsed.status === '-' ? 'var(--success-bg)' : 'var(--input-bg)',
              color: parsed.status === '-' ? 'var(--success)' : 'var(--text-muted)',
              minWidth: 44,
              boxShadow: parsed.status === '-' ? '0 2px 6px rgba(22,101,52,0.15)' : '0 1px 3px rgba(0,0,0,0.06)',
              transition: 'all 0.15s',
            }}
          >−</button>
        </div>
        <input
          type="text"
          value={parsed.details}
          onChange={e => setDetails(e.target.value)}
          placeholder={placeholder ?? 'Précisions (amplitude, reproduction, côté…)'}
          style={{
            flex: 1, minWidth: 140,
            padding: '0.5rem 0.7rem', fontSize: '0.975rem', color: 'var(--text-main)',
            background: 'var(--input-bg)', border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-xl)', boxSizing: 'border-box',
          }}
        />
      </div>
    </div>
  )
}

// ─── Cluster Laslett ─────────────────────────────────────────────────────────
// Stored as JSON: { subtests: { [key]: '+'|'-'|'' }, notes?: string }
// Cluster positive = ≥ 3 sub-tests positive. 5/5 = suspect inflammatory component.

const LASLETT_SUBTESTS: { key: string; label: string }[] = [
  { key: 'distraction',  label: 'Distraction (gapping)' },
  { key: 'compression',  label: 'Compression' },
  { key: 'thighThrust',  label: 'Thigh Thrust (P4 — poussée fémorale)' },
  { key: 'sacralThrust', label: 'Sacral Thrust (poussée sacrée)' },
  { key: 'gaenslen',     label: 'Gaenslen' },
]

export interface ClusterState {
  subtests: Record<string, '' | '+' | '-'>
  notes: string
}

function parseCluster(value: string | undefined): ClusterState {
  if (!value) return { subtests: {}, notes: '' }
  if (value.startsWith('{')) {
    try {
      const obj = JSON.parse(value)
      if (obj && typeof obj === 'object') {
        return {
          subtests: (obj.subtests ?? {}) as Record<string, '' | '+' | '-'>,
          notes: typeof obj.notes === 'string' ? obj.notes : '',
        }
      }
    } catch { /* fall through */ }
  }
  return { subtests: {}, notes: value }
}

function stringifyCluster(s: ClusterState): string {
  const hasAny = Object.values(s.subtests).some(v => v === '+' || v === '-') || s.notes
  if (!hasAny) return ''
  return JSON.stringify(s)
}

function ClusterInitialBadge({ previousValue }: { previousValue?: string }) {
  if (!previousValue) return null
  const prev = parseCluster(previousValue)
  const positives = LASLETT_SUBTESTS.filter(s => prev.subtests[s.key] === '+').length
  const negatives = LASLETT_SUBTESTS.filter(s => prev.subtests[s.key] === '-').length
  const evaluated = positives + negatives
  if (evaluated === 0 && !prev.notes) {
    return (
      <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: -2, marginBottom: 6, lineHeight: 1.3 }}>
        <span style={{ fontWeight: 600 }}>Initial :</span> —
      </div>
    )
  }
  const allEvaluated = evaluated === LASLETT_SUBTESTS.length
  const isPositive = positives >= 3
  const isInflammatory = positives === 5
  const tag = isInflammatory ? `POSITIF (5/5)` : isPositive ? `POSITIF (${positives}/5)` : allEvaluated ? `NÉGATIF (${positives}/5)` : `${positives}/5`
  const color = isInflammatory ? 'var(--danger)' : isPositive ? 'var(--warning)' : allEvaluated ? 'var(--success)' : 'var(--text-muted)'
  return (
    <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: -2, marginBottom: 6, lineHeight: 1.3 }}>
      <span style={{ fontWeight: 600 }}>Initial :</span>{' '}
      <span style={{ color, fontWeight: 700 }}>{tag}</span>
      {prev.notes && <span> — {prev.notes}</span>}
    </div>
  )
}

export function ClusterLaslettInput({ value, onChange, previousValue }: { value: string; onChange: (v: string) => void; previousValue?: string }) {
  const state = parseCluster(value)

  const setSub = (k: string, s: '+' | '-') => {
    const current = state.subtests[k] ?? ''
    const next = current === s ? '' : s
    onChange(stringifyCluster({ ...state, subtests: { ...state.subtests, [k]: next } }))
  }
  const setNotes = (n: string) => {
    onChange(stringifyCluster({ ...state, notes: n }))
  }

  const positives = LASLETT_SUBTESTS.filter(s => state.subtests[s.key] === '+').length
  const negatives = LASLETT_SUBTESTS.filter(s => state.subtests[s.key] === '-').length
  const evaluated = positives + negatives
  const allEvaluated = evaluated === LASLETT_SUBTESTS.length
  const isPositive = positives >= 3
  const isInflammatory = positives === 5

  const resultColor = isInflammatory ? 'var(--danger)' : isPositive ? 'var(--warning)' : allEvaluated ? 'var(--success)' : 'var(--text-muted)'
  const resultBg    = isInflammatory ? 'var(--danger-soft)' : isPositive ? 'var(--warning-bg)' : allEvaluated ? 'var(--success-bg)' : 'var(--secondary)'
  const resultBorder = isInflammatory ? 'var(--danger-border)' : isPositive ? 'var(--warning-border)' : allEvaluated ? 'var(--success-border)' : 'var(--border-color)'

  return (
    <div style={{ marginBottom: 12 }}>
      <label style={lblStyle}>
        Cluster de Laslett (SIJ)
        <TestInfoButton testKey="clusterLaslett" />
      </label>
      <ClusterInitialBadge previousValue={previousValue} />
      <div style={{ border: '1px solid var(--border-color)', borderRadius: 10, padding: '10px 12px', background: 'var(--surface)' }}>
        {LASLETT_SUBTESTS.map(st => {
          const v = state.subtests[st.key] ?? ''
          return (
            <div key={st.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 0', borderBottom: '1px solid var(--surface-muted)' }}>
              <span style={{ fontSize: '0.975rem', color: 'var(--text-main)', flex: 1 }}>{st.label}</span>
              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={() => setSub(st.key, '+')}
                  style={{
                    padding: '4px 12px', fontSize: '0.9rem', fontWeight: 700,
                    border: `1.5px solid ${v === '+' ? 'var(--danger-border)' : 'var(--border-color)'}`,
                    borderRadius: 8, cursor: 'pointer',
                    background: v === '+' ? 'var(--danger-bg)' : 'var(--input-bg)',
                    color: v === '+' ? 'var(--danger)' : 'var(--text-muted)',
                    minWidth: 36,
                    boxShadow: v === '+' ? '0 1px 4px rgba(153,27,27,0.12)' : '0 1px 2px rgba(0,0,0,0.05)',
                  }}
                >+</button>
                <button
                  type="button"
                  onClick={() => setSub(st.key, '-')}
                  style={{
                    padding: '4px 12px', fontSize: '0.9rem', fontWeight: 700,
                    border: `1.5px solid ${v === '-' ? 'var(--success-border)' : 'var(--border-color)'}`,
                    borderRadius: 8, cursor: 'pointer',
                    background: v === '-' ? 'var(--success-bg)' : 'var(--input-bg)',
                    color: v === '-' ? 'var(--success)' : 'var(--text-muted)',
                    minWidth: 36,
                    boxShadow: v === '-' ? '0 1px 4px rgba(22,101,52,0.12)' : '0 1px 2px rgba(0,0,0,0.05)',
                  }}
                >−</button>
              </div>
            </div>
          )
        })}

        <div style={{
          marginTop: 10, padding: '8px 12px', borderRadius: 8,
          background: resultBg, border: `1px solid ${resultBorder}`,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: '0.925rem', fontWeight: 700, color: resultColor }}>
              {positives}/5 sous-tests positifs
            </span>
            <span style={{ fontSize: '0.9rem', fontWeight: 700, color: resultColor, letterSpacing: '0.02em' }}>
              {isInflammatory ? 'POSITIF (5/5)' : isPositive ? 'POSITIF' : allEvaluated ? 'NÉGATIF' : 'INCOMPLET'}
            </span>
          </div>
          <div style={{ fontSize: '0.9rem', color: resultColor, marginTop: 3, lineHeight: 1.4 }}>
            {isInflammatory
              ? '⚠️ 5/5 positifs — suspecter une composante inflammatoire (spondylarthrite, sacro-iliite).'
              : isPositive
                ? 'Cluster positif (≥ 3/5) — orientation vers une origine sacro-iliaque.'
                : allEvaluated
                  ? 'Cluster non positif (< 3/5) — origine SIJ peu probable.'
                  : 'Seuil : ≥ 3/5 positifs = cluster positif · 5/5 = suspecter inflammatoire.'}
          </div>
        </div>

        <input
          type="text"
          value={state.notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="Notes (côté, reproduction précise…)"
          style={{
            marginTop: 8, width: '100%',
            padding: '0.45rem 0.7rem', fontSize: '0.925rem', color: 'var(--text-main)',
            background: 'var(--input-bg)', border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-xl)', boxSizing: 'border-box',
          }}
        />
      </div>
    </div>
  )
}
