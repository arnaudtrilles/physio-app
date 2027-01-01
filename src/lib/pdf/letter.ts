import { CW, fileName, INK, longDate, M, Page, W, type Praticien } from './layout'

export interface LetterOptions {
  praticien: Praticien
  patientNom: string
  patientPrenom: string
  civilite?: string
  dateNaissance?: string
  /** Lignes du destinataire, en haut à droite. */
  destinataire?: string[]
  titreCourrier: string
  /** De la salutation à la formule finale. */
  corps: string
}

export function buildLetter({ praticien, patientNom, patientPrenom, civilite, dateNaissance, destinataire = [], titreCourrier, corps }: LetterOptions): { blob: Blob; fileName: string; save: () => void } {
  const paragraphs = corps.trim().split(/\n\s*\n/).map(b => b.split('\n').map(l => l.trim()).filter(Boolean))
  const born = dateNaissance ? new Date(dateNaissance) : null
  const patient = [civilite, patientPrenom, patientNom].filter(Boolean).join(' ')
  const bornWord = /^m(me|lle|adame)/i.test(civilite ?? '') ? 'née' : /^m/i.test(civilite ?? '') ? 'né' : 'né(e)'

  const draw = (size: number) => {
    const p = new Page()
    p.letterhead(praticien)
    for (const [i, line] of destinataire.filter(Boolean).entries()) p.text(line, { x: 115, w: W - M - 115, size: 10.5, bold: i === 0, lh: 5.2 })
    if (destinataire.some(Boolean)) p.y += 4
    p.text(`${praticien.ville ? `${praticien.ville}, le` : 'Le'} ${longDate()}`, { x: 115, w: W - M - 115, size: 10, color: INK.muted })
    p.y += 7
    p.text(`Objet : ${titreCourrier}`, { size: 11.5, bold: true, color: INK.brand, lh: 5.6 })
    p.text(`${patient}${born && !isNaN(born.getTime()) ? `, ${bornWord} le ${born.toLocaleDateString('fr-FR')}` : ''}`, { size: 10, color: INK.muted })
    p.y += 6
    for (const block of paragraphs) {
      for (const line of block) p.text(line, { w: CW, size, lh: size * 0.52 })
      p.y += size * 0.3
    }
    p.signature(praticien, { dated: false })
    return p
  }
  // Un courrier tient sur une page : on resserre légèrement avant d'en ouvrir une deuxième.
  let p = draw(10.8)
  for (const size of [10.3, 9.8]) { if (p.doc.getNumberOfPages() === 1) break; p = draw(size) }
  if (p.doc.getNumberOfPages() > 1) p = draw(10.8)
  p.finish([titreCourrier, patient].filter(Boolean).join(', '))
  const file = fileName('Courrier', titreCourrier, patientNom || 'Anonyme', patientPrenom, new Date().toISOString().slice(0, 10))
  return { blob: p.doc.output('blob') as Blob, fileName: file, save: () => p.doc.save(file) }
}
