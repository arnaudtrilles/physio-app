import { useEffect, useMemo, useRef, useState } from 'react'
import { parseFrDate } from '../utils/parseFrDate'

/** Évolution de la douleur (EVN, 0 à 10) sur une prise en charge. SVG sans dépendance. */
export interface EvolutionPoint {
  date: string          // "jj/mm/aaaa"
  value: number         // 0-10
  kind: 'bilan' | 'intermediaire' | 'note'
  label: string         // ex. "Bilan n°1 · 12/03/2026"
}

const KINDS = {
  bilan: { color: 'var(--primary)', label: 'Bilan' },
  intermediaire: { color: 'var(--interm)', label: 'Intermédiaire ou sortie' },
  note: { color: 'var(--seance)', label: 'Séance' },
} as const

const HEIGHT = 172
const M = { top: 22, right: 18, bottom: 26, left: 24 }

export function EvolutionChart({ points }: { points: EvolutionPoint[] }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)

  const sorted = useMemo(() => points
    .map(p => ({ ...p, ts: parseFrDate(p.date) }))
    .filter(p => p.ts > 0 && !isNaN(p.value))
    .sort((a, b) => a.ts - b.ts), [points])
  const drawable = sorted.length >= 2

  // Le tracé suit la largeur réelle : les textes gardent leur taille sur tous les écrans.
  useEffect(() => {
    if (!box.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [drawable])

  if (!drawable) return null

  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  const x = (ts: number) => M.left + ((ts - first.ts) / Math.max(last.ts - first.ts, 1)) * (width - M.left - M.right)
  const y = (v: number) => M.top + (1 - v / 10) * (HEIGHT - M.top - M.bottom)
  const line = sorted.map((p, i) => `${i ? 'L' : 'M'}${x(p.ts).toFixed(1)} ${y(p.value).toFixed(1)}`).join('')
  const delta = last.value - first.value
  const trend = delta === 0 ? 'Stable depuis le début' : `${Math.abs(delta)} point${Math.abs(delta) > 1 ? 's' : ''} de ${delta < 0 ? 'moins' : 'plus'} depuis le début`
  const kinds = (Object.keys(KINDS) as (keyof typeof KINDS)[]).filter(k => sorted.some(p => p.kind === k))
  const shown = picked !== null ? sorted[picked] : null

  return (
    <figure className="chart" ref={box}>
      <figcaption>
        <h4>Douleur (EVN)</h4>
        <span>{shown ? `${shown.label} : ${shown.value}/10` : trend}</span>
      </figcaption>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={`Douleur passée de ${first.value} à ${last.value} sur 10`} style={{ display: 'block' }}>
          {[0, 5, 10].map(v => (
            <g key={v}>
              <line x1={M.left} x2={width - M.right} y1={y(v)} y2={y(v)} stroke="var(--border-soft)" />
              <text x={0} y={y(v) + 4} fontSize="12" fill="var(--text-faint)">{v}</text>
            </g>
          ))}
          <path d={`${line}L${x(last.ts)} ${y(0)}L${x(first.ts)} ${y(0)}Z`} fill="color-mix(in srgb, var(--primary) 8%, transparent)" />
          <path d={line} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          {sorted.map((p, i) => (
            <g key={i} onClick={() => setPicked(k => (k === i ? null : i))} onMouseEnter={() => setPicked(i)} onMouseLeave={() => setPicked(null)} style={{ cursor: 'pointer' }}>
              <circle cx={x(p.ts)} cy={y(p.value)} r={16} fill="transparent" />
              <circle cx={x(p.ts)} cy={y(p.value)} r={picked === i ? 7 : 5} fill={KINDS[p.kind].color} stroke="var(--surface)" strokeWidth="2" />
              {(i === 0 || i === sorted.length - 1) && (
                <text x={x(p.ts)} y={y(p.value) - 11} fontSize="13" fontWeight="700" fill="var(--text-main)" textAnchor={i ? 'end' : 'start'}>{p.value}</text>
              )}
            </g>
          ))}
          <text x={M.left} y={HEIGHT - 6} fontSize="12" fill="var(--text-muted)">{first.date}</text>
          <text x={width - M.right} y={HEIGHT - 6} fontSize="12" fill="var(--text-muted)" textAnchor="end">{last.date}</text>
        </svg>
      )}
      {kinds.length > 1 && (
        <div className="chart-legend">
          {kinds.map(k => <span key={k}><i style={{ background: KINDS[k].color }} />{KINDS[k].label}</span>)}
        </div>
      )}
    </figure>
  )
}
