import { beforeAll, describe, expect, it } from 'vitest'
import type { EvolutionIA, LetterFormData } from '../../types'
import { letterObject, letterRecipient } from '../../utils/letterPrompts'
import { evolutionMarkdown } from '../evolutionReport'
import { finishDocument, numberSections } from '../pdfReportPrompts'
import { fromMarkdown } from './exercises'
import { buildLetter } from './letter'
import { loadDocumentFonts, Page } from './layout'
import { buildReport } from './report'

beforeAll(loadDocumentFonts)
const pages = async (d: { blob: Blob }) => (Buffer.from(await d.blob.arrayBuffer()).toString('latin1').match(/\/Type \/Page\b/g) ?? []).length

describe('documents', () => {
  it('garde les accents et les signes, remplace ce que la police ne connaît pas', () => {
    const p = new Page()
    expect(p.clean("Œdème ≥ 2 cm, l'été")).toBe('Œdème ≥ 2\u00A0cm, l’été')
    expect(p.clean('Fait ✅ 你')).not.toMatch(/[✅你]/u)
  })

  it('un courrier un peu long reste sur une page ; un très long passe sur deux', async () => {
    const letter = (n: number) => buildLetter({ praticien: { nom: 'TEST', prenom: 'Camille', ville: 'Annecy' }, patientNom: 'FICTIF', patientPrenom: 'Nadine', titreCourrier: 'Point de suivi', corps: Array(n).fill('Le travail de la marche et de l’équilibre se poursuit deux fois par semaine avec une bonne tolérance. '.repeat(4)).join('\n\n') })
    expect(await pages(letter(8))).toBe(1)
    expect(await pages(letter(12))).toBe(2)
  })

  it('un bilan très long et une cellule interminable ne bloquent pas la mise en page', async () => {
    const long = 'mesure '.repeat(900)
    const markdown = `### En bref\n${long}\n\n### 1. Chronologie\n| Date | Étape | Douleur | Observation |\n| --- | --- | --- | --- |\n| 01/01/2026 | Bilan | 3 | ${long} |`
    expect(await pages(buildReport({ patient: { nom: 'FICTIF' }, markdown, title: 'Rapport' }))).toBeGreaterThan(1)
  })

  it('lit la fiche d’exercices de l’IA', () => {
    const [ex] = fromMarkdown("### Programme\n\n#### 1. **Pont fessier**\n- **Objectif :** renforcer.\n- **Mouvement :**\n  > 1. Montez.\n  > 2. Redescendez.\n- **Dosage :** 3 x 10, repos 45 s. Fréquence : 2 fois par jour.\n- **Limite de sécurité :** arrêtez à 3/10.")
    expect(ex).toMatchObject({ nom: 'Pont fessier', textes: [['Objectif', 'renforcer.']], etapes: ['Montez.', 'Redescendez.'], dose: [['Dosage', '3 x 10, repos 45 s'], ['Fréquence', '2 fois par jour']], limite: 'arrêtez à 3/10.' })
  })

  it('« En bref » n’est pas numéroté et reste avant le tableau', () => {
    expect(numberSections('### 1. En bref\nA\n### Douleur')).toBe('### En bref\nA\n### 1. Douleur')
    const out = finishDocument('### En bref\nA\n\n### Patient et motif\nB\n\n### Synthèse\nC', [{ label: 'TUG', initial: '12 s', current: '10 s', trend: 'amelioration' }])
    expect(out.match(/^### .+$/gm)).toEqual(['### En bref', '### 1. Patient et motif', '### 2. Mesures comparées', '### 3. Synthèse'])
  })

  it('le rapport d’évolution n’imprime pas de rubrique vide', () => {
    const md = evolutionMarkdown({ generatedAt: '', resume: 'R', tendance: 'mixte', progression: [], pointsForts: ['Flexion.'], pointsVigilance: [] } as EvolutionIA,
      { feminin: true, age: 51, motif: 'Genou', bilans: 1, seances: 2, dates: ['12/03/2026', '02/01/2026'] })
    expect(md.match(/^### .+$/gm)).toEqual(['### En bref', '### Contexte de la prise en charge', '### État actuel'])
    expect(md).toContain('Suivi du 02/01/2026 au 12/03/2026, 1 bilan et 2 séances.')
  })

  it('adresse et objet du courrier', () => {
    const d = { titreDestinataire: 'Docteur', nomDestinataire: 'Dr DUPONT', natureDemande: '' } as LetterFormData
    expect(letterRecipient(d)).toEqual(['Docteur DUPONT'])
    expect(letterRecipient({ ...d, titreDestinataire: 'Chère consœur' })).toEqual(['DUPONT'])
    expect(letterObject('demande_prescription', d)).toBe('Demande de prescription')
  })
})
