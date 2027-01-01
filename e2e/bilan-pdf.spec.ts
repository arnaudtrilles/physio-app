import { test, expect } from '@playwright/test'

const base = { nom: 'FICTIF', prenom: 'Odette', dateNaissance: '1941-03-02', bilanType: 'geriatrique', zone: 'Gériatrie', sexe: 'feminin' }
const DB = [{ ...base, id: 1, dateBilan: '05/01/2026', zoneCount: 1, status: 'complet', evn: 4, bilanData: { douleur: { evnRepos: '4', evnMvt: '4' }, tests: { tug: '17', cinqLeverTime: '36' } } }]
const FOLLOW_UPS = [{
  ...base, id: 2, patientKey: 'FICTIF Odette', dateBilan: '03/07/2026', status: 'complet',
  data: {
    evolution: { evnReposAct: '1', evnMvtAct: '0', moral: 'Bon' },
    tests: { tug: '21.6', cinqLeverTime: '12.2' },
    comparatif: { evnRepos: 75, evnMvt: 100, tug: -27, cinqLever: 66, sppb: null, tinetti: null },
    troncCommun: { evn: { pireActuel: '0', pireInitial: '4', moyActuel: '1', moyInitial: '4' } },
  },
}]
const REPLY = `### En bref
Patiente de 85 ans suivie pour l'équilibre. La douleur a diminué, mais le TUG s'est allongé.

### Patient et motif
Patiente de 85 ans suivie pour l'équilibre et la marche.

### Évolution depuis le bilan initial
La douleur a diminué et les levers de chaise sont plus rapides. Le TUG s'est en revanche allongé. Le travail de l'équilibre et de la marche en extérieur reste au cœur de la prise en charge.

### Synthèse
Progrès sur la douleur, recul du TUG, passé de 75 à 21,6 secondes.`

test('bilan intermédiaire PDF : mesures comparées par l’app, chiffre inconnu signalé', async ({ page }) => {
  await page.addInitScript(([db, interm]) => {
    localStorage.setItem('physio_tutorial_done', 'true')
    sessionStorage.setItem('splash_ts', Date.now().toString())
    localStorage.setItem('physio_db', JSON.stringify(db))
    localStorage.setItem('physio_intermediaires_db', JSON.stringify(interm))
    localStorage.setItem('physio_profile', JSON.stringify({ nom: 'TEST', prenom: 'Camille', profession: 'Physiothérapeute', plan: 'pro' }))
  }, [DB, FOLLOW_UPS])
  let sent = ''
  await page.route('**/api/claude', r => { sent = r.request().postData() ?? ''; return r.fulfill({ json: { text: REPLY, result: REPLY, content: REPLY } }) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Patients', exact: true }).first().click()
  await page.getByRole('region', { name: 'Liste des patients' }).getByRole('button', { name: /FICTIF Odette/ }).click()
  await page.getByText(/Bilan intermédiaire/).first().click()
  await page.getByRole('button', { name: 'Bilan PDF' }).last().click()

  await expect(page.getByRole('row', { name: /TUG 17 s 21,6 s Dégradation/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /5 levers de chaise 36 s 12,2 s Amélioration/ })).toBeVisible()
  await expect(page.getByText('Mesure dégradée depuis le bilan initial : TUG.')).toBeVisible()
  await expect(page.getByText(/Chiffre absent de la saisie : 75\./)).toBeVisible()
  expect(sent).toContain('TUG : 17 s au départ, 21,6 s maintenant, dégradation')
  expect(sent).not.toContain('FICTIF')
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true })
  await page.getByRole('button', { name: 'Modifier', exact: true }).click()
  await page.getByRole('textbox', { name: 'Synthèse' }).fill('Progrès sur la douleur, recul du TUG.')
  await page.getByRole('button', { name: 'Retirer la rubrique Patient et motif' }).click()
  await page.getByRole('button', { name: 'Terminé' }).click()
  await expect(page.getByText('Chiffre absent')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '1. Évolution depuis le bilan initial' })).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Télécharger le PDF' }).click()
  const file = await download
  if (process.env.PDF_OUT) await file.saveAs(process.env.PDF_OUT)
})
