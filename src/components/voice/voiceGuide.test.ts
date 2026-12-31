import { describe, expect, it } from 'vitest'
import { heardItems, voiceGuide } from './voiceGuide'

describe('pense-bête vocal', () => {
  it('adapte les rappels à la zone et au moment', () => {
    const tests = (z: 'genou' | 'lombaire') => voiceGuide('bilan', z).find(i => i.id === 'tests')?.hint
    expect(tests('genou')).toContain('Lachman')
    expect(tests('lombaire')).toContain('Lasègue')
    expect(voiceGuide('seance', 'genou').length).toBeLessThan(voiceGuide('bilan', 'genou').length)
  })
  it('repère les points dits, accents et apostrophes compris', () => {
    const items = voiceGuide('bilan', 'lombaire')
    const heard = heardItems(items, "Douleur à 6 sur 10. Pas de fièvre. Lasègue négatif. Antécédents d'opération du genou.")
    expect([...heard].sort()).toEqual(['antecedents', 'douleur', 'flags', 'tests'])
  })
  it('ne coche rien sans texte ni sur un fragment de mot', () => {
    const items = voiceGuide('bilan', 'genou')
    expect(heardItems(items, '').size).toBe(0)
    expect(heardItems(items, 'Il a repris confiance, renforcement').has('force')).toBe(false)
  })
})
