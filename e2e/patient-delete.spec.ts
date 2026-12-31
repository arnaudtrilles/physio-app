import { test, expect } from '@playwright/test'

const base = { dateNaissance: '01/01/1980', bilanType: 'genou', zone: 'Genou Droit', zoneCount: 1, status: 'complet', evn: 6, sexe: 'masculin', bilanData: { douleur: { evnPire: '7' } } }
const DB = [
  { ...base, id: 1, nom: 'LE GOFF', prenom: 'Éric', dateBilan: '07/05/2026' },
  { ...base, id: 2, nom: 'MARTIN', prenom: 'Luc', dateBilan: '08/05/2026' },
]

test('archiver, restaurer puis supprimer un patient', async ({ page }) => {
  await page.addInitScript(db => {
    localStorage.setItem('physio_tutorial_done', 'true')
    sessionStorage.setItem('splash_ts', Date.now().toString())
    if (!localStorage.getItem('seeded')) localStorage.setItem('physio_db', JSON.stringify(db))
    localStorage.setItem('seeded', '1')
    localStorage.setItem('physio_profile', JSON.stringify({ nom: 'TEST', prenom: 'Kiné', plan: 'pro' }))
  }, DB)
  await page.goto('/')
  await expect(page).toHaveTitle('Knode')
  await page.getByRole('button', { name: 'Patients', exact: true }).first().click()
  const list = page.getByRole('region', { name: 'Liste des patients' })
  const row = list.getByRole('button', { name: /LE GOFF Éric/ })

  const openMenu = async () => {
    await row.click()
    await page.getByRole('region', { name: 'Dossier du patient' }).getByRole('button', { name: "Options du dossier" }).first().click()
  }
  await openMenu()
  await page.getByRole('button', { name: /Archiver le patient/ }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Archiver' }).click()
  await expect(list.getByText('1 patient', { exact: true })).toBeVisible()
  await list.getByRole('button', { name: 'Patients archivés (1)' }).click()
  await list.getByRole('button', { name: 'Restaurer LE GOFF Éric' }).click()
  await expect(list.getByText('2 patients', { exact: true })).toBeVisible()

  await openMenu()
  await page.getByRole('button', { name: /Supprimer définitivement/ }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog.getByRole('button', { name: 'Supprimer' })).toBeDisabled()
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT })
  await dialog.getByRole('checkbox').check()
  await dialog.getByRole('button', { name: 'Supprimer' }).click()
  await expect(row).toHaveCount(0)
  await page.waitForTimeout(500)
  await page.reload()
  await page.getByRole('button', { name: 'Patients', exact: true }).first().click()
  await expect(list.getByText('1 patient', { exact: true })).toBeVisible()
  await expect(list.getByText('LE GOFF Éric')).toHaveCount(0)
})
