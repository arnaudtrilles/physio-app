import { computeAge } from '../../utils/age'
import { parseFrDate } from '../../utils/parseFrDate'
import { CW, fileName, INK, M, Page, W, type Praticien } from './layout'

/** Bilans et rapports d'évolution : le texte relu par le praticien, mis en page. */

export interface PainPoint { date: string; value: number }
export interface ReportOptions {
  patient: { nom?: string; prenom?: string; dateNaissance?: string; sexe?: 'masculin' | 'feminin' }
  markdown: string
  title: string
  zone?: string
  praticien?: Praticien
  bilanDate?: string
  /** Douleur relevée au fil du suivi, tracée à partir de deux points. */
  pain?: PainPoint[]
}

const isRow = (l = '') => /^\s*\|(.+)\|\s*$/.test(l)
const isSeparator = (l = '') => /^\s*\|(\s*:?-{3,}:?\s*\|)+\s*$/.test(l)
const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())
export const headingOf = (l: string) => /^###\s+(?:(\d+)[.)]\s*)?(.+)$/.exec(l)
export const isBrief = (title: string) => /^en bref$/i.test(title.trim())

const PILL: Record<string, [typeof INK.good, typeof INK.good]> = {
  amélioration: [INK.good, INK.goodSoft], dégradation: [INK.bad, INK.badSoft], stable: [INK.muted, [238, 240, 239]],
}

function table(p: Page, head: string[], rows: string[][]) {
  const compared = head[0] === 'Mesure'
  const share = compared ? [0.42, 0.17, 0.17, 0.24] : head.length === 4 ? [0.14, 0.22, 0.09, 0.55] : head.map(() => 1 / head.length)
  const widths = share.map(s => s * CW)
  const at = (i: number) => M + widths.slice(0, i).reduce((a, b) => a + b, 0)
  const header = () => {
    head.forEach((h, i) => p.label(h, at(i) + 2.5, p.y + 1, { size: 8.5, bold: true, color: INK.muted }))
    p.y += 3.5
    p.rule(p.y, INK.brand, M, W - M, 0.35)
  }
  p.need(22)
  p.y += 1
  header()
  for (const row of rows) {
    const draw = () => {
      const top = p.y
      let bottom = top
      row.forEach((cell, i) => {
        p.y = top + 5
        const pill = compared && i === 3 ? PILL[cell.toLowerCase()] : undefined
        if (pill) {
          p.style(8.5, true)
          p.box(at(i) + 1, top + 1.4, p.width(cell) + 5, 5.2, pill[1], 2.6)
          p.label(cell, at(i) + 3.5, top + 5, { size: 8.5, bold: true, color: pill[0] })
          p.y += 4.3
        } else p.text(cell || '–', { x: at(i) + 2.5, w: widths[i] - 4, size: 9.2, lh: 4.3, bold: compared && i === 2, flow: false })
        bottom = Math.max(bottom, p.y)
      })
      p.y = bottom - 1.3
      p.rule()
    }
    if (p.height(draw) > p.room) { p.need(999); header() }
    draw()
  }
  p.y += 6
}

function painChart(p: Page, points: (PainPoint & { t: number })[]) {
  const h = 36
  p.keep(() => {
    p.label('Douleur notée à chaque bilan et séance (sur 10)', M, p.y + 1, { size: 8.5, bold: true, color: INK.muted })
    const top = p.y + 7, left = M + 7, right = W - M - 6
    p.y = top + h + 14
    if (p.dry) return
    const [t0, t1] = [points[0].t, points[points.length - 1].t]
    const X = (t: number) => (t1 === t0 ? left : left + ((t - t0) / (t1 - t0)) * (right - left))
    const Y = (v: number) => top + h - (v / 10) * h
    for (const v of [0, 5, 10]) { p.rule(Y(v), INK.line, left, right, 0.2); p.label(String(v), left - 2.5, Y(v) + 1, { size: 7.5, color: INK.muted, align: 'right' }) }
    p.doc.setDrawColor(...INK.brand); p.doc.setLineWidth(0.7)
    points.slice(1).forEach((q, i) => p.doc.line(X(points[i].t), Y(points[i].value), X(q.t), Y(q.value)))
    points.forEach((q, i) => {
      p.doc.setFillColor(...INK.white)
      p.doc.circle(X(q.t), Y(q.value), 1.1, 'FD')
      const ends = i === 0 || i === points.length - 1
      if (ends) p.label(String(q.value).replace('.', ','), X(q.t), Y(q.value) - 2.6, { size: 9.5, bold: true, color: INK.dark, align: 'center' })
    })
    p.label(points[0].date, left, top + h + 5, { size: 7.5, color: INK.muted })
    p.label(points[points.length - 1].date, right, top + h + 5, { size: 7.5, color: INK.muted, align: 'right' })
  })
}

export function buildReport({ patient, markdown, title, zone, praticien = {}, bilanDate, pain = [] }: ReportOptions): { blob: Blob; fileName: string; save: () => void } {
  const p = new Page()
  const name = [patient.prenom, patient.nom].filter(Boolean).join(' ')
  const female = patient.sexe === 'feminin'
  p.letterhead(praticien)
  p.text(title, { size: 20, bold: true, color: INK.dark, lh: 8.5 })
  p.y += 1

  const age = patient.dateNaissance ? computeAge(patient.dateNaissance) : null
  const born = patient.dateNaissance ? new Date(patient.dateNaissance).toLocaleDateString('fr-FR') : ''
  const facts = [
    [female ? 'Patiente' : 'Patient', name],
    [female ? 'Née le' : 'Né le', born && `${born}${age !== null ? ` (${age} ans)` : ''}`],
    ['Zone', zone],
    ['Date', bilanDate || new Date().toLocaleDateString('fr-FR')],
  ].filter(([, v]) => v) as [string, string][]
  const column = (CW - 8) / facts.length
  const strip = () => {
    const top = p.y
    let bottom = top
    facts.forEach(([label, value], i) => {
      const x = M + 5 + i * column
      p.label(label, x, top + 1, { size: 8, color: INK.muted })
      p.y = top + 5.8
      p.text(value, { x, w: column - 3, size: 9.8, bold: true, lh: 4.5, flow: false })
      bottom = Math.max(bottom, p.y)
    })
    p.y = bottom
  }
  p.box(M, p.y - 4.5, CW, p.height(strip) + 5, INK.soft)
  strip()
  p.y += 8

  const points = pain.map(q => ({ ...q, t: parseFrDate(q.date) })).filter(q => q.t > 0 && q.value >= 0 && q.value <= 10).sort((a, b) => a.t - b.t)
  const lines = markdown.split('\n')
  const titles = lines.map(l => headingOf(l)?.[2] ?? '')
  const host = titles.find(t => /^mesures comparées/i.test(t)) ?? titles.find(t => /^évolution/i.test(t))
  let section = ''
  const closeSection = () => { if (section && section === host && points.length > 1) painChart(p, points) }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trimEnd()
    const heading = headingOf(line)
    if (heading) {
      closeSection()
      section = heading[2]
      if (isBrief(section)) {
        const body: string[] = []
        while (i + 1 < lines.length && !lines[i + 1].startsWith('#')) { const l = lines[++i].trim(); if (l) body.push(l.replace(/^- /, '')) }
        const draw = () => {
          p.label('En bref', M + 6, p.y + 1, { size: 9, bold: true, color: INK.brand })
          p.y += 6.5
          for (const b of body) p.text(b, { x: M + 6, w: CW - 12, size: 10.8, lh: 5.4, color: INK.dark, flow: false })
        }
        const h = p.height(draw)
        p.need(h + 6)
        p.box(M, p.y - 5, CW, h + 6, INK.white, 2.5, INK.brand)
        draw()
        p.y += 7
        continue
      }
      p.need(20)
      p.y += 3
      p.text(heading[1] ? `${heading[1]}. ${section}` : section, { size: 12, bold: true, color: INK.brand, lh: 6.2 })
      p.y += 0.6
      continue
    }
    if (isRow(line) && isSeparator(lines[i + 1])) {
      const rows: string[][] = []
      let j = i + 2
      while (isRow(lines[j])) rows.push(cells(lines[j++]))
      table(p, cells(line), rows)
      i = j - 1
      continue
    }
    if (!line.trim()) { p.y += 1.8; continue }
    if (/^\s*(#{1,2}(\s|$)|(-{3,}|\*{3,}|_{3,})\s*$)/.test(line)) continue
    const sub = /^\*\*([^*]+?)\s*:?\s*\*\*\s*:?$/.exec(line.trim())
    if (sub) { p.need(12); p.y += 0.8; p.text(sub[1], { size: 10, bold: true, color: INK.dark }); continue }
    const bullet = /^\s*[-•]\s+(.*)$/.exec(line)
    if (bullet) {
      p.need(5)
      if (!p.dry) { p.doc.setFillColor(...INK.brand); p.doc.circle(M + 2, p.y - 1.2, 0.65, 'F') }
      p.text(bullet[1], { x: M + 5.5, w: CW - 5.5 })
      p.y += 0.7
      continue
    }
    p.text(line)
    p.y += 0.8
  }
  closeSection()
  p.signature(praticien)
  p.finish([title, name].filter(Boolean).join(', '))
  const file = fileName(title, patient.nom || 'Anonyme', patient.prenom, new Date().toISOString().slice(0, 10))
  return { blob: p.doc.output('blob') as Blob, fileName: file, save: () => p.doc.save(file) }
}
