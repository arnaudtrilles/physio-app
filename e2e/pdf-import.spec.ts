import { test, expect } from '@playwright/test'
import { jsPDF } from 'jspdf'

// L'import d'ordonnances et de comptes rendus PDF repose sur pdfjs et son worker.
test('un PDF importé devient une image par page', async ({ page }) => {
  const doc = new jsPDF()
  doc.text('Page 1', 20, 20)
  doc.addPage().text('Page 2', 20, 20)
  await page.goto('/')
  const images = await page.evaluate(async (dataUrl) => {
    const path = '/src/utils/pdfToImages.ts'
    const { pdfToImages } = await import(path)
    return await pdfToImages(dataUrl) as string[]
  }, doc.output('datauristring'))
  expect(images).toHaveLength(2)
  for (const img of images) expect(img.length).toBeGreaterThan(5_000)
})
