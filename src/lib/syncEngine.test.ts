import { describe, it, expect } from 'vitest'
import { pk, splitPatientKey } from './syncEngine'
import { capitalizeWords, formatPrenom, repairCase, repairRecordNames } from '../utils/patientName'

describe('pk', () => {
  it('normalise NOM en majuscules et Prénom en casse titre', () => {
    expect(pk('dupont', 'jean')).toBe('DUPONT Jean')
    expect(pk(' martin ', ' jean-paul ')).toBe('MARTIN Jean-Paul')
  })
  it('respecte les accents', () => {
    expect(pk('lefèvre', 'hélène')).toBe('LEFÈVRE Hélène')
    expect(pk('x', 'élodie')).toBe('X Élodie')
  })
  it('ajoute la date de naissance si fournie', () => {
    expect(pk('Dupont', 'jean', '1990-01-01')).toBe('DUPONT Jean|1990-01-01')
    expect(pk('Dupont', 'jean', '  ')).toBe('DUPONT Jean')
  })
})

describe('splitPatientKey', () => {
  it.each([
    ['DUPONT Jean', 'DUPONT', 'Jean'],
    ['LE GALL Anne Marie', 'LE GALL', 'Anne Marie'],
    ['DUPONT Jean|01/01/1980', 'DUPONT', 'Jean'],
    ['DUPONT', 'DUPONT', ''],
  ])('%s', (key, nom, prenom) => { expect(splitPatientKey(key)).toEqual({ nom, prenom }) })
})

describe('mise en forme des noms', () => {
  it('répare les anciennes déformations sans toucher aux noms corrects', () => {
    expect(repairCase('HéLèNe')).toBe('Hélène')
    expect(repairCase('LEFÈVRE FrançOis')).toBe('LEFÈVRE François')
    expect(repairCase('McDonald')).toBe('McDonald')
    expect(formatPrenom("d'arc élise")).toBe("D'Arc Élise")
  })
  it('ne mange pas l’espace en cours de saisie', () => { expect(capitalizeWords('anne ')).toBe('Anne ') })
  it('renvoie la même référence si rien ne change', () => {
    const clean = [{ prenom: 'Hélène' }]
    expect(repairRecordNames(clean)).toBe(clean)
  })
})
