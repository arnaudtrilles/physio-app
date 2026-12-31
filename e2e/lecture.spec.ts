import { test, expect } from '@playwright/test'

const who = { nom: 'FICTIF', prenom: 'Nadine', dateNaissance: '1974-06-11', zone: 'Rachis Lombaire', bilanType: 'lombaire', status: 'complet' }
const BILAN = { ...who, id: 1, sexe: 'feminin', zoneCount: 1, evn: 8, dateBilan: '12/01/2026', bilanData: {
  douleur: { evnPire: '8', mouvementsEmpirent: 'se pencher, mettre ses chaussettes' }, redFlags: { fievre: 'non', troublesMarche: 'oui' },
  examClinique: { mobiliteLombaire: { flexion: { perte: 'Maj', symptomes: 'reproduit la douleur du mollet' } } },
  mouvementsRepetes: [{ mouvement: 'flexion couchée x10', avant: 'fesse 3/10', apres: 'mollet 6/10' }],
  psfs: [{ label: 'Mettre ses chaussettes', score: '2' }] } }
const SEANCE = { ...who, id: 2, patientKey: 'FICTIF Nadine', dateSeance: '19/01/2026', numSeance: '1', data: { eva: '6', observance: '', evolution: '', noteSubjective: 'Dort mieux', interventions: ['Extensions couchées'], detailDosage: '3x10', tolerance: 'Bonne', toleranceDetail: '', prochaineEtape: [], notePlan: 'revoir la marche' } }
const f = (texte: string, source: string) => ({ texte, source })
const REPLY = {
  essentiel: '[PATIENT] ne peut plus mettre ses chaussettes. La flexion reproduit la douleur du mollet. Cela évoque une hernie discale.',
  regards: [{ titre: 'Se pencher en avant', faits: [f('Se pencher et mettre ses chaussettes aggravent la douleur', '12/01, douleur'), f('Flexion : perte majeure, reproduit la douleur du mollet', '12/01, mobilité'), f('Dix flexions couchées : de la fesse 3/10 au mollet 6/10', '12/01, mouvements répétés')] }],
  ecarts: [], suites: [{ fait: 'Extensions couchées, 3x10', suite: 'Bonne tolérance, dort mieux', source: '19/01, séance 1' }],
  suspens: [f('Revoir la marche', '19/01, séance 1')], patient: [f('Tient à remettre ses chaussettes seule', '12/01, PSFS')],
  questions: ['Que retenez-vous du trajet de la douleur quand la flexion est répétée ?', 'Avez-vous pensé à tester le slump ?'],
}

test('lecture du dossier : faits rapprochés, sans conclusion, sans nom envoyé', async ({ page }) => {
  await page.addInitScript(([bilan, note]) => {
    localStorage.setItem('physio_tutorial_done', 'true')
    sessionStorage.setItem('splash_ts', Date.now().toString())
    if (localStorage.getItem('seeded')) return
    localStorage.setItem('seeded', '1')
    localStorage.setItem('physio_db', JSON.stringify([bilan]))
    localStorage.setItem('physio_notes_seance_db', JSON.stringify([note]))
    localStorage.setItem('physio_profile', JSON.stringify({ nom: 'TEST', prenom: 'Camille', plan: 'pro' }))
  }, [BILAN, SEANCE])
  const sent: string[] = []
  await page.route('**/api/claude', r => { sent.push(r.request().postData() ?? ''); return r.fulfill({ json: { result: JSON.stringify(REPLY) } }) })
  await page.goto('/')
  const open = async (entry: RegExp) => {
    await page.getByRole('button', { name: 'Patients', exact: true }).first().click()
    await page.getByRole('region', { name: 'Liste des patients' }).getByRole('button', { name: /FICTIF Nadine/ }).click()
    await page.getByText(entry).first().click()
  }
  await open(/^Séance n°1/)
  await page.getByRole('button', { name: 'Lecture du dossier' }).click()
  const panel = page.locator('.lecture')
  await expect(panel).toContainText('Nadine ne peut plus mettre ses chaussettes')
  await expect(panel).toContainText('Se pencher en avant')
  await expect(panel).toContainText('Resté en suspens')
  await expect(panel).not.toContainText(/hernie|slump/)
  expect(sent).toHaveLength(1)
  expect(sent[0]).not.toMatch(/FICTIF|Nadine/)
  expect(sent[0]).toContain('séance n°1 du 19/01/2026')

  await page.reload()
  await open(/^Bilan n°1/)
  await page.getByRole('button', { name: 'Lecture du dossier' }).click()
  await expect(panel).toContainText('Troubles de la marche')
  await expect(panel).not.toContainText('Le dossier a changé')
  // La séance est postérieure au bilan : elle ne doit pas servir à le lire.
  expect(sent[1]).not.toContain('19/01/2026')
  if (process.env.SHOT) await panel.screenshot({ path: process.env.SHOT })
})
