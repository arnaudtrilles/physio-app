import { useId } from 'react'

const RING = 'M-7.5 -23.0 Q0.0 -36.0 7.5 -23.0 L23.7 5.0 Q31.2 18.0 16.2 18.0 L-16.2 18.0 Q-31.2 18.0 -23.7 5.0 Z'

/** Les deux anneaux du logo, entrelacés, qui tournent chacun sur eux-mêmes. */
export function KnodeRings({ size = 46 }: { size?: number }) {
  const clip = useId()
  const dark = <g transform="translate(43 43)"><g className="knode-ring"><path d={RING} transform="rotate(-8)" stroke="var(--ring-dark)" /></g></g>
  return (
    <svg className="knode-rings" width={size} height={size} viewBox="0 0 104 104" fill="none" strokeWidth="11" strokeLinejoin="round" aria-hidden="true">
      {/* Coupe le long de la ligne des centres : chaque moitié contient un croisement. */}
      <defs><clipPath id={clip}><path d="M-20 -20 L124 124 L-20 124 Z" /></clipPath></defs>
      {dark}
      <g transform="translate(60 60)"><g className="knode-ring reverse"><path d={RING} transform="rotate(172)" stroke="var(--ring-light)" /></g></g>
      {/* L'anneau foncé repasse devant à l'un des deux croisements : c'est ce qui les entrelace. */}
      <g clipPath={`url(#${clip})`}>{dark}</g>
    </svg>
  )
}
