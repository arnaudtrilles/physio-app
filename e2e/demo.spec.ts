import { test, expect } from '@playwright/test'

test('remplacer ses patients par les dossiers de démonstration', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('physio_tutorial_done', 'true')
    sessionStorage.setItem('splash_ts', Date.now().toString())
    localStorage.setItem('physio_db', JSON.stringify([{ id: 1, nom: 'ANCIEN', prenom: 'Patient', dateBilan: '07/05/2026', zone: 'Genou Droit', bilanType: 'genou', status: 'complet', bilanData: {} }]))
    localStorage.setItem('physio_profile', JSON.stringify({ nom: 'TEST', prenom: 'Kiné', plan: 'pro' }))
  })
  await page.goto('/')
  const load = async (warning: string) => {
    await page.getByRole('button', { name: /Paramètres/ }).first().click()
    await page.getByRole('button', { name: /Patients de démonstration/ }).click()
    await expect(page.getByRole('alertdialog')).toContainText(warning)
    await page.getByRole('button', { name: 'Tout remplacer' }).click()
  }
  const list = page.getByRole('region', { name: 'Liste des patients' })
  await load('Votre patient actuel sera supprimé définitivement')
  await expect(list.getByText('10 patients', { exact: true })).toBeVisible()
  await expect(list.getByText(/ANCIEN/)).toHaveCount(0)

  // Un second chargement repart à zéro, sans doublon.
  await load('Vos 10 patients actuels seront supprimés')
  await expect(list.getByText('10 patients', { exact: true })).toBeVisible()

  await list.getByRole('button', { name: /LEROUX Pascal/ }).click()
  const record = page.getByRole('region', { name: 'Dossier du patient' })
  await expect(record.getByText(/12 séances · 3 bilans/)).toBeVisible()
  const edit = async (title: RegExp) => {
    await record.getByRole('button', { name: title }).first().click()
    await page.getByRole('button', { name: 'Plus', exact: true }).first().click()
    await page.getByRole('button', { name: /^Modifier/ }).last().click()
  }
  await edit(/^Bilan de sortie/)
  await expect(page.getByText('Initial : 46')).toContainText('amélioration')
  await expect(page.getByText('NaN')).toHaveCount(0)
  await page.getByRole('button', { name: 'Enregistrer le bilan de sortie' }).click()

  // Les objectifs d'une épaule restent séparés quand on rouvre le bilan.
  await record.getByRole('button', { name: /^Voir les \d+ plus anciens/ }).click()
  await edit(/^Bilan (initial|n°1)/)
  await page.getByRole('button', { name: /Contrat/ }).click()
  await expect(page.getByText('Dormir sans réveil', { exact: true })).toHaveCount(1)
})
