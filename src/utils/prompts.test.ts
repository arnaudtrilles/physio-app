import { describe, expect, it } from 'vitest'
import type { BilanRecord, LetterFormData, NoteSeanceRecord } from '../types'
import { buildPDFReportPrompt, buildSortiePDFPrompt, numberSections, pdfBilanSystemPrompt } from '../lib/pdfReportPrompts'
import { lectureSystemPrompt } from './lecture'
import {
  anonymizePatientData, buildEvolutionPrompt, evolutionSystemPrompt, exercicesDicteesSystemPrompt,
  ficheExerciceSystemPrompt,
} from './clinicalPrompt'
import { buildZonePrompt } from './letterZonePrompts'
import { buildLetterPrompt, tidyLetter } from './letterPrompts'
import { buildPatientDossier, splitDictation } from './patientDossier'
import { isNoData, NO_DATA } from './promptRules'
import { buildSynthesePrompt } from './sortieSynthesePrompt'

const patient = { nom: 'Martin', prenom: 'Paul', dateNaissance: '1980-01-01', sexe: 'masculin' }
const bilanData = {
  douleur: { evnPire: '7', douleurNocturne: 'non' },
  examClinique: { mobilite: { flexion: { ag: '170', ad: '120', pg: '', pd: '' } } },
  neurologique: { reflexes: 'normaux' },
  narrativeReport: { transcription: 'Martin a mal à l’épaule', sections: [{ id: 'anamnese', titre: 'Anamnèse', contenu: 'Chute en ski' }] },
}
const bilan = { id: 1, ...patient, dateBilan: '01/02/2026', zone: 'Épaule', bilanType: 'epaule', bilanData } as unknown as BilanRecord
const note = {
  id: 5, numSeance: 3, dateSeance: '10/02/2026', patientKey: 'MARTIN Paul', bilanType: 'epaule',
  data: { eva: '4', interventions: ['Mobilisation'], noteSubjective: 'Dort mieux' },
} as unknown as NoteSeanceRecord
const dossier = buildPatientDossier({ bilans: [bilan], intermediaires: [], notes: [note] })

describe('consignes communes', () => {
  const systems = (profession: string) => [
    pdfBilanSystemPrompt('initial', profession), pdfBilanSystemPrompt('intermediaire', profession), pdfBilanSystemPrompt('sortie', profession),
    evolutionSystemPrompt(profession), ficheExerciceSystemPrompt(profession), exercicesDicteesSystemPrompt(profession),
    ...(['bilan', 'suivi', 'sortie', 'seance'] as const).map(k => lectureSystemPrompt(k, profession)),
    buildSynthesePrompt('resumePEC', { dossier, current: '', sexe: 'masculin', profession }).system,
    buildLetterPrompt('fin_pec', { civilitePatient: 'Mme' } as unknown as LetterFormData, profession).system,
    buildZonePrompt('resultats', 'fin_pec', {} as LetterFormData, dossier, '', profession).system,
  ]
  it('ne mélangent jamais kinésithérapeute et physiothérapeute', () => {
    for (const s of systems('Kinésithérapeute')) expect(s).not.toMatch(/physioth/i)
    for (const s of systems('Physiothérapeute')) expect(s).not.toMatch(/kinésith/i)
  })
  it('ne laissent passer aucune valeur non remplie', () => {
    for (const s of systems('Kinésithérapeute')) expect(s).not.toMatch(/undefined|\[object Object\]|NaN/)
  })
  it('reconnaît une réponse sans donnée', () => {
    expect(isNoData(NO_DATA)).toBe(true)
    expect(isNoData('')).toBe(true)
    expect(isNoData('Bonne observance.')).toBe(false)
  })
})

describe('anonymisation', () => {
  it('masque le prénom sans abîmer les mots qui le contiennent', () => {
    const { scrub } = anonymizePatientData(patient)
    expect(scrub('Paul a mal à l’épaule')).toBe('[PATIENT] a mal à l’épaule')
  })
})

describe('dossier', () => {
  it('transmet examen, signes négatifs et séances', () => {
    for (const fact of ['120', 'normaux', 'Douleur nocturne : Non', 'Dort mieux', 'Mobilisation']) expect(dossier).toContain(fact)
  })
  it('sépare la dictée brute', () => {
    expect(splitDictation(bilanData).dictation).toBe('Martin a mal à l’épaule')
    expect(splitDictation(undefined)).toEqual({ data: {}, dictation: '' })
  })
})

describe('bilan PDF', () => {
  it('donne le diagnostic du praticien et la dictée une seule fois, sans le nom', () => {
    const p = buildPDFReportPrompt({ patient, zone: 'Épaule', bilanData, diagnostic: 'Conflit sous-acromial' })
    expect(p).toContain('Conflit sous-acromial')
    expect(p).toContain('Chute en ski')
    expect(p.match(/a mal à l’épaule/g)).toHaveLength(1)
    expect(p).not.toContain('Martin')
  })
  it('une dictée jamais mise en forme n’est envoyée qu’une fois', () => {
    const p = buildPDFReportPrompt({ patient, zone: 'Épaule', bilanData: { narrativeReport: { transcription: 'Douleur au genou' } } })
    expect(p.match(/Douleur au genou/g)).toHaveLength(1)
  })
  it('bilan de sortie : compare sans inventer ce qui manque', () => {
    const p = buildSortiePDFPrompt({ patient, zone: 'Épaule', bilanData: { evnFinal: '1', scores: [{ name: 'X', initial: '40', final: '' }] }, initialBilanRef: { evn: 7 } })
    expect(p).toContain('Douleur (EVN) : 7/10 au départ, 1/10 maintenant, amélioration')
    expect(p).not.toContain('40')
    expect(p).not.toContain('Suivi ultérieur')
  })
  it('numérote les rubriques présentes', () => {
    expect(numberSections('### Anamnèse\ntexte\n### 4. Douleur\n### Synthèse')).toBe('### 1. Anamnèse\ntexte\n### 2. Douleur\n### 3. Synthèse')
    expect(numberSections('```markdown\n### A\n```')).toBe('### 1. A')
  })
})

describe('autres documents', () => {
  it('le rapport d’évolution connaît le sexe du patient', () => {
    const p = buildEvolutionPrompt({ patient: { ...patient, sexe: 'feminin' }, bilans: [], intermediaires: [] } as unknown as Parameters<typeof buildEvolutionPrompt>[0])
    expect(p).toContain('SEXE_PATIENT : feminin')
  })
  it('la synthèse de sortie conserve ce qui est déjà écrit', () => {
    expect(buildSynthesePrompt('facteursLimitants', { dossier, current: 'Travail de nuit', sexe: null }).user).toContain('Travail de nuit')
  })
  it('« Confectionner » reçoit les mesures calculées, sauf pour le bilan initial', () => {
    const form = { civilitePatient: 'Mme' } as LetterFormData
    const zone = (field: 'resultats' | 'resumeBilanInitial') => buildZonePrompt(field, 'fin_pec', form, dossier, 'Reprise du ski', 'Kinésithérapeute', 'Flexion : 120° au départ, 160° maintenant')
    expect(zone('resultats').user).toContain('<mesures_comparees>\nFlexion : 120°')
    expect(zone('resultats').user).toContain('Reprise du ski')
    expect(zone('resumeBilanInitial').user).not.toContain('<mesures_comparees>')
    expect(buildSynthesePrompt('resultatsObtenus', { dossier, current: '', sexe: null, measures: 'EVN : 7 au départ' }).user).toContain('EVN : 7 au départ')
  })
  it('courrier : pas de double titre', () => {
    expect(tidyLetter('Docteur Dr Durand,')).not.toMatch(/Docteur Dr/)
  })
})
