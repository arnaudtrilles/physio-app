import { jsPDF } from 'jspdf'
import { sanitize } from '../../utils/pdfText'

/** Mise en page commune à tous les documents : une police, une palette, une grille. */

export interface Praticien {
  nom?: string
  prenom?: string
  profession?: string
  specialisationsLibelle?: string
  rcc?: string
  adresse?: string
  adresseComplement?: string
  codePostal?: string
  ville?: string
  telephone?: string
  email?: string
  signatureImage?: string | null
}

type RGB = [number, number, number]
export const INK: Record<'brand' | 'dark' | 'soft' | 'text' | 'muted' | 'line' | 'good' | 'goodSoft' | 'bad' | 'badSoft' | 'warm' | 'warmSoft' | 'white', RGB> = {
  brand: [31, 107, 85], dark: [22, 59, 48], soft: [238, 245, 241], text: [33, 42, 38], muted: [102, 115, 109], line: [219, 227, 222],
  good: [31, 107, 85], goodSoft: [224, 240, 232], bad: [172, 52, 40], badSoft: [251, 232, 228], warm: [133, 84, 20], warmSoft: [253, 244, 228], white: [255, 255, 255],
}

export const W = 210
export const H = 297
export const M = 20
export const CW = W - 2 * M
const TOP = 24
const BOTTOM = H - 21

let fonts: { regular: string; bold: string } | null = null
/** À attendre avant de créer un document. Sans la police (hors ligne), Helvetica prend le relais. */
export async function loadDocumentFonts(): Promise<void> {
  if (fonts) return
  try { fonts = await import('./figtree') } catch { /* Helvetica */ }
}

interface Word { text: string; bold: boolean; glue: boolean }

export class Page {
  readonly doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  y = TOP
  /** Mesure sans dessiner : sert à savoir si un bloc tient sur la page. */
  dry = false
  private family = 'helvetica'
  private glyphs: Record<number, number> | null = null

  constructor() {
    if (!fonts) return
    this.doc.addFileToVFS('Figtree.ttf', fonts.regular)
    this.doc.addFont('Figtree.ttf', 'Figtree', 'normal')
    this.doc.addFileToVFS('Figtree-SemiBold.ttf', fonts.bold)
    this.doc.addFont('Figtree-SemiBold.ttf', 'Figtree', 'bold')
    this.family = 'Figtree'
    this.doc.setFont('Figtree', 'normal')
    const meta = (this.doc.getFont() as unknown as { metadata?: { cmap?: { unicode?: { codeMap?: Record<number, number> } } } }).metadata
    this.glyphs = meta?.cmap?.unicode?.codeMap ?? null
  }

  /** Typographie française, et aucun caractère que la police ne sait pas dessiner. */
  clean(text: string): string {
    const t = String(text ?? '').replace(/[\u200B-\u200D\uFEFF\u202F]/g, m => (m === '\u202F' ? '\u00A0' : ''))
      .replace(/ ([:;?!»%])/g, '\u00A0$1').replace(/« /g, '«\u00A0').replace(/(\d) (?=(?:s|sec|min|h|mm|cm|m|kg|ans|jours|semaines|mois|séances?)\b)/g, '$1\u00A0')
    if (!this.glyphs) return sanitize(t)
    const ok = (c: string) => this.glyphs![c.codePointAt(0)!] !== undefined || c === ' ' || c === '\u00A0'
    return [...t.replace(/'/g, '’').replace(/\u2011/g, '-')].map(c => (ok(c) ? c : ok(sanitize(c)) || sanitize(c).length > 1 ? sanitize(c) : c.normalize('NFD').replace(/[\u0300-\u036F]/g, '').replace(/./gu, x => (ok(x) ? x : '')))).join('')
  }

  style(size: number, bold = false, color: RGB = INK.text) {
    this.doc.setFont(this.family, bold ? 'bold' : 'normal')
    this.doc.setFontSize(size)
    this.doc.setTextColor(...color)
  }

  width(text: string) { return this.doc.getTextWidth(text.replace(/\u00A0/g, ' ')) }

  /** Découpe en lignes un texte où **…** est en gras. */
  private lines(text: string, size: number, maxW: number, allBold: boolean): { words: Word[] }[] {
    const words: Word[] = []
    this.clean(text).split('**').forEach((part, i) => {
      part.split(/( +)/).forEach((w, j) => {
        if (!w || /^ +$/.test(w)) return
        words.push({ text: w, bold: allBold || i % 2 === 1, glue: j === 0 && i > 0 && words.length > 0 })
      })
      if (/ $/.test(part)) words.push({ text: '', bold: false, glue: true })
    })
    const out: { words: Word[] }[] = [{ words: [] }]
    let x = 0
    this.style(size, false)
    const space = this.width(' ')
    let afterSpace = true
    for (const w of words) {
      if (!w.text) { afterSpace = true; continue }
      this.style(size, w.bold)
      const ww = this.width(w.text)
      const glued = w.glue && !afterSpace
      const gap = x === 0 || glued ? 0 : space
      if (x > 0 && !glued && x + gap + ww > maxW) { out.push({ words: [{ ...w, glue: true }] }); x = ww }
      else { out[out.length - 1].words.push({ ...w, glue: x === 0 || glued }); x += gap + ww }
      afterSpace = false
    }
    return out
  }

  /** Écrit un paragraphe et avance. `flow` : peut continuer sur la page suivante. */
  text(text: string, { x = M, w = CW, size = 10, lh = 5, bold = false, color = INK.text, align = 'left' as 'left' | 'right' | 'center', flow = true } = {}) {
    const lines = this.lines(text, size, w, bold)
    lines.forEach((line, i) => {
      // Jamais une première ligne seule en bas de page.
      if (flow) this.need(i === 0 && lines.length > 1 ? 2 * lh : lh)
      if (!this.dry) {
        this.style(size)
        const space = this.width(' ')
        const total = line.words.reduce((s, word) => { this.style(size, word.bold); return s + (word.glue ? 0 : space) + this.width(word.text) }, 0)
        let cx = align === 'right' ? x + w - total : align === 'center' ? x + (w - total) / 2 : x
        // Un seul appel par suite de même graisse : le texte du PDF reste lisible et copiable.
        let run = '', runBold = false
        const flush = () => { if (!run) return; this.style(size, runBold, color); this.doc.text(run, cx, this.y); cx += this.width(run); run = '' }
        for (const word of line.words) {
          const piece = (word.glue ? '' : ' ') + word.text.replace(/\u00A0/g, ' ')
          if (run && word.bold !== runBold) flush()
          runBold = word.bold
          run += piece
        }
        flush()
      }
      this.y += lh
    })
  }

  /** Une ligne courte, sans avancer. */
  label(text: string, x: number, y: number, { size = 9, bold = false, color = INK.text, align = 'left' as 'left' | 'right' | 'center' } = {}) {
    if (this.dry) return
    this.style(size, bold, color)
    this.doc.text(this.clean(text).replace(/\u00A0/g, ' '), x, y, { align })
  }

  box(x: number, y: number, w: number, h: number, fill: RGB, r = 2.5, stroke?: RGB) {
    if (this.dry) return
    this.doc.setFillColor(...fill)
    if (stroke) { this.doc.setDrawColor(...stroke); this.doc.setLineWidth(0.25) }
    this.doc.roundedRect(x, y, w, h, r, r, stroke ? 'FD' : 'F')
  }

  rule(y = this.y, color: RGB = INK.line, x1 = M, x2 = W - M, width = 0.25) {
    if (this.dry) return
    this.doc.setDrawColor(...color)
    this.doc.setLineWidth(width)
    this.doc.line(x1, y, x2, y)
  }

  get room() { return BOTTOM - this.y }

  need(h: number) {
    if (this.dry || this.y + h <= BOTTOM + 1) return
    this.doc.addPage()
    this.y = TOP
  }

  height(draw: () => void): number {
    const y = this.y
    this.dry = true
    draw()
    const h = this.y - y
    this.dry = false
    this.y = y
    return h
  }

  /** Garde un bloc entier sur une page, s'il peut y tenir. */
  keep(draw: () => void, before = 0) {
    const h = this.height(draw) + before
    if (h <= BOTTOM - TOP) this.need(h)
    draw()
  }

  letterhead(p: Praticien = {}) {
    const top = 20
    const name = [p.prenom, p.nom].filter(Boolean).join(' ')
    if (!name && !p.profession) { this.y = top; return }
    this.y = top
    if (name) this.text(name, { size: 14, bold: true, color: INK.dark, w: 92, lh: 5.8 })
    if (p.profession) this.text(p.profession, { size: 9.5, color: INK.brand, w: 92, lh: 4.6 })
    if (p.specialisationsLibelle) this.text(p.specialisationsLibelle, { size: 8.5, color: INK.muted, w: 92, lh: 4 })
    const left = this.y
    this.y = top - 1
    const contact = [[p.adresse, p.adresseComplement].filter(Boolean).join(', '), [p.codePostal, p.ville].filter(Boolean).join(' '), p.telephone, p.email, p.rcc && `N° ${p.rcc}`]
    for (const line of contact) if (line) this.text(line, { x: W - M - 74, w: 74, size: 8.5, color: INK.muted, lh: 4.2, align: 'right' })
    this.y = Math.max(left, this.y) + 1
    this.rule(this.y, INK.brand, M, W - M, 0.5)
    this.y += 11
  }

  signature(p: Praticien, { dated = true } = {}) {
    const name = [p.prenom, p.nom].filter(Boolean).join(' ')
    if (!name) return
    const x = W - M - 80
    this.keep(() => {
      this.y += 7
      if (dated) this.text(`${p.ville ? `${p.ville}, le` : 'Le'} ${longDate()}`, { x, w: 80, size: 9, color: INK.muted, align: 'right', flow: false })
      this.text(name, { x, w: 80, size: 10.5, bold: true, color: INK.dark, align: 'right', flow: false })
      if (p.profession) this.text(p.profession, { x, w: 80, size: 9, color: INK.muted, lh: 4, align: 'right', flow: false })
      if (!p.signatureImage) return
      try {
        if (!this.dry) this.doc.addImage(p.signatureImage, 'PNG', W - M - 41, this.y - 1, 41, 20)
        this.y += 20
      } catch (e) { console.warn('[PDF] signature illisible :', e instanceof Error ? e.message : e) }
    })
  }

  /** Pied de page partout, rappel du document en haut des pages suivantes. */
  finish(running: string, foot = 'Document confidentiel, couvert par le secret professionnel') {
    const n = this.doc.getNumberOfPages()
    for (let i = 1; i <= n; i++) {
      this.doc.setPage(i)
      if (i > 1) { this.label(running, M, 13, { size: 8, color: INK.muted }); this.rule(16) }
      this.rule(H - 15)
      this.label(foot, M, H - 10, { size: 7.5, color: INK.muted })
      if (n > 1) this.label(`${i} / ${n}`, W - M, H - 10, { size: 7.5, color: INK.muted, align: 'right' })
    }
  }
}

export const longDate = (d = new Date()) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).replace(/^1 /, '1er ')

export const fileName = (...parts: (string | undefined)[]) =>
  `${parts.map(p => (p ?? '').normalize('NFC').replace(/[^\p{L}\p{N}-]+/gu, '_').replace(/^_+|_+$/g, '')).filter(Boolean).join('_')}.pdf`
