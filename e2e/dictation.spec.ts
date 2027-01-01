import { expect, test } from '@playwright/test'

test('la dictée s’affiche dès la transcription, puis se met au propre sans bloquer', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('physio_tutorial_done', 'true')
    sessionStorage.setItem('splash_ts', Date.now().toString())
    localStorage.setItem('physio_profile', JSON.stringify({ nom: 'KINE', prenom: 'Test', profession: 'Kinésithérapeute', photo: null, plan: 'pro' }))
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => {
      const ctx = new AudioContext(), out = ctx.createMediaStreamDestination(), voice = ctx.createOscillator()
      voice.connect(out)
      voice.start()
      return out.stream
    } } })
  })
  let polish = () => {}
  const ready = new Promise<void>(r => { polish = r })
  const warmed: string[] = []
  await page.route('**/api/{claude,transcribe}', async route => {
    const url = route.request().url()
    if (route.request().method() === 'OPTIONS') { warmed.push(url); return route.fulfill({ status: 204 }) }
    if (url.endsWith('transcribe')) return route.fulfill({ json: { text: 'euh genou droit qui gonfle' } })
    await ready
    return route.fulfill({ json: { result: 'Genou droit, gonflement.', model: 'claude-haiku-5-5' } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Patients', exact: true }).first().click()
  await page.getByText(/BERGER/i).first().click()
  await page.getByRole('button', { name: 'Bilan ou courrier' }).first().click()
  await page.getByText(/Courrier médecin/i).first().click()
  const zone = page.getByRole('button', { name: /Épaule/i }).first()
  if (await zone.isVisible({ timeout: 2000 }).catch(() => false)) await zone.click()
  await page.getByText(/Fin de prise en charge/i).first().click()
  const field = page.locator('textarea').last()
  await field.fill('Avant.')
  await page.getByTitle('Dicter').last().click()
  await expect(page.getByTitle('Arrêter et transcrire')).toBeVisible()
  await page.waitForTimeout(1000)
  await page.getByTitle('Arrêter et transcrire').click()
  await expect(field).toHaveValue('Avant. euh genou droit qui gonfle')
  await expect(page.getByTitle('Mise au propre de la dictée')).toBeVisible()
  expect(warmed).toHaveLength(2)
  await field.fill('Avant. euh genou droit qui gonfle Ajout.')
  polish()
  await expect(field).toHaveValue('Avant. Genou droit, gonflement. Ajout.')
  await expect(page.getByTitle('Mise au propre de la dictée')).toHaveCount(0)
})
