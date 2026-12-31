import { test, expect, type Page } from '@playwright/test'

// Purge hors-DM : le champ mort `analyseIA` des bilans hérités doit disparaître
// d'IndexedDB au démarrage, sans toucher au reste du bilan ni aux analyses
// légitimes des bilans intermédiaires et des notes de séance.
const PATIENT = { nom: 'TESTPURGE', prenom: 'Patient', dateNaissance: '01/01/1980' }
const CLEAN_BILAN = {
  ...PATIENT, id: 1, dateBilan: '07/05/2026', zoneCount: 1, evn: 5, zone: 'Genou Droit',
  bilanType: 'genou', status: 'complet', sexe: 'masculin', notes: 'à conserver',
}
const LEGACY_BILAN = { ...CLEAN_BILAN, analyseIA: { diagnostic: 'hérité' } }
const INTERMEDIAIRE = { ...PATIENT, id: 2, patientKey: 'TESTPURGE Patient', dateBilan: '08/05/2026', analyseIA: { noteDiagnostique: { titre: 't', description: 'd', evolution: 'e' } } }
const NOTE = { ...PATIENT, id: 3, patientKey: 'TESTPURGE Patient', dateSeance: '09/05/2026', numSeance: '1', data: {}, analyseIA: { resume: 'r', evolution: 'e', vigilance: [], focus: 'f', conseil: 'c' } }

function readStore(page: Page, key: string) {
  return page.evaluate((k) => new Promise<unknown>((resolve, reject) => {
    const open = indexedDB.open('physio_app', 1)
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const req = db.transaction('kv', 'readonly').objectStore('kv').get(k)
      req.onsuccess = () => { db.close(); resolve(req.result) }
      req.onerror = () => { db.close(); reject(req.error) }
    }
  }), key)
}

function writeStore(page: Page, key: string, value: unknown) {
  return page.evaluate(([k, v]) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('physio_app', 1)
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('kv', 'readwrite')
      tx.objectStore('kv').put(v, k as string)
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onerror = () => { db.close(); reject(tx.error) }
    }
  }), [key, value] as const)
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('physio_tutorial_done', 'true')
    sessionStorage.setItem('splash_ts', Date.now().toString())
  })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Patients', exact: true }).first()).toBeVisible()
})

test('purge analyseIA des bilans au démarrage, et rien d\'autre', async ({ page }) => {
  await writeStore(page, 'physio_db', [LEGACY_BILAN])
  await writeStore(page, 'physio_intermediaires_db', [INTERMEDIAIRE])
  await writeStore(page, 'physio_notes_seance_db', [NOTE])
  expect(await readStore(page, 'physio_db')).toEqual([LEGACY_BILAN])

  await page.reload()

  await expect.poll(() => readStore(page, 'physio_db')).toEqual([CLEAN_BILAN])
  expect(await readStore(page, 'physio_intermediaires_db')).toEqual([INTERMEDIAIRE])
  expect(await readStore(page, 'physio_notes_seance_db')).toEqual([NOTE])
})
