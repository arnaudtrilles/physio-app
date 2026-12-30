import { test, expect, type Page } from '@playwright/test'

const recordings = (page: Page) => page.evaluate(() => new Promise<string[]>((resolve, reject) => {
  const open = indexedDB.open('physio_vocal')
  open.onerror = () => reject(open.error)
  open.onsuccess = () => {
    const keys = open.result.transaction('recoveries').objectStore('recoveries').getAllKeys()
    keys.onsuccess = () => { open.result.close(); resolve(keys.result as string[]) }
  }
}))

test('supprime au démarrage les enregistrements de plus de 30 jours, garde les récents', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => recordings(page).catch(() => null)).toEqual([])
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('physio_vocal')
    open.onsuccess = () => {
      const tx = open.result.transaction('recoveries', 'readwrite')
      for (const [id, days] of [['ancien', 31], ['recent', 29]] as const) {
        tx.objectStore('recoveries').put({ id, patientKey: 'p', status: 'error', chunks: [], updatedAt: new Date(Date.now() - days * 86_400_000).toISOString() })
      }
      tx.oncomplete = () => { open.result.close(); resolve() }
      tx.onerror = () => reject(tx.error)
    }
  }))
  await page.reload()
  await expect.poll(() => recordings(page)).toEqual(['recent'])
})
