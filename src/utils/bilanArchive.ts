import { jsPDF } from 'jspdf'
import { zip, type AsyncZippable } from 'fflate'
import { composeBodyChart, BODY_CHART_H, BODY_CHART_W } from '../components/BodyDrawing'
import type { BilanIntermediaireRecord, BilanRecord } from '../types'
import { archiveFollowUp, archiveInitial, archivePath, type ArchivedBilan, type BilanKind } from './bilanContent'
import { sanitize } from './pdfGenerator'

const TITLES: Record<BilanKind, string> = {
  initial: 'BILAN INITIAL', intermediaire: 'BILAN INTERMÉDIAIRE', sortie: 'BILAN DE SORTIE',
}
const LEFT = 18
const WIDTH = 174
const BOTTOM = 280
const LINE = 4.6

async function renderBilan(b: ArchivedBilan): Promise<Uint8Array> {
  const doc = new jsPDF({ compress: true })
  let y = 20
  const room = (need: number) => { if (y + need > BOTTOM) { doc.addPage(); y = 20 } }
  const font = (weight: 'bold' | 'normal', size: number) => { doc.setFont('helvetica', weight); doc.setFontSize(size) }
  const write = (value: string, x: number, width: number) => {
    for (const line of doc.splitTextToSize(sanitize(value), width) as string[]) {
      room(LINE)
      doc.text(line, x, y)
      y += LINE
    }
  }

  doc.setTextColor(30, 58, 138)
  font('bold', 16)
  doc.text(TITLES[b.kind] + (b.incomplete ? ' (INCOMPLET)' : ''), LEFT, y)
  y += 8
  doc.setTextColor(31, 41, 55)
  font('bold', 12)
  write(`${b.nom?.toUpperCase() || 'ANONYME'} ${b.prenom ?? ''}`, LEFT, WIDTH)
  font('normal', 9.5)
  if (b.dateNaissance) write(`${b.sexe === 'feminin' ? 'Née' : b.sexe === 'masculin' ? 'Né' : 'Né(e)'} le ${b.dateNaissance}`, LEFT, WIDTH)
  write(`Bilan du ${b.date || 'date inconnue'}${b.zone ? ` - ${b.zone}` : ''}`, LEFT, WIDTH)
  y += 2

  if (b.bodyChart) {
    const image = await composeBodyChart(b.bodyChart)
    if (image) {
      const width = 110
      const height = width * BODY_CHART_H / BODY_CHART_W
      room(height + 4)
      doc.addImage(image, 'PNG', LEFT + (WIDTH - width) / 2, y, width, height, undefined, 'FAST')
      y += height + 4
    }
  }

  for (const section of b.sections) {
    room(16)
    y += 4
    doc.setTextColor(30, 58, 138)
    font('bold', 11)
    doc.text(sanitize(section.title), LEFT, y)
    doc.setDrawColor(229, 231, 235)
    doc.line(LEFT, y + 1.5, LEFT + WIDTH, y + 1.5)
    doc.setTextColor(31, 41, 55)
    y += 7
    for (const { label, value } of section.fields) {
      if (label) {
        font('bold', 9)
        const heading = `${sanitize(label)} : `
        const headingWidth = doc.getTextWidth(heading)
        // Valeur courte sur la même ligne, texte long en dessous sur toute la largeur.
        font('normal', 9)
        const fits = headingWidth + doc.getTextWidth(sanitize(value)) < WIDTH && !value.includes('\n')
        room(fits ? LINE : LINE * 2)
        font('bold', 9)
        doc.text(heading, LEFT, y)
        font('normal', 9)
        if (fits) { doc.text(sanitize(value), LEFT + headingWidth, y); y += LINE } else { y += LINE; write(value, LEFT + 4, WIDTH - 4) }
      } else {
        font('normal', 9)
        write(value, LEFT, WIDTH)
      }
    }
  }
  if (b.sections.length === 0) { font('normal', 9.5); y += 4; write('Aucune donnée saisie dans ce bilan.', LEFT, WIDTH) }

  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    font('normal', 7)
    doc.setTextColor(107, 114, 128)
    doc.text(`Document confidentiel - données de santé    Page ${p}/${pages}`, LEFT, 291)
  }
  return new Uint8Array(doc.output('arraybuffer'))
}

export interface BilanArchive {
  file: File
  count: number
  /** Bilans dont le PDF n'a pas pu être créé. */
  failed: string[]
}

/** Tous les bilans de l'appareil, un PDF chacun, dans une archive ZIP. Rien ne sort de l'appareil. */
export async function buildBilanArchive(
  bilans: BilanRecord[], followUps: BilanIntermediaireRecord[], onProgress: (done: number, total: number) => void,
): Promise<BilanArchive> {
  const all = [...bilans.map(b => () => archiveInitial(b)), ...followUps.map(b => () => archiveFollowUp(b))]
  const records = [...bilans, ...followUps]
  const files: AsyncZippable = {}
  const failed: string[] = []
  for (const [i, prepare] of all.entries()) {
    try {
      const bilan = prepare()
      const pdf = await renderBilan(bilan)
      let path = archivePath(bilan)
      for (let n = 2; path in files; n++) path = archivePath(bilan).replace(/\.pdf$/, `_(${n}).pdf`)
      files[path] = [pdf, { level: 0 }]
    } catch (err) {
      // Message seul : l'erreur peut contenir des données du patient.
      console.error('[archive] bilan non exporté :', err instanceof Error ? err.name : 'erreur')
      failed.push(`${records[i].nom} ${records[i].prenom} (${records[i].dateBilan})`)
    }
    onProgress(i + 1, all.length)
    await new Promise(resolve => setTimeout(resolve))
  }
  const data = await new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) =>
    zip(files, (err, out) => (err ? reject(err) : resolve(out as Uint8Array<ArrayBuffer>))))
  const name = `Bilans_patients_${new Date().toISOString().slice(0, 10)}.zip`
  return { file: new File([data], name, { type: 'application/zip' }), count: Object.keys(files).length, failed }
}
