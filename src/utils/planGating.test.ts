import { describe, expect, it } from 'vitest'
import { canAccess, isDeveloper } from './planGating'

describe('accès aux fonctions', () => {
  it('ouvre tout aux deux développeurs, sans formule payante et quelle que soit la casse', () => {
    for (const email of ['Arnaud.Trilles@gmail.com', ' elkamelelyes@gmail.com ']) {
      expect(isDeveloper(email)).toBe(true)
      for (const f of ['bilans_intermediaires', 'objectifs_smart', 'lettres_medecins', 'evolution_ia', 'fiche_exercices', 'bilan_sortie']) {
        expect(canAccess(f, 'basique', email)).toBe(true)
      }
    }
  })

  it('garde les fonctions payantes fermées aux autres comptes en formule basique', () => {
    expect(isDeveloper(undefined)).toBe(false)
    expect(canAccess('lettres_medecins', 'basique', 'autre@exemple.fr')).toBe(false)
    expect(canAccess('lettres_medecins', 'pro', 'autre@exemple.fr')).toBe(true)
  })
})
