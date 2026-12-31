import { test, expect, type Page } from '@playwright/test'

const APP = 'http://localhost:4174'
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
const user = { id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', role: 'authenticated', email: 't@example.com', app_metadata: {}, user_metadata: { nom: 'MOREAU', prenom: 'Claire' } }

/** Appareil vide, comme après une déconnexion : seule la base en ligne connaît le profil. */
async function signIn(page: Page, practitioner: object | 'erreur') {
  await page.route('https://example.supabase.co/**', async route => {
    const url = route.request().url()
    const single = route.request().headers()['accept']?.includes('vnd.pgrst.object')
    if (url.includes('/auth/v1/token')) {
      const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
      const exp = Math.floor(Date.now() / 1000) + 3600
      return route.fulfill({ headers: CORS, json: { access_token: `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: user.id, exp, role: 'authenticated' })}.x`, refresh_token: 'r', expires_in: 3600, expires_at: exp, token_type: 'bearer', user } })
    }
    if (url.includes('/auth/v1/user')) return route.fulfill({ headers: CORS, json: user })
    if (url.includes('/practitioners')) {
      await new Promise(r => setTimeout(r, 1500))
      if (practitioner === 'erreur') return route.fulfill({ status: 500, headers: CORS, json: { message: 'panne' } })
      return route.fulfill({ headers: CORS, json: single ? practitioner : [practitioner] })
    }
    return route.fulfill({ headers: CORS, json: single ? null : [] })
  })
  await page.goto(APP)
  await page.getByLabel('Adresse e-mail').fill('t@example.com')
  await page.getByLabel('Mot de passe').fill('motdepasse1')
  await page.getByRole('button', { name: 'Se connecter' }).click()
}

test('se reconnecter mène à l’accueil, sans ressaisir son profil', async ({ page }) => {
  await signIn(page, { id: user.id, nom: 'MOREAU', prenom: 'Claire', profession: 'Physiothérapeute' })
  await expect(page.getByText('Nous récupérons vos dossiers')).toBeVisible()
  await expect(page.getByRole('heading', { name: /Bienvenue/ })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /Bonjour Claire/ })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('un nouveau compte passe une seule fois par la création du profil', async ({ page }) => {
  await signIn(page, { id: user.id, nom: '', prenom: '' })
  await expect(page.getByRole('heading', { name: 'Bienvenue' })).toBeVisible()
  await expect(page.getByLabel('Nom', { exact: true })).toHaveValue('MOREAU')
})

test('si le profil ne peut pas être récupéré, l’app le dit au lieu de le redemander', async ({ page }) => {
  await signIn(page, 'erreur')
  await expect(page.getByText('Vos dossiers n’ont pas pu être récupérés')).toBeVisible()
})
