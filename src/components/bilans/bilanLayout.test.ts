import { describe, expect, it } from 'vitest'
import { isShown, type BilanSection } from './bilanLayout'

const s = (over: Partial<BilanSection>): BilanSection => ({ id: 'x', title: '', color: '', priority: 'noyau', ...over })

describe('rubriques du bilan', () => {
  it('affiche le noyau par défaut, le reste sur demande', () => {
    expect(isShown(s({}), { shown: {}, detailed: {} })).toBe(true)
    expect(isShown(s({ priority: 'approfondissement' }), { shown: {}, detailed: {} })).toBe(false)
    expect(isShown(s({ priority: 'approfondissement' }), { shown: { x: true }, detailed: {} })).toBe(true)
    expect(isShown(s({}), { shown: { x: false }, detailed: {} })).toBe(false)
  })
  it('ne masque jamais le dépistage de sécurité', () => {
    expect(isShown(s({ locked: true }), { shown: { x: false }, detailed: {} })).toBe(true)
  })
})
