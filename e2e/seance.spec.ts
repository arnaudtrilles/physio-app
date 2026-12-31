import { test, expect, type Page } from '@playwright/test'

const DATE = '10/03/2026'
const seance = (id: number, data: object) => ({
  id, patientKey: 'SEANCE Test', nom: 'SEANCE', prenom: 'Test', dateNaissance: '1980-01-01', dateSeance: DATE, numSeance: String(id), zone: 'Genou', bilanType: 'genou',
  data: { eva: '5', observance: '', evolution: '', noteSubjective: '', interventions: ['Dry needling'], detailDosage: '', tolerance: '', toleranceDetail: '', prochaineEtape: [], notePlan: 'Tester le vélo', ...data },
})

async function openSession(page: Page) {
  await page.addInitScript(notes => {
    localStorage.setItem('physio_tutorial_done', 'true')
    sessionStorage.setItem('splash_ts', Date.now().toString())
    if (localStorage.getItem('physio_notes_seance_db')) return
    localStorage.setItem('physio_db', JSON.stringify([{ id: 1, nom: 'SEANCE', prenom: 'Test', dateNaissance: '1980-01-01', sexe: 'masculin', dateBilan: '01/03/2026', zone: 'Genou', bilanType: 'genou', status: 'complet', bilanData: {} }]))
    localStorage.setItem('physio_notes_seance_db', JSON.stringify(notes))
  }, [seance(1, { mesures: [{ nom: 'Flexion', resultat: '110°' }] })])
  await page.goto('/')
  await page.getByRole('button', { name: 'Patients', exact: true }).click()
  await page.getByText(/SEANCE Test/).first().click()
  await page.getByRole('button', { name: 'Nouvelle séance' }).first().click()
  await expect(page.getByRole('heading', { name: 'Séance n°2' })).toBeVisible()
}

test('séance écrite : tests au choix, comparés à la fois précédente', async ({ page }) => {
  await openSession(page)
  await expect(page.getByText('Tester le vélo')).toBeVisible()
  await page.getByRole('button', { name: 'Reprendre ces techniques' }).click()
  await expect(page.getByRole('button', { name: 'Dry needling' })).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Tests et mesures' }).click()
  await expect(page.getByText(`110° le ${DATE}`)).toBeVisible()
  await page.getByLabel('Résultat Flexion').fill('125°')
  await page.getByRole('button', { name: 'Ajouter ou retirer des tests' }).click()
  await page.getByLabel('Chercher ou ajouter un test').fill('Saut latéral maison')
  await page.getByRole('button', { name: /^Ajouter « Saut/ }).click()
  await page.getByRole('button', { name: 'Terminé' }).click()
  await page.getByRole('button', { name: 'Saut latéral maison positif' }).click()

  // Quitter par erreur ne perd rien sans confirmation.
  await page.getByRole('button', { name: 'Retour' }).first().click()
  await page.getByRole('button', { name: 'Annuler' }).click()

  await page.getByRole('button', { name: 'Enregistrer la séance' }).click()
  await page.getByText('Séance n°2').first().click()
  await expect(page.getByText('Flexion : 125°, Saut latéral maison : Positif')).toBeVisible()
})

test('séance vocale : la dictée remplit la note, qui est bien enregistrée', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext()
      const out = ctx.createMediaStreamDestination()
      const osc = ctx.createOscillator()
      osc.connect(out)
      osc.start()
      return out.stream
    }
  })
  await page.route('**/api/transcribe', r => r.fulfill({ json: { text: 'Test Seance va mieux, douleur à deux sur dix, flexion 130 degrés.' } }))
  let sent = ''
  await page.route('**/api/claude', r => {
    sent = r.request().postData() ?? ''
    return r.fulfill({ json: { result: JSON.stringify({ eva: '2', interventions: ['Renforcement'], mesures: [{ nom: 'Flexion', resultat: '130°' }], noteSubjective: 'Va mieux' }) } })
  })
  await openSession(page)
  await page.getByRole('tab', { name: 'Vocal' }).click()
  await page.getByRole('button', { name: 'Commencer' }).click()
  await page.waitForTimeout(1500)
  await expect(page.getByRole('button', { name: 'Enregistrer la séance' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Terminer et rédiger' }).click()
  await expect(page.getByText(/Relisez-la/)).toBeVisible()
  expect(sent).toContain('130 degrés')
  expect(sent).not.toMatch(/Seance va mieux/)

  await page.getByRole('button', { name: 'Enregistrer la séance' }).click()
  await page.getByText('Séance n°2').first().click()
  await expect(page.getByText('Flexion : 130°')).toBeVisible()
  await expect(page.getByText('Va mieux', { exact: false }).first()).toBeVisible()
})
