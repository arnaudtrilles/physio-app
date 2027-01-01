import { expect, it } from 'vitest'
import { replaceDictation } from './dictation'
import { frenchSpaces } from './typography'

it('met la dictée au propre sans toucher au reste du champ', () => {
  expect(replaceDictation('Douleur ancienne. euh genou droit', 'euh genou droit', 'Genou droit.')).toBe('Douleur ancienne. Genou droit.')
  expect(replaceDictation('euh un. Ajout tapé après', 'euh un.', 'Un.')).toBe('Un. Ajout tapé après')
})
it('garde la correction du praticien', () => {
  expect(replaceDictation('Genou gauche', 'euh genou droit', 'Genou droit.')).toBeNull()
})
it('garde la ponctuation et les civilités avec leur mot', () => {
  expect(frenchSpaces('M. Dupont : « oui » ?')).toBe('M.\u00A0Dupont\u00A0: «\u00A0oui\u00A0»\u00A0?')
  expect(frenchSpaces('tenu 30 s, puis 3 semaines')).toBe('tenu 30\u00A0s, puis 3\u00A0semaines')
})
