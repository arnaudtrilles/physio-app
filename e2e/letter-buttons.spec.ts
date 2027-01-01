import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('physio_tutorial_done', 'true')
    sessionStorage.setItem('splash_ts', Date.now().toString())
    // Les courriers sont réservés au forfait Pro.
    localStorage.setItem('physio_profile', JSON.stringify({ nom: 'KINE', prenom: 'Test', profession: 'Kinésithérapeute', photo: null, plan: 'pro' }))
  })
})

test('letter form: Brouillon and Confectionner buttons work', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`) })

  await page.goto('/')

  // 1. Open patient database
  await page.getByRole('button', { name: 'Patients', exact: true }).first().click()

  // 2. Click on first patient (BERGER Thomas from DEMO)
  await page.getByText(/BERGER/i).first().click()

  // 3. Click "Consultation du jour" CTA on PatientHeroCard
  await page.getByRole('button', { name: 'Bilan ou courrier' }).first().click()

  // 4. ConsultationChooser opens — click "Courrier médecin"
  await page.getByText(/Courrier médecin/i).first().click()

  // 5. If a zone picker shows, pick Épaule (BERGER has shoulder bilan)
  const zoneEpaule = page.getByRole('button', { name: /Épaule/i }).first()
  if (await zoneEpaule.isVisible({ timeout: 2000 }).catch(() => false)) {
    await zoneEpaule.click()
  }

  // 6. Phase 'select' — pick "Fin de prise en charge"
  await page.getByText(/Fin de prise en charge/i).first().click()

  // 7. Phase 'form' — find footer buttons
  const brouillonBtn = page.getByRole('button', { name: /^Brouillon$/i })
  const confectionnerBtn = page.getByRole('button', { name: /Confectionner le courrier/i })

  await expect(brouillonBtn).toBeVisible({ timeout: 5000 })
  await expect(confectionnerBtn).toBeVisible({ timeout: 5000 })

  await expect(brouillonBtn).toBeEnabled()
  await expect(confectionnerBtn).toBeEnabled()

  // 8. Click Brouillon — should trigger toast "Brouillon enregistré"
  await brouillonBtn.click()
  await expect(page.getByText(/Brouillon enregistré/i)).toBeVisible({ timeout: 3000 })

  // 9. Rédaction, chiffre à vérifier, puis PDF
  await page.route('**/api/claude', r => { const text = 'Bonjour Docteur,\n\nLa flexion est passée à 987 degrés.\n\nBien cordialement,'; return r.fulfill({ json: { text, result: text, content: text } }) })
  await page.getByRole('button', { name: 'Confectionner ce paragraphe', exact: true }).first().click()
  await expect(page.getByText('À vérifier, absent du dossier : 987')).toBeVisible()
  await page.getByText('À vérifier, absent du dossier : 987').locator('..').getByLabel('Fermer').click()
  await confectionnerBtn.click()
  await expect(page.getByText('Chiffre absent de la saisie : 987.')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Télécharger le PDF' }).click()
  expect((await download).suggestedFilename()).toMatch(/^Courrier_Fin_de_prise_en_charge_BERGER/)

  const fatal = errors.filter(e => !/Failed to load resource|favicon|manifest|service.?worker/i.test(e))
  expect(fatal, `unexpected errors: ${fatal.join('\n')}`).toEqual([])
})
