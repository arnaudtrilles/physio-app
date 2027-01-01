import type { ExerciceDomicile } from '../../components/NoteSeance'
import { CW, fileName, INK, longDate, M, Page, W, type Praticien } from './layout'

/** La fiche que le patient emporte : un exercice par carte, puis une grille pour cocher sa semaine. */

export interface SheetExercise {
  nom: string
  categorie?: string
  /** Dosage, en cases courtes. */
  dose: [label: string, value: string][]
  textes: [label: string, value: string][]
  etapes: string[]
  limite?: string
}

const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

export const fromSession = (list: ExerciceDomicile[]): SheetExercise[] => list.map(({ nom, categorie, protocole: d, description }) => ({
  nom: nom || 'Exercice', categorie, etapes: [], textes: description?.trim() ? [['', description.trim()]] : [],
  dose: ([['Séries', d?.series], [/^\d+$/.test(d?.tempsOuReps?.trim() ?? '') ? 'Répétitions' : 'Durée ou répétitions', d?.tempsOuReps], ['Repos', d?.recuperation], ['Fréquence', d?.frequence]] as const)
    .filter(([, v]) => v?.trim()).map(([l, v]) => [l, v!.trim()]),
}))

/** Lit la fiche rédigée par l'IA (voir ficheExerciceSystemPrompt). */
export function fromMarkdown(markdown: string): SheetExercise[] {
  return markdown.split(/^####\s+/m).slice(1).map(block => {
    const [head, ...lines] = block.split('\n')
    const ex: SheetExercise = { nom: head.replace(/^\d+[.)]\s*/, '').replace(/\*\*/g, '').trim(), dose: [], textes: [], etapes: [] }
    for (const raw of lines) {
      const line = raw.trim()
      if (!line || /^-{3,}$/.test(line)) continue
      const step = /^(?:>\s*)?\d+[.)]\s+(.*)$/.exec(line) ?? /^>\s*(.*)$/.exec(line)
      if (step) { ex.etapes.push(step[1]); continue }
      const field = /^[-•]\s*\*\*(.+?)\s*:?\s*\*\*\s*:?\s*(.*)$/.exec(line)
      if (!field) { ex.textes.push(['', line.replace(/^[-•]\s*/, '')]); continue }
      const [, label, value] = field
      if (/^limite|sécurité/i.test(label)) ex.limite = value
      else if (/^dosage/i.test(label)) {
        const [dose, freq] = value.split(/\.?\s*Fréquence\s*:\s*/i)
        if (dose.trim()) ex.dose.push(['Dosage', dose.trim()])
        if (freq?.trim()) ex.dose.push(['Fréquence', freq.trim().replace(/\.$/, '')])
      } else if (value) ex.textes.push([label, value])
    }
    return ex
  }).filter(e => e.nom)
}

interface SheetOptions { patient: { nom?: string; prenom?: string }; zone?: string; date?: Date; praticien?: Praticien; exercises: SheetExercise[] }

export function buildExerciseSheet({ patient, zone, date = new Date(), praticien = {}, exercises }: SheetOptions): { blob: Blob; fileName: string; save: () => void } {
  const p = new Page()
  const name = [patient.prenom, patient.nom].filter(Boolean).join(' ')
  p.letterhead(praticien)
  p.text('Vos exercices à la maison', { size: 20, bold: true, color: INK.dark, lh: 8 })
  p.text([name, zone, longDate(date)].filter(Boolean).join('  ·  '), { size: 10, color: INK.muted })
  p.y += 5

  const inner = M + 17, w = CW - 23
  exercises.forEach((ex, i) => {
    const draw = () => {
      const top = p.y
      p.y = top + 8
      if (!p.dry) { p.doc.setFillColor(...INK.brand); p.doc.circle(M + 9, top + 7, 4.2, 'F') }
      p.label(String(i + 1), M + 9, top + 8.3, { size: 11, bold: true, color: INK.white, align: 'center' })
      p.text(ex.nom, { x: inner, w, size: 12.5, bold: true, color: INK.dark, lh: 5.8, flow: false })
      if (ex.categorie) p.text(ex.categorie, { x: inner, w, size: 9, color: INK.muted, flow: false })
      if (ex.dose.length) {
        const unit = ex.dose[0][0] === 'Dosage' && ex.dose.length === 2 ? [w * 0.62, w * 0.38] : ex.dose.map(() => w / ex.dose.length)
        const row = () => {
          const t = p.y
          let bottom = t
          ex.dose.forEach(([label, value], k) => {
            const x = inner + 4 + unit.slice(0, k).reduce((a, b) => a + b, 0)
            p.label(label, x, t, { size: 8, color: INK.muted })
            p.y = t + 4.8
            p.text(value, { x, w: unit[k] - 6, size: 10.5, bold: true, color: INK.brand, lh: 4.7, flow: false })
            bottom = Math.max(bottom, p.y)
          })
          p.y = bottom
        }
        p.y += 4
        const dry = p.dry
        const h = p.height(row)
        p.dry = dry
        p.box(inner, p.y - 4.5, w, h + 4, INK.soft)
        row()
        p.y += 4.5
      } else p.y += 1
      for (const [label, value] of ex.textes) { p.text(label ? `**${label} :** ${value}` : value, { x: inner, w, lh: 5, flow: false }); p.y += 1 }
      ex.etapes.forEach((s, k) => {
        p.label(`${k + 1}.`, inner + 1, p.y, { size: 10, bold: true, color: INK.brand })
        p.text(s, { x: inner + 7, w: w - 7, lh: 5, flow: false })
      })
      if (ex.limite) {
        p.y += 3.5
        const note = () => p.text(`**À respecter :** ${ex.limite}`, { x: inner + 4, w: w - 8, size: 9.5, lh: 4.7, color: INK.warm, flow: false })
        const dry = p.dry
        const h = p.height(note)
        p.dry = dry
        p.box(inner, p.y - 4.4, w, h + 3.2, INK.warmSoft)
        note()
      }
      p.y += 2
    }
    const h = p.height(draw)
    p.need(h)
    p.box(M, p.y, CW, h, INK.white, 3.5, INK.line)
    draw()
    p.y += 5
  })

  const cell = 11, x0 = W - M - cell * 7
  p.keep(() => {
    p.y += 7
    p.text('Ma semaine', { size: 12, bold: true, color: INK.brand, flow: false })
    DAYS.forEach((d, i) => p.label(d, x0 + cell * i + cell / 2, p.y - 5, { size: 9, bold: true, color: INK.muted, align: 'center' }))
    exercises.forEach((ex, i) => {
      const top = p.y - 2
      p.rule(top)
      p.y = top + 5.5
      p.text(`${i + 1}. ${ex.nom}`, { w: x0 - M - 4, size: 9.5, lh: 4.4, flow: false })
      const bottom = Math.max(p.y - 0.5, top + 8.5)
      DAYS.forEach((_, k) => p.box(x0 + cell * k + cell / 2 - 2.3, (top + bottom) / 2 - 2.3, 4.6, 4.6, INK.white, 1, INK.muted))
      p.y = bottom + 2
    })
  })

  const who = praticien.profession?.toLowerCase() || 'thérapeute'
  p.finish(`Vos exercices à la maison, ${name}`, `Arrêtez l’exercice si la douleur devient forte ou inhabituelle, et contactez votre ${who}${praticien.telephone ? ` au ${praticien.telephone}` : ''}.`)
  const file = fileName('Exercices', patient.nom || 'Patient', patient.prenom, date.toISOString().slice(0, 10))
  return { blob: p.doc.output('blob') as Blob, fileName: file, save: () => p.doc.save(file) }
}
