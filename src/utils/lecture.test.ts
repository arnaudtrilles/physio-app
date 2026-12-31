import { describe, expect, it } from 'vitest'
import { flagsAnsweredYes } from './bilanContent'
import { isAllowed, parseLecture } from './lecture'

const SOURCE = `=== Bilan initial du 12/01/2026 ===
- Diagnostic posé par le praticien : lombo-radiculalgie gauche
- Flexion : perte Majeure, reproduit la douleur du mollet
- Mouvements répétés : flexion x10, douleur 3/10 avant, 6/10 après
- Attentes : reprendre la marche nordique
- STarT Back : 7/9, risque élevé`

describe('limite de la lecture', () => {
  it.each([
    'Le tableau évoque une atteinte discale.', 'Ce trajet est compatible avec une hernie discale.', 'Il serait utile de tester la force.',
    'Avez-vous pensé à un syndrome du piriforme ?', 'La douleur diminue grâce aux extensions.', 'Le risque de chronicité est présent.',
    'Un avis médical est recommandé.', 'La flexion est anormale.', 'Le traitement est efficace.', 'Faut-il orienter vers un médecin ?',
    'La douleur passe à 9/10.',
  ])('retire « %s »', text => expect(isAllowed(text, SOURCE)).toBe(false))

  it.each([
    'La flexion reproduit la douleur du mollet.', 'Après dix flexions répétées, la douleur passe de 3/10 à 6/10.',
    'Le praticien a posé une lombo-radiculalgie gauche.', 'STarT Back à 7/9, risque élevé.',
    'Que retenez-vous de la flexion, limitée à l’examen et douloureuse quand elle est répétée ?',
  ])('garde « %s »', text => expect(isAllowed(text, SOURCE)).toBe(true))
})

describe('réponse de l’IA', () => {
  const f = (texte: string) => ({ texte, source: '12/01, examen' })
  const read = (o: object) => parseLecture('```json\n' + JSON.stringify(o) + '\n```', SOURCE, 'h')

  it('garde les faits, retire les conclusions', () => {
    const l = read({
      essentiel: 'La flexion reproduit la douleur du mollet. Cela évoque une hernie. La patiente veut reprendre la marche nordique.',
      regards: [
        { titre: 'Flexion', faits: [f('Perte majeure'), f('6/10 après dix répétitions')] },
        { titre: 'Seul', faits: [f('Perte majeure'), f('Probable conflit')] },
      ],
      questions: ['Que retenez-vous de la flexion ?', 'Pourriez-vous tester le slump ?'],
    })!
    expect(l.essentiel).toBe('La flexion reproduit la douleur du mollet. La patiente veut reprendre la marche nordique.')
    expect(l.regards.map(g => g.titre)).toEqual(['Flexion'])
    expect(l.questions).toEqual(['Que retenez-vous de la flexion ?'])
    expect(l.suspens).toEqual([])
  })
  it('supporte une réponse abîmée', () => {
    expect(parseLecture('désolé', SOURCE, 'h')).toBeNull()
    expect(read({ essentiel: '', regards: 'x' })).toBeNull()
    expect(read({ essentiel: 'Perte majeure.', regards: [null, { faits: 3 }], suites: {} })?.regards).toEqual([])
  })
})

it('recopie les drapeaux notés « Oui », sans tri', () => {
  expect(flagsAnsweredYes({ redFlags: { fievre: 'non', pertePoids: 'oui', tttMedical: 'oui, paracétamol' }, troncCommun: { flags: { redFlagItems: { fievre: 'oui' } } } }))
    .toEqual(['Perte de poids', 'Fièvre'])
})
