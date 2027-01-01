import { describe, expect, it } from 'vitest'
import { STEP_WRITE, writingStep } from './aiActivity'

describe('étape de rédaction', () => {
  it('suit la dernière rubrique commencée, en texte comme en données', () => {
    expect(writingStep('Bonjour Docteur,')).toBe(STEP_WRITE)
    expect(writingStep('### 1. Anamnèse\nLe patient…\n\n### 2. Examen cli')).toBe('Rédige : Anamnèse')
    expect(writingStep('{ "anamnese": { "motif": "x" }, "examenClinique": { "cle":')).toBe('Rédige : Examen clinique')
  })
})
