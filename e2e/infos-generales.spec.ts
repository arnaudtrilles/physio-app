import { test, expect } from '@playwright/test'

const base = { dateNaissance: '1980-01-01', sexe: 'masculin', bilanType: 'genou', zone: 'Genou Droit', zoneCount: 1, status: 'incomplet', dateBilan: '05/01/2026', bilanData: {} }

test('profession et antécédents restent dans le bilan, sans passer au patient suivant', async ({ page }) => {
  await page.addInitScript(db => {
    localStorage.setItem('physio_tutorial_done', 'true')
    sessionStorage.setItem('splash_ts', Date.now().toString())
    if (!localStorage.getItem('seeded')) localStorage.setItem('physio_db', JSON.stringify(db))
    localStorage.setItem('seeded', '1')
    localStorage.setItem('physio_profile', JSON.stringify({ nom: 'TEST', prenom: 'Camille', plan: 'pro' }))
  }, [{ ...base, id: 1, nom: 'FICTIF', prenom: 'Alain' }, { ...base, id: 2, nom: 'INVENTE', prenom: 'Bruno' }])
  await page.route('**/api/claude', r => r.fulfill({ status: 503, json: { error: 'test' } }))
  await page.goto('/')
  const open = async (name: RegExp) => {
    await page.getByRole('button', { name: 'Patients', exact: true }).first().click()
    await page.getByRole('region', { name: 'Liste des patients' }).getByRole('button', { name }).click()
    await page.getByText(/Bilan n°1/).first().click()
    const more = page.getByRole('button', { name: 'Plus', exact: true })
    await page.getByRole('button', { name: 'Reprendre le bilan' }).or(more).first().waitFor()
    if (await more.count()) await more.click()
    await page.getByRole('button', { name: /^(Reprendre le bilan|Modifier)/ }).first().click()
    const header = page.getByRole('button', { name: /Infos générales/ })
    if (await header.getAttribute('aria-expanded') === 'false') await header.click()
  }
  const surgery = page.getByPlaceholder('Opérations passées (date + nature)…')
  await open(/FICTIF Alain/)
  await surgery.fill('Ménisque droit en 2019')
  await page.getByRole('button', { name: 'Enregistrer seulement' }).click()
  await page.reload()

  await open(/FICTIF Alain/)
  await expect(surgery).toHaveValue('Ménisque droit en 2019')
  await page.getByRole('button', { name: 'Enregistrer seulement' }).click()
  await page.getByRole('button', { name: /Retour/ }).first().click()
  await open(/INVENTE Bruno/)
  await expect(surgery).toHaveValue('')
})
