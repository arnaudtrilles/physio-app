import { expect, test } from '@playwright/test'

test('les anneaux tournent et annoncent chaque étape pendant la rédaction', async ({ page }) => {
  // Flux piloté par le test : chaque ligne n'arrive que lorsqu'il l'envoie.
  await page.addInitScript(() => {
    localStorage.setItem('physio_tutorial_done', 'true')
    sessionStorage.setItem('splash_ts', Date.now().toString())
    localStorage.setItem('physio_profile', JSON.stringify({ nom: 'KINE', prenom: 'Test', profession: 'Kinésithérapeute', photo: null, plan: 'pro' }))
    const real = window.fetch.bind(window)
    window.fetch = (input, init) => {
      if (!String(input).endsWith('/api/claude')) return real(input, init)
      const body = new ReadableStream({ start(c) {
        Object.assign(window, { push: (o: object) => c.enqueue(new TextEncoder().encode(`${JSON.stringify(o)}\n`)), finish: () => c.close() })
      } })
      return Promise.resolve(new Response(body, { headers: { 'content-type': 'application/x-ndjson' } }))
    }
  })
  const push = (o: object) => page.evaluate(x => (window as unknown as { push: (o: object) => void }).push(x), o)
  await page.goto('/')
  await page.getByRole('button', { name: 'Patients', exact: true }).first().click()
  await page.getByText(/BERGER/i).first().click()
  await page.getByRole('button', { name: 'Bilan ou courrier' }).first().click()
  await page.getByText(/Courrier médecin/i).first().click()
  const zone = page.getByRole('button', { name: /Épaule/i }).first()
  if (await zone.isVisible({ timeout: 2000 }).catch(() => false)) await zone.click()
  await page.getByText(/Fin de prise en charge/i).first().click()
  await page.getByRole('button', { name: /Confectionner le courrier/i }).click()
  const button = page.locator('.letter-bar .ui-btn.primary')
  await expect(button.locator('.knode-rings')).toBeVisible()
  await expect(button).toContainText('Lit le dossier')
  // Une seule attente à l'écran : celle du bouton.
  await expect(page.locator('.ai-activity')).toHaveCount(0)
  await push({ step: 'prepare' })
  await expect(button).toContainText('Organise les faits')
  await push({ delta: '### 1. Anamnèse\nDébut' })
  await expect(button).toContainText('Rédige : Anamnèse')
  const text = 'Bonjour Docteur,\n\nBien cordialement,'
  await push({ status: 200, result: text, model: 'claude-sonnet-5-6' })
  await page.evaluate(() => (window as unknown as { finish: () => void }).finish())
  await expect(page.getByRole('button', { name: 'Télécharger le PDF' })).toBeVisible()
  await expect(page.locator('.knode-rings')).toHaveCount(0)
})
