import { test, expect } from '@playwright/test'

const who = { nom: 'FICTIF', prenom: 'Nadine', dateNaissance: '1974-06-11', zone: 'Rachis Lombaire', bilanType: 'lombaire', status: 'complet' }
const BILAN = { ...who, id: 1, sexe: 'feminin', zoneCount: 1, evn: 8, dateBilan: '12/01/2026', bilanData: { douleur: { evnPire: '8', mouvementsEmpirent: 'se pencher' } } }
const SEANCE = { ...who, id: 2, patientKey: 'FICTIF Nadine', dateSeance: '19/01/2026', numSeance: '1', data: { eva: '6', observance: '', evolution: '', noteSubjective: 'Dort mieux', interventions: [], detailDosage: '', tolerance: '', toleranceDetail: '', prochaineEtape: [], notePlan: '' } }

test('raisonnement : le praticien classe les faits, rien ne part à l’IA, tout est gardé', async ({ page }) => {
  await page.addInitScript(([bilan, note]) => {
    localStorage.setItem('physio_tutorial_done', 'true')
    sessionStorage.setItem('splash_ts', Date.now().toString())
    if (localStorage.getItem('seeded')) return
    localStorage.setItem('seeded', '1')
    localStorage.setItem('physio_db', JSON.stringify([bilan]))
    localStorage.setItem('physio_notes_seance_db', JSON.stringify([note]))
    localStorage.setItem('physio_profile', JSON.stringify({ nom: 'TEST', prenom: 'Camille', plan: 'pro' }))
  }, [BILAN, SEANCE])
  let calls = 0
  await page.route('**/api/claude', r => { calls++; return r.fulfill({ json: { result: 'x' } }) })
  await page.goto('/')
  const open = async () => {
    await page.getByRole('button', { name: 'Patients', exact: true }).first().click()
    await page.getByRole('region', { name: 'Liste des patients' }).getByRole('button', { name: /FICTIF Nadine/ }).click()
    await page.getByText(/^Bilan n°1/).first().click()
  }
  await open()
  await page.getByRole('button', { name: 'Raisonnement' }).click()
  const sheet = page.getByRole('dialog', { name: 'Raisonnement clinique' })
  await sheet.getByRole('button', { name: 'Ajouter une hypothèse' }).click()
  await sheet.getByLabel('Votre hypothèse').fill('Douleur discogénique')
  await sheet.getByPlaceholder('Chercher dans vos saisies').fill('pencher')
  await sheet.getByRole('button', { name: 'Pour', exact: true }).click()
  await sheet.getByPlaceholder('Chercher dans vos saisies').fill('dort')
  await sheet.getByRole('group', { name: /Dort mieux/ }).getByRole('button', { name: 'À vérifier' }).click()
  await sheet.getByRole('button', { name: 'Retenue' }).click()
  if (process.env.SHOT_RC) await page.screenshot({ path: `${process.env.SHOT_RC}-1.png` })
  await sheet.getByRole('button', { name: 'Toutes les hypothèses' }).click()
  await expect(sheet).toContainText('Retenue · 1 pour · 0 contre · 1 à vérifier')
  await sheet.getByLabel('Votre conclusion').fill('Traiter en extension')
  if (process.env.SHOT_RC) await page.screenshot({ path: `${process.env.SHOT_RC}-2.png` })
  await sheet.getByRole('button', { name: 'Terminé' }).click()
  await expect(sheet).toBeHidden()
  await page.waitForTimeout(1000)

  await page.reload()
  await open()
  await expect(page.getByText('Retenue : Douleur discogénique')).toBeVisible()
  await expect(page.getByText('Conclusion : Traiter en extension')).toBeVisible()
  expect(calls).toBe(0)
})
