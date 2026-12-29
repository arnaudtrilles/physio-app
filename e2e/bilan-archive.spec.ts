import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { strFromU8, unzipSync } from 'fflate'

const base = { nom: 'LE GOFF', prenom: 'Éric', dateNaissance: '01/01/1980', bilanType: 'genou', zone: 'Genou Droit' }
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
const DB = [
  {
    ...base, id: 1, dateBilan: '07/05/2026', zoneCount: 1, status: 'complet', evn: 6, notes: 'NOTE-LIBRE',
    bilanData: {
      douleur: { evnPire: '7', nocturne: 'non', bodyChart: PIXEL, debutSymptomes: 'Texte long '.repeat(400) + 'FIN-DU-TEXTE' },
      testsLigamentaires: { lachman: '{"status":"-","details":"TEST-NEGATIF"}' },
    },
  },
  { ...base, id: 2, dateBilan: '08/05/2026', zoneCount: 1, status: 'incomplet', archivedAt: '2026-06-01T00:00:00Z' },
]
const FOLLOW_UPS = [
  { ...base, id: 1, patientKey: 'LE GOFF Éric', dateBilan: '01/06/2026', data: { synthese: { bilanEvolution: 'EVOLUTION-SAISIE' } } },
  { ...base, id: 3, patientKey: 'LE GOFF Éric', dateBilan: '01/07/2026', type: 'sortie', data: { resumePEC: 'RESUME-SORTIE' } },
]

test('exporte tous les bilans en PDF, rangés par patient', async ({ page }) => {
  await page.addInitScript(([db, interm]) => {
    localStorage.setItem('physio_tutorial_done', 'true')
    sessionStorage.setItem('splash_ts', Date.now().toString())
    localStorage.setItem('physio_db', JSON.stringify(db))
    localStorage.setItem('physio_intermediaires_db', JSON.stringify(interm))
    localStorage.setItem('physio_profile', JSON.stringify({ nom: 'TEST', prenom: 'Kiné', plan: 'pro' }))
  }, [DB, FOLLOW_UPS])
  await page.goto('/')
  await page.getByRole('button', { name: /Réglages|Paramètres/i }).first().click()
  await page.getByText('Profil', { exact: true }).first().click()
  await page.getByRole('button', { name: 'Exporter tous les bilans (PDF)' }).click()
  await expect(page.getByText('4 bilans prêts.')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Enregistrer le fichier (.zip)' }).click()
  const files = unzipSync(readFileSync(await (await download).path()))
  expect(Object.keys(files).sort()).toEqual([
    'LE_GOFF_Éric_01-01-1980/2026-05-07_Bilan_initial_Genou_Droit_1.pdf',
    'LE_GOFF_Éric_01-01-1980/2026-05-08_Bilan_initial_Genou_Droit_2.pdf',
    'LE_GOFF_Éric_01-01-1980/2026-06-01_Bilan_intermediaire_Genou_Droit_1.pdf',
    'LE_GOFF_Éric_01-01-1980/2026-07-01_Bilan_de_sortie_Genou_Droit_3.pdf',
  ])
  for (const pdf of Object.values(files)) expect(strFromU8(pdf.slice(0, 5))).toBe('%PDF-')
  if (process.env.ARCHIVE_OUT) await (await download).saveAs(process.env.ARCHIVE_OUT)
})
