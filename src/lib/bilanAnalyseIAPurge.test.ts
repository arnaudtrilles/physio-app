import { describe, it, expect } from 'vitest'
import type { BilanRecord } from '../types'
import { hasDeadAnalyseIA, stripDeadAnalyseIA } from './bilanAnalyseIAPurge'

// Bilan minimal valide (champs requis du type).
function makeBilan(id: number, extra: Record<string, unknown> = {}): BilanRecord {
  return {
    id,
    nom: 'Doe',
    prenom: 'Jane',
    dateBilan: '2026-01-01',
    dateNaissance: '1990-01-01',
    zoneCount: 0,
    ...extra,
  } as BilanRecord
}

// Fabrique un bilan hérité qui porte le champ mort `analyseIA`.
function makeBilanWithDeadField(id: number): BilanRecord {
  return makeBilan(id, { analyseIA: { legacy: true, texte: 'inférence clinique héritée' } })
}

describe('hasDeadAnalyseIA', () => {
  it('renvoie false sur un tableau vide', () => {
    expect(hasDeadAnalyseIA([])).toBe(false)
  })

  it('renvoie false quand aucun bilan ne porte le champ mort', () => {
    expect(hasDeadAnalyseIA([makeBilan(1), makeBilan(2)])).toBe(false)
  })

  it('renvoie true dès qu’un bilan porte analyseIA', () => {
    expect(hasDeadAnalyseIA([makeBilan(1), makeBilanWithDeadField(2)])).toBe(true)
  })

  it('détecte analyseIA même à undefined (propriété présente)', () => {
    const b = makeBilan(1, { analyseIA: undefined })
    expect(hasDeadAnalyseIA([b])).toBe(true)
  })
})

describe('stripDeadAnalyseIA', () => {
  it('retire analyseIA du bilan concerné', () => {
    const out = stripDeadAnalyseIA([makeBilanWithDeadField(1)])
    expect(Object.prototype.hasOwnProperty.call(out[0], 'analyseIA')).toBe(false)
  })

  it('renvoie la MÊME référence de tableau quand rien à purger', () => {
    const input = [makeBilan(1), makeBilan(2)]
    expect(stripDeadAnalyseIA(input)).toBe(input)
  })

  it('conserve par référence les bilans propres, ne copie que les sales', () => {
    const clean = makeBilan(1)
    const dirty = makeBilanWithDeadField(2)
    const out = stripDeadAnalyseIA([clean, dirty])
    expect(out).not.toBe(undefined)
    expect(out[0]).toBe(clean) // propre : même référence
    expect(out[1]).not.toBe(dirty) // sale : nouvelle copie
  })

  it('ne mute pas le tableau ni les objets d’entrée (immuabilité)', () => {
    const dirty = makeBilanWithDeadField(2)
    const input = [dirty]
    stripDeadAnalyseIA(input)
    expect(input[0]).toBe(dirty)
    expect(Object.prototype.hasOwnProperty.call(dirty, 'analyseIA')).toBe(true)
  })

  it('préserve tous les autres champs du bilan purgé', () => {
    const dirty = makeBilan(3, {
      analyseIA: { legacy: true },
      pathologie: 'lombalgie',
      notes: 'note importante',
      compteRendu: { sections: [] },
    })
    const [out] = stripDeadAnalyseIA([dirty])
    expect(out.id).toBe(3)
    expect(out.pathologie).toBe('lombalgie')
    expect(out.notes).toBe('note importante')
    expect(out.compteRendu).toEqual({ sections: [] })
    expect(Object.prototype.hasOwnProperty.call(out, 'analyseIA')).toBe(false)
  })

  it('est idempotent : un 2e passage renvoie la même référence', () => {
    const first = stripDeadAnalyseIA([makeBilanWithDeadField(1), makeBilan(2)])
    const second = stripDeadAnalyseIA(first)
    expect(second).toBe(first) // plus rien à purger → même référence
  })
})
