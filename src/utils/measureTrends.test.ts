import { describe, expect, it } from 'vitest'
import { finishDocument } from '../lib/pdfReportPrompts'
import { contentSections } from './bilanContent'
import { generalInfoFor, withGeneralInfo } from './generalInfo'
import { compareMeasure, measureTrends, trendTable, unknownNumbers } from './measureTrends'
import { bilanText } from './patientDossier'

// Forme réelle d'un bilan intermédiaire gériatrique : « comparatif » est en pourcentage.
const geriatric = {
  evolution: { evnReposAct: '1', evnMvtAct: '0' },
  tests: { tug: '21.6', cinqLeverTime: '12.2', sppbTotal: '' },
  comparatif: { evnRepos: 75, evnMvt: 100, tug: -27, cinqLever: 66, sppb: null, tinetti: null },
  troncCommun: { evn: { pireActuel: '0', pireInitial: '4', moyActuel: '1', moyInitial: '4' } },
}
const baseline = { tests: { tug: '17', cinqLeverTime: '36' } }

describe('comparaison des mesures', () => {
  it('un TUG plus long est une dégradation, des levers plus rapides un progrès', () => {
    const t = Object.fromEntries(measureTrends(geriatric, baseline).map(m => [m.label, [m.initial, m.current, m.trend]]))
    expect(t['TUG']).toEqual(['17 s', '21,6 s', 'degradation'])
    expect(t['5 levers de chaise']).toEqual(['36 s', '12,2 s', 'amelioration'])
    expect(t['Douleur au repos (EVA)']).toEqual(['4/10', '1/10', 'amelioration'])
  })
  it('sans bilan initial sous la main, garde le sens et l’unité', () => {
    expect(bilanText(geriatric)).toContain('TUG : 21,6 s maintenant, dégradation de 27 % depuis le départ')
  })
  it('ne laisse jamais passer un pourcentage pris pour une EVN', () => {
    const texts = [bilanText(geriatric, undefined, baseline), contentSections(geriatric).flatMap(s => s.fields.map(f => `${f.label} : ${f.value}`)).join('\n')]
    for (const t of texts) expect(t).not.toMatch(/:\s*(100|75|-27|66)\s*$/m)
  })
  it('lit les autres bilans et ne juge pas un score au sens incertain', () => {
    const t = measureTrends({ troncCommun: { psfs: { nom1: 'Courir', init1: '3', act1: '7' } }, moduleSpecifique: { scores: { dashInit: '40', dashAct: '50', ossInit: '20', ossAct: '30', koosAct: '80', koosInit: '' } } })
    expect(t.map(m => [m.label, m.trend])).toEqual([['PSFS, Courir', 'amelioration'], ['DASH', 'degradation'], ['Oxford Shoulder Score', null]])
  })
  it('ne compare pas une plage ou un texte', () => {
    expect(measureTrends({ troncCommun: { evn: { pireInitial: '4-5', pireActuel: '3' } } })[0].trend).toBeNull()
  })
})

describe('lecture des bilans', () => {
  it('une case non cochée n’est pas une réponse négative', () => {
    const t = bilanText({ plan: { phase1Composantes: { dlm: true, pressotherapie: false } }, contreIndications: { arythmie: 'non' } })
    expect(t).toContain('Drainage lymphatique manuel : Oui')
    expect(t).not.toContain('Pressothérapie')
    expect(t).toContain('Arythmie : Non')
  })
  it('nomme un champ selon sa rubrique et garde l’unité', () => {
    const t = bilanText({ examClinique: { mobilite: { rachis: 'complet' }, morpho: { rachis: 'cyphose' } }, tests: { tug: '17' } })
    expect(t).toContain('Rachis : complet')
    expect(t).toContain('Attitude rachis : cyphose')
    expect(t).toContain('TUG (secondes) : 17')
  })
  it('écrit les dates en clair', () => {
    expect(bilanText({ contrat: { objectifs: [{ titre: 'Marcher', dateCible: '2026-02-18' }] } })).toContain('Échéance : 18/02/2026')
  })
  it('garde les antécédents saisis dans le bilan', () => {
    const data = withGeneralInfo({ douleur: {} }, { chirurgie: 'Ménisque 2019', nom: 'FICTIF' })!
    expect(bilanText(data)).toContain('Antécédents chirurgicaux : Ménisque 2019')
    expect(JSON.stringify(data)).not.toContain('FICTIF')
    expect(generalInfoFor([{ id: 1, bilanData: data }, { id: 2 }], null).chirurgie).toBe('Ménisque 2019')
    expect(generalInfoFor([], null).chirurgie).toBe('')
  })
})

describe('bilan de sortie', () => {
  it('lit chaque score dans le bon sens, et ne juge pas un texte', () => {
    expect(compareMeasure('dash', '46', '11')?.trend).toBe('amelioration')
    expect(compareMeasure('koos', '86', '42')?.trend).toBe('degradation')
    expect(compareMeasure('dn4', '1', '0')?.trend).toBe('amelioration')
    expect(compareMeasure('had', 'A:6 / D:5', 'A:4 / D:2')?.trend).toBe('amelioration')
    expect(compareMeasure('had', 'A:6 / D:5', 'A:4 / D:7')?.trend).toBeNull()
    expect(compareMeasure('had', 'A:12 / D:6', 'A:8 / D:6')).toMatchObject({ initial: 'anxiété 12/21, dépression 6/21', trend: 'amelioration' })
    expect(compareMeasure('fabq', 'Phys 20/24 · Trav 35/42', 'Phys 9/24 · Trav 18/42')).toMatchObject({ current: 'activité physique 9/24, travail 18/42', trend: 'amelioration' })
    expect(compareMeasure('katzAdl', '5', '5.5')).toMatchObject({ initial: '5/6', current: '5,5/6', trend: 'amelioration' })
  })
})

describe('document', () => {
  it('insère le tableau après l’évolution et renumérote', () => {
    const out = finishDocument('### Patient et motif\nA\n\n### Évolution depuis le bilan initial\nB\n\n### Synthèse\nC', measureTrends(geriatric, baseline))
    expect(out.match(/^### .+$/gm)).toEqual(['### 1. Patient et motif', '### 2. Évolution depuis le bilan initial', '### 3. Mesures comparées', '### 4. Synthèse'])
    expect(out).toContain('| TUG | 17 s | 21,6 s | Dégradation |')
  })
  it('pas de tableau sans valeur de départ', () => {
    expect(trendTable(measureTrends({ ...geriatric, troncCommun: {} }))).toBe('')
  })
  it('signale les chiffres absents de la saisie, et eux seuls', () => {
    const source = 'Né le 2026-07-03\nEVA : 4/10\nTUG : 21.6\n5 levers : 12'
    expect(unknownNumbers('### 1. Tests\nLe 03/07/2026, TUG à 21,6 s, 5xSTS à 12 s, EVA 4/10, SF-36, L5.', source)).toEqual([])
    expect(unknownNumbers('EVN à 75 et TUG à 17 s.', source)).toEqual(['75', '17'])
  })
})
