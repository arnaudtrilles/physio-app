import { describe, expect, it } from 'vitest'
import type { BilanRecord, NoteSeanceRecord, Raisonnement } from '../types'
import { finishDocument } from '../lib/pdfReportPrompts'
import { factGroups, raisonnementText } from './raisonnement'

const R: Raisonnement = {
  hypotheses: [
    { id: 'a', texte: 'Lombalgie\nmécanique', statut: 'retenue', poseeLe: '12/01/2026', decideLe: '19/01/2026', faits: [
      { texte: 'Flexion : douleur #1 **vive**', source: 'Mobilité', sens: 'pour' }, { texte: 'Fièvre : non', source: 'Drapeaux', sens: 'contre' }] },
    { id: 'b', texte: ' ', statut: 'ouverte', poseeLe: '12/01/2026', faits: [] },
  ],
  conclusion: 'À revoir dans deux semaines',
}

describe('raisonnement clinique', () => {
  it('liste tous les faits saisis, bilan puis séances, sans la transcription', () => {
    const bilan = { dateBilan: '12/01/2026', notes: 'Porte sa fille', bilanData: {
      douleur: { evnPire: '8' }, narrativeReport: { sections: [{ titre: 'Motif', contenu: 'Dos bloqué' }], transcription: 'euh bonjour' } } } as unknown as BilanRecord
    const note = { numSeance: '2', dateSeance: '19/01/2026', data: { eva: '4', noteSubjective: 'Dort mieux' } } as unknown as NoteSeanceRecord
    const all = factGroups(bilan, [], [note]).flatMap(g => g.facts).join('\n')
    for (const s of ['8', 'Dos bloqué', 'Porte sa fille', 'Ressenti : Dort mieux', 'Douleur (EVN) : 4']) expect(all).toContain(s)
    expect(all).not.toContain('euh bonjour')
  })

  it('est recopié dans le PDF avant le projet thérapeutique, avec les mots du praticien', () => {
    const out = finishDocument('### Synthèse\nA\n\n### Projet thérapeutique\nB', [], R)
    expect(out).toContain('### 2. Raisonnement clinique\n**Lombalgie mécanique (hypothèse retenue le 19/01/2026)**\n- Éléments en faveur : Flexion : douleur 1 vive')
    expect(out).toContain('### 3. Projet thérapeutique')
    expect(out).toContain('**Conclusion** : À revoir dans deux semaines')
    expect(out).not.toContain('hypothèse en cours')
  })

  it('reste hors du PDF quand le praticien le décide, ou quand il est vide', () => {
    expect(raisonnementText({ ...R, horsPdf: true })).toBe('')
    expect(finishDocument('### Synthèse\nA', [], { hypotheses: [] })).toBe('### 1. Synthèse\nA')
  })
})
