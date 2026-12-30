import { test, expect } from '@playwright/test'

const APP = 'http://localhost:4174'
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
const user = { id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', role: 'authenticated', email: 't@example.com', app_metadata: {}, user_metadata: {} }

test('le lien reçu par email permet de changer de mot de passe, même à la première visite', async ({ page, context }) => {
  const sent: unknown[] = []
  await context.route('https://example.supabase.co/**', route => {
    const request = route.request()
    if (request.method() === 'PUT') sent.push(request.postDataJSON())
    return route.fulfill({ status: 200, headers: CORS, json: request.url().includes('/auth/v1/user') ? user : [] })
  })
  const exp = Math.floor(Date.now() / 1000) + 3600
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const token = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: user.id, exp, role: 'authenticated' })}.x`
  await page.goto(`${APP}/#access_token=${token}&refresh_token=r&expires_in=3600&expires_at=${exp}&token_type=bearer&type=recovery`)

  // L'installation du mode hors ligne rechargeait la page et perdait le formulaire.
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await page.waitForTimeout(1000)
  const fields = page.locator('input[type=password]')
  await fields.nth(0).fill('motdepasse1')
  await fields.nth(1).fill('motdepasse1')
  await page.getByRole('button', { name: 'Confirmer le mot de passe' }).click()
  await expect(page.getByText('Mot de passe mis à jour')).toBeVisible()
  expect(sent).toEqual([expect.objectContaining({ password: 'motdepasse1' })])
})

test('un lien expiré est expliqué', async ({ page }) => {
  await page.goto(`${APP}/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid`)
  await expect(page.getByText('Ce lien a expiré ou a déjà été utilisé')).toBeVisible()
})
