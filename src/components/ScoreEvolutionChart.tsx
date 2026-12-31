import { memo, useMemo } from 'react'
import { parseFrDate } from '../utils/parseFrDate'

/* ──────────────────────────────────────────────────────────────────────────
 * ScoreEvolutionChart
 *
 * Plots questionnaire / functional scores over time for a patient.
 * Pure SVG sparklines, no external dependency.
 * ────────────────────────────────────────────────────────────────────────── */

export interface ScoreEvolutionChartProps {
  bilans: Array<{
    dateBilan: string
    bilanData?: Record<string, unknown>
    analyseIA?: unknown
  }>
  intermediaires: Array<{
    dateBilan: string
    data?: Record<string, unknown>
  }>
}

// ── Score key → display label ───────────────────────────────────────────

const SCORE_LABELS: Record<string, string> = {
  ndi: 'NDI',
  had: 'HAD',
  dn4: 'DN4',
  koos: 'KOOS',
  fakps: 'F-AKPS',
  ikdc: 'IKDC',
  aclRsi: 'ACL-RSI',
  sf36: 'SF-36',
  faam: 'FAAM',
  cumberland: 'Cumberland',
  oss: 'OSS',
  constantMurley: 'Constant-Murley',
  dash: 'DASH',
  rowe: 'Rowe',
  hoos: 'HOOS',
  oxfordHip: 'Oxford Hip',
  hagos: 'HAGOS',
  efmi: 'EFMI',
  startBack: 'Start Back',
  orebro: 'Orebro',
  fabq: 'FABQ',
  eifel: 'EIFEL',
  painDetect: 'Pain Detect',
  sensiC: 'CSI',
}

/**
 * Sens d'une amélioration : 1 si un score élevé est meilleur, -1 s'il est moins bon.
 * Absent (OSS, Oxford Hip, EFMI) quand la cotation varie selon la version : pas de couleur.
 */
const SCORE_DIRECTION: Record<string, 1 | -1> = {
  ndi: -1, had: -1, dn4: -1, dash: -1, fabq: -1, eifel: -1, painDetect: -1, sensiC: -1, startBack: -1, orebro: -1,
  koos: 1, fakps: 1, ikdc: 1, aclRsi: 1, sf36: 1, faam: 1, cumberland: 1, constantMurley: 1, rowe: 1, hoos: 1, hagos: 1,
}

// ── Helpers ─────────────────────────────────────────────────────────────

function isNum(v: unknown): v is number {
  return typeof v === 'number' && !isNaN(v)
}

/** Strip the "Act" suffix used in intermediaire keys (e.g. "ndiAct" -> "ndi") */
function stripActSuffix(key: string): string {
  if (key.endsWith('Act')) return key.slice(0, -3)
  return key
}

/** Strip "_score" suffix used in questionnaire results (e.g. "had_score" -> "had") */
function stripScoreSuffix(key: string): string {
  if (key.endsWith('_score')) return key.slice(0, -6)
  return key
}

interface DataPoint {
  ts: number
  date: string
  value: number
}

// ── Score extraction ────────────────────────────────────────────────────

function extractScores(
  bilans: ScoreEvolutionChartProps['bilans'],
  intermediaires: ScoreEvolutionChartProps['intermediaires'],
): Map<string, DataPoint[]> {
  const map = new Map<string, DataPoint[]>()

  function push(key: string, date: string, value: number) {
    const ts = parseFrDate(date)
    if (ts === 0) return
    const normalised = SCORE_LABELS[key] ? key : undefined
    if (!normalised) return
    if (!map.has(normalised)) map.set(normalised, [])
    map.get(normalised)!.push({ ts, date, value })
  }

  // From bilans — bilanData.scores
  for (const b of bilans) {
    const bd = b.bilanData
    if (!bd) continue

    const scores = bd.scores as Record<string, unknown> | undefined
    if (scores && typeof scores === 'object') {
      for (const [k, v] of Object.entries(scores)) {
        if (isNum(v)) push(k, b.dateBilan, v)
      }
    }

    // bilanData.questionnaires.results  (keys like "had_score")
    const q = bd.questionnaires as Record<string, unknown> | undefined
    if (q && typeof q === 'object') {
      const results = q.results as Record<string, unknown> | undefined
      if (results && typeof results === 'object') {
        for (const [k, v] of Object.entries(results)) {
          if (isNum(v)) push(stripScoreSuffix(k), b.dateBilan, v)
        }
      }
    }
  }

  // From intermediaires — data.moduleSpecifique.scores  (keys with "Act" suffix)
  for (const inter of intermediaires) {
    const d = inter.data as Record<string, unknown> | undefined
    if (!d) continue
    const ms = d.moduleSpecifique as Record<string, unknown> | undefined
    if (!ms) continue
    const scores = ms.scores as Record<string, unknown> | undefined
    if (!scores || typeof scores !== 'object') continue
    for (const [k, v] of Object.entries(scores)) {
      if (isNum(v)) push(stripActSuffix(k), inter.dateBilan, v)
    }
  }

  // Sort each series by time and deduplicate same-date entries (keep last)
  Array.from(map.entries()).forEach(([key, pts]) => {
    pts.sort((a, b) => a.ts - b.ts)
    const deduped: DataPoint[] = []
    for (const p of pts) {
      if (deduped.length > 0 && deduped[deduped.length - 1].ts === p.ts) {
        deduped[deduped.length - 1] = p
      } else {
        deduped.push(p)
      }
    }
    map.set(key, deduped)
  })

  return map
}

// ── Sparkline sub-component ─────────────────────────────────────────────

const SPARK_W = 120
const SPARK_H = 40
const PAD = 6

function Sparkline({ points }: { points: DataPoint[] }) {
  const values = points.map(p => p.value)
  const min = Math.min(...values)
  const range = Math.max(...values) - min || 1
  const start = points[0].ts
  const span = points[points.length - 1].ts - start || 1
  const coords = points.map(p => ({
    x: PAD + ((p.ts - start) / span) * (SPARK_W - 2 * PAD),
    y: SPARK_H - PAD - ((p.value - min) / range) * (SPARK_H - 2 * PAD),
  }))
  const end = coords[coords.length - 1]
  return (
    <svg width={SPARK_W} height={SPARK_H} aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d={coords.map((c, i) => `${i ? 'L' : 'M'}${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join('')} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={end.x} cy={end.y} r={4} fill="var(--primary)" stroke="var(--surface)" strokeWidth="2" />
    </svg>
  )
}

// ── Main component ──────────────────────────────────────────────────────

export const ScoreEvolutionChart = memo(function ScoreEvolutionChart({
  bilans,
  intermediaires,
}: ScoreEvolutionChartProps) {
  const series = useMemo(
    () => extractScores(bilans, intermediaires),
    [bilans, intermediaires],
  )

  // Keep only series with 2+ data points
  const displayable = useMemo(() => {
    const entries: Array<{ key: string; label: string; points: DataPoint[] }> = []
    Array.from(series.entries()).forEach(([key, pts]) => {
      if (pts.length >= 2) {
        entries.push({ key, label: SCORE_LABELS[key] ?? key, points: pts })
      }
    })
    // Sort alphabetically by label for stable ordering
    entries.sort((a, b) => a.label.localeCompare(b.label))
    return entries
  }, [series])

  if (displayable.length === 0) return null

  return (
    <div className="chart">
      <h4>Scores fonctionnels</h4>
      {displayable.map(({ key, label, points }) => {
        const first = points[0].value
        const last = points[points.length - 1].value
        const direction = SCORE_DIRECTION[key]
        const color = !direction || first === last ? 'var(--text-main)' : (last - first) * direction > 0 ? 'var(--success)' : 'var(--danger)'
        return (
          <div key={key} className="score-row">
            <span>{label}</span>
            <Sparkline points={points} />
            <b style={{ color }}>{first} → {last}</b>
          </div>
        )
      })}
    </div>
  )
})
