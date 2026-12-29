import { describe, expect, it } from 'vitest'
import type { BilanRecord } from '../types'
import { archiveInitial, archivePath, contentSections } from './bilanContent'

const flat = (data: Record<string, unknown>) =>
  contentSections(data).flatMap(s => s.fields.map(f => `${s.title} | ${f.label} | ${f.value}`))

describe('contentSections', () => {
  it('garde les réponses négatives, y compris les tests enregistrés en JSON', () => {
    expect(flat({ redFlags: { fievre: 'non' }, testsLigamentaires: { lachman: '{"status":"-","details":"RAS"}' } })).toEqual([
      'Drapeaux rouges | Fièvre | Non',
      'Tests ligamentaires | Lachman | Négatif - RAS',
    ])
  })

  it('imprime un champ inconnu plutôt que de l\'oublier, à toute profondeur', () => {
    const out = flat({ moduleFutur: { niveauUn: { niveauDeux: { valeur: 'trouvée' } } }, autre: 'x' }).join('\n')
    expect(out).toContain('trouvée')
    expect(out).toContain('Autre')
  })

  it('imprime les bilans dictés en entier', () => {
    const out = flat({ _mode: 'vocal', narrativeReport: { generatedAt: 'x', transcription: 'mot à mot', sections: [{ id: 'a', titre: 'Anamnèse', contenu: 'Chute' }] } })
    expect(out).toEqual(['Bilan dicté | Anamnèse | Chute', 'Bilan dicté | Transcription de la dictée | mot à mot'])
  })

  it('n\'imprime ni champ vide ni dessin encodé', () => {
    expect(flat({ douleur: { bodyChart: 'data:image/png;base64,AAAA', evnPire: '' }, psfs: [{ label: '', score: '' }] })).toEqual([])
  })
})

describe('archivePath', () => {
  const b = (over: Partial<BilanRecord>) => archivePath(archiveInitial({
    id: 5, nom: 'Dupont', prenom: 'Jean', dateBilan: '7/5/2026', dateNaissance: '01/01/1980', zoneCount: 1, zone: 'Genou / Hanche', ...over,
  }))

  it('sépare les homonymes et neutralise les caractères interdits', () => {
    expect(b({})).toBe('DUPONT_Jean_01-01-1980/2026-05-07_Bilan_initial_Genou_Hanche_5.pdf')
    expect(b({ dateNaissance: '02/02/1990' })).toContain('02-02-1990/')
    expect(b({ nom: '../../x' })).not.toContain('..')
  })
})
