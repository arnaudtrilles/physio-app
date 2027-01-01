import { describe, expect, it } from 'vitest'
import { demoPatients } from '../demo'
import { evolutionMarkdown } from '../lib/evolutionReport'
import { buildPDFReportPrompt } from '../lib/pdfReportPrompts'
import type { EvolutionIA } from '../types'
import { buildPatientPrefill } from './letterPrompts'
import { raisonnementText } from './raisonnement'

const demo = demoPatients(new Date(2027, 4, 19), () => '')
const of = (nom: string) => {
  const bilan = demo.db.find(b => b.nom === nom)!
  const k = `${bilan.nom} ${bilan.prenom}`
  return { bilan, k, suivis: demo.dbIntermediaires.filter(r => r.patientKey === k), notes: demo.dbNotes.filter(r => r.patientKey === k) }
}

describe('courrier prérempli', () => {
  const { bilan, k, suivis, notes } = of('NGUYEN')
  it('ne compte que les séances, pas les bilans', () => {
    expect(buildPatientPrefill(k, [bilan], suivis, notes).nbSeances).toBe(String(notes.length))
    expect(buildPatientPrefill(k, [bilan], [], []).nbSeances).toBe('')
  })
  it('n’annonce pas un bilan de sortie comme un bilan intermédiaire', () => {
    const inter = suivis.filter(r => r.type !== 'sortie')
    expect(buildPatientPrefill(k, [bilan], inter, notes).dateBilanInterm).toBe(inter[0].dateBilan)
    expect(buildPatientPrefill(k, [bilan], suivis, notes).dateBilanInterm).toBe('')
  })
})

it('rapport d’évolution : douleur à chaque date, sans redire le tableau', () => {
  const evolution = { progression: [{ bilanNum: 1, etape: 'Séance n°1', date: '05/10/2026', evn: null, commentaire: 'Marche' }], pointsForts: ['KOOS 42 à 86'], pointsVigilance: ['Sauts'] } as unknown as EvolutionIA
  const facts = { feminin: false, age: 24, profession: 'Étudiant', motif: 'Genou Gauche', bilans: 1, seances: 1, dates: ['05/10/2026'], pain: [{ date: '05/10/2026', value: 5 }] }
  const text = evolutionMarkdown(evolution, { ...facts, compared: true })
  expect(text).toContain('| 05/10/2026 | Séance n°1 | 5/10 | Marche |')
  expect(text).not.toContain('KOOS 42 à 86')
  expect(text).toContain('Sauts')
  expect(evolutionMarkdown(evolution, facts)).toContain('KOOS 42 à 86')
})

it('bilan gériatrique : scores avec leur maximum, sans hospitalisation', () => {
  const { bilan } = of('MASSON')
  const prompt = buildPDFReportPrompt({ patient: bilan, zone: bilan.zone!, bilanData: bilan.bilanData! })
  for (const s of ['Katz ADL : 5/6', 'Lawton IADL : 4/8', 'MNA-SF : 9/14', 'Critères de Fried : 3/5', ': 42/64']) expect(prompt).toContain(s)
  expect(prompt).not.toMatch(/\d\/(\d+)\/\1(?!\d)|Zone : Gériatrie/)
})

it('raisonnement : date de décision en clair', () => {
  expect(raisonnementText({ conclusion: '', hypotheses: [{ id: 'a', texte: 'Conflit', statut: 'retenue', poseeLe: '2026-10-05', decideLe: '2026-10-12', faits: [] }] })).toContain('retenue le 12/10/2026')
})
