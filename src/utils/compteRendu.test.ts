import { describe, expect, it } from 'vitest'
import { removeForbiddenSentences } from './compteRendu'

describe('removeForbiddenSentences', () => {
  it('retire la conclusion de l\'IA et garde le reste', () => {
    expect(removeForbiddenSentences({ a: 'Douleur au genou. Suspicion de lésion méniscale. EVN 4/10.' }, ''))
      .toEqual({ a: 'Douleur au genou. EVN 4/10.' })
  })

  it('conserve une conclusion écrite par le praticien', () => {
    const v = { a: 'Suspicion de lésion méniscale.' }
    expect(removeForbiddenSentences(v, 'Je note une suspicion de lésion.')).toEqual(v)
  })

  it('ne modifie pas un texte sain, nombres décimaux compris', () => {
    const v = { a: 'Flexion 12.5 cm ; extension libre.\nMarche 1.2 km.', n: 3, l: ['x'], z: null }
    expect(removeForbiddenSentences(v, '')).toEqual(v)
  })

  it('retire un élément de liste qui perd son libellé, pas celui qui perd son détail', () => {
    const l = [{ libelle: 'Il s’agirait d’une entorse', detail: null }, { libelle: 'Entorse 2019', detail: 'Je recommande une IRM' }]
    expect(removeForbiddenSentences(l, '')).toEqual([{ libelle: 'Entorse 2019', detail: null }])
  })
})
