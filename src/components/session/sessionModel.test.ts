import { describe, expect, it } from 'vitest'
import type { NoteSeanceRecord } from '../../types'
import { EMPTY_SESSION, formatMeasures, lastResult, mergeDictation, previousSessions, suggestTechniques, suggestTests } from './sessionModel'
import { parseSessionReply } from '../../utils/sessionDictation'

const note = (id: number, dateSeance: string, data: Partial<NoteSeanceRecord['data']>, patientKey = 'A'): NoteSeanceRecord => ({
  id, patientKey, nom: 'A', prenom: '', dateNaissance: '', dateSeance, numSeance: String(id), bilanType: 'genou', data: { ...EMPTY_SESSION, ...data },
})
const zoneOf = (n: NoteSeanceRecord) => n.bilanType!

describe('propositions', () => {
  it("met en tête ce que le praticien utilise le plus, y compris ses propres techniques", () => {
    const history = [note(1, '01/01/2026', { interventions: ['Dry needling', 'Massage'] }), note(2, '02/01/2026', { interventions: ['Dry needling'] })]
    const list = suggestTechniques(history)
    expect(suggestTechniques([], ['Mulligan'])[0]).toBe('Mulligan')
    expect(list.slice(0, 2)).toEqual(['Dry needling', 'Massage'])
    expect(list.filter(t => t === 'Massage')).toHaveLength(1)
  })
  it('propose les tests de la zone, les siens d’abord', () => {
    const list = suggestTests([note(1, '01/01/2026', { mesures: [{ nom: 'Mon test', resultat: '3' }] })], 'genou')
    expect(list[0]).toBe('Mon test')
    expect(list).toContain('Lachman')
    expect(suggestTests([], 'cervical')).not.toContain('Lachman')
  })
})

describe('séances précédentes', () => {
  const history = [
    note(1, '01/02/2026', { mesures: [{ nom: 'Flexion', resultat: '100°' }] }),
    note(2, '10/02/2026', { mesures: [{ nom: 'Flexion', resultat: '' }] }),
    note(3, '15/02/2026', { mesures: [{ nom: 'flexion', resultat: '130°' }] }),
    note(4, '20/02/2026', {}, 'B'),
  ]
  it('ignore les autres patients et trie de la plus récente à la plus ancienne', () => {
    expect(previousSessions(history, 'A', 'genou', zoneOf).map(n => n.id)).toEqual([3, 2, 1])
  })
  it('en modification, ne montre que ce qui précède la séance', () => {
    const before = previousSessions(history, 'A', 'genou', zoneOf, history[1])
    expect(before.map(n => n.id)).toEqual([1])
    expect(lastResult(before, 'Flexion')).toEqual({ resultat: '100°', date: '01/02/2026' })
  })
})

describe('dictée', () => {
  it("complète sans écraser la saisie manuelle", () => {
    const typed = { ...EMPTY_SESSION, eva: '3', interventions: ['Massage'], noteSubjective: 'Fatigué', mesures: [{ nom: 'Flexion', resultat: '110°' }, { nom: 'Lachman', resultat: '' }] }
    const out = mergeDictation(typed, {
      eva: '7', interventions: ['massage', 'Renforcement'], noteSubjective: 'Mieux', notePlan: 'Vélo',
      mesures: [{ nom: 'flexion', resultat: '90°' }, { nom: 'Lachman', resultat: 'Négatif' }],
    }, 'texte dit')
    expect(out).toMatchObject({ eva: '3', interventions: ['Massage', 'Renforcement'], noteSubjective: 'Fatigué\nMieux', notePlan: 'Vélo', transcription: 'texte dit' })
    expect(formatMeasures(out.mesures)).toBe('Flexion : 110°, Lachman : Négatif')
  })
  it('rejette les valeurs hors liste ou mal formées', () => {
    const out = parseSessionReply('```json\n{"eva":"12","evolution":"Super","interventions":["Massage",null],"mesures":[{"nom":"Flexion"},{"nom":"TUG","resultat":9}],"noteSubjective":"[PATIENT] va mieux"}\n```')
    expect(out.eva).toBe('')
    expect(out.evolution).toBe('')
    expect(out.interventions).toEqual(['Massage'])
    expect(out.mesures).toEqual([{ nom: 'TUG', resultat: '9' }])
    expect(out.noteSubjective).toBe('Le patient va mieux')
    expect(parseSessionReply('{"eva":"4/10"}').eva).toBe('4')
    expect(parseSessionReply('{"eva":0}').eva).toBe('0')
    expect(() => parseSessionReply('[]')).toThrow()
  })
})
