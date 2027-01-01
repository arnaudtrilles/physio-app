import { memo, useRef, useState, type ReactNode } from 'react'
import { ScreenHeader } from '../design/ui'
import { IconTrash } from '../design/icons'
import type { Praticien } from '../lib/pdf/layout'
import { buildReport, headingOf, isBrief } from '../lib/pdf/report'
import { numberSections } from '../lib/pdfReportPrompts'
import { EvolutionChart, type EvolutionPoint } from './EvolutionChart'
import { PdfButtons } from './PdfButtons'
import { ReviewNote, type DocumentReview } from './ReviewNote'

interface PDFPreviewProps {
  patient: { nom: string; prenom: string; dateNaissance: string; sexe?: 'masculin' | 'feminin' }
  zone: string
  markdown: string
  review?: DocumentReview | null
  title: string
  praticien: Praticien
  pain?: EvolutionPoint[]
  /** Range le fichier dans le dossier du patient. */
  onExported?: (blob: Blob, fileName: string) => void
  onBack: () => void
}

const bold = (text: string): ReactNode => text.split('**').map((p, i) => (i % 2 ? <strong key={i}>{p}</strong> : p))

const isTableRow = (l = '') => /^\s*\|(.+)\|\s*$/.test(l)
const isTableSep = (l = '') => /^\s*\|(\s*:?-{3,}:?\s*\|)+\s*$/.test(l)
const splitRow = (l: string): string[] => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())

const TONES: Record<string, string> = { amélioration: 'success', dégradation: 'danger', stable: 'muted' }

/** Un document découpé par rubrique ; le texte d'avant la première est gardé tel quel. */
const splitSections = (markdown: string) => markdown.split(/^(?=### )/m)
const sectionParts = (section: string): [title: string, body: string] => {
  const at = section.indexOf('\n')
  return [headingOf(at < 0 ? section : section.slice(0, at))?.[2] ?? '', at < 0 ? '' : section.slice(at + 1)]
}

function DocTable({ lines }: { lines: string[] }) {
  const head = splitRow(lines[0])
  const compared = head[0] === 'Mesure'
  return (
    <table className={compared ? 'doc-table compared' : 'doc-table'}>
      <thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>
        {lines.slice(2).map((l, r) => (
          <tr key={r}>{splitRow(l).map((c, i) => <td key={i}>{compared && i === 3 && TONES[c.toLowerCase()] ? <span className={`ui-badge tone-${TONES[c.toLowerCase()]}`}>{c}</span> : c}</td>)}</tr>
        ))}
      </tbody>
    </table>
  )
}

function Body({ text }: { text: string }) {
  const lines = text.split('\n')
  const out: ReactNode[] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line || /^(#{1,2}(\s|$)|[-*_]{3,}$)/.test(line)) continue
    if (isTableRow(line) && isTableSep(lines[i + 1])) {
      let j = i + 2
      while (isTableRow(lines[j])) j++
      out.push(<DocTable key={i} lines={lines.slice(i, j)} />)
      i = j - 1
    } else if (/^[-•]\s/.test(line)) {
      const items: string[] = []
      while (/^\s*[-•]\s/.test(lines[i] ?? '')) items.push(lines[i++].trim().slice(2))
      i--
      out.push(<ul key={i}>{items.map((t, k) => <li key={k}>{bold(t)}</li>)}</ul>)
    } else out.push(<p key={i}>{bold(line)}</p>)
  }
  return <>{out}</>
}

/** Le document tel qu'il s'imprimera, rubrique par rubrique. */
function Document({ markdown, pain }: { markdown: string; pain: EvolutionPoint[] }) {
  const sections = splitSections(markdown)
  const titles = sections.map(s => sectionParts(s)[0])
  const host = [/^mesures comparées/i, /^évolution/i].map(r => titles.findIndex(t => r.test(t))).find(i => i >= 0)
  return (
    <article className="doc-paper">
      {sections.map((s, i) => {
        const heading = headingOf(s.split('\n')[0])
        if (!heading) return <Body key={i} text={s} />
        const [title, body] = sectionParts(s)
        return (
          <section key={i} className={isBrief(title) ? 'doc-brief' : undefined}>
            <h2>{heading[1] ? `${heading[1]}. ${title}` : title}</h2>
            <Body text={body} />
            {i === host && <EvolutionChart points={pain} />}
          </section>
        )
      })}
    </article>
  )
}

const rowsFor = (text: string) => Math.max(2, text.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 46)), 0))

/** Correction rubrique par rubrique. Le tableau calculé par l'app ne se retouche pas à la main. */
function Editor({ markdown, onChange }: { markdown: string; onChange: (v: string) => void }) {
  const sections = splitSections(markdown)
  const replace = (i: number, value: string | null) => {
    const next = sections.flatMap((s, k) => (k !== i ? [s] : value === null ? [] : [value]))
    onChange(value === null ? numberSections(next.join('')) : next.join(''))
  }
  return (
    <div className="doc-editor">
      {sections.map((s, i) => {
        const head = s.split('\n')[0]
        const [title, body] = sectionParts(s)
        if (!title) return s.trim() ? <textarea key={i} aria-label="Début du document" value={s} rows={rowsFor(s)} onChange={e => replace(i, e.target.value)} /> : null
        const tail = /\n*$/.exec(body)![0]
        const text = i < sections.length - 1 ? body.slice(0, body.length - tail.length) : body
        const lines = text.split('\n')
        const table = lines.findIndex((l, k) => isTableRow(l) && isTableSep(lines[k + 1]))
        return (
          <section key={i}>
            <header>
              <h2>{title}</h2>
              <button type="button" className="ui-icon-btn" aria-label={`Retirer la rubrique ${title}`} onClick={() => replace(i, null)}><IconTrash size={18} /></button>
            </header>
            {table >= 0 ? (
              lines.map((l, k) => {
                if (!isTableRow(l) || k < table + 2) return null
                const cells = splitRow(l)
                if (cells.length !== 4 || lines[table].includes('Mesure')) return <p key={k}>{cells.filter(c => c !== '-').join(', ')}</p>
                return (
                  <label key={k}>{[cells[0], cells[1]].join(', ')}
                    <textarea value={cells[3]} rows={rowsFor(cells[3])} onChange={e => {
                      const row = `| ${[...cells.slice(0, 3), e.target.value.replace(/[|\n]/g, ' ')].join(' | ')} |`
                      replace(i, `${head}\n${lines.map((x, n) => (n === k ? row : x)).join('\n')}${i < sections.length - 1 ? tail : ''}`)
                    }} />
                  </label>
                )
              })
            ) : (
              <textarea aria-label={title} value={text} rows={rowsFor(text)} onChange={e => replace(i, `${head}\n${e.target.value}${i < sections.length - 1 ? tail || '\n\n' : ''}`)} />
            )}
          </section>
        )
      })}
    </div>
  )
}

export const PDFPreview = memo(function PDFPreview({ patient, zone, markdown: initialMarkdown, review, title, praticien, pain = [], onExported, onBack }: PDFPreviewProps) {
  const [markdown, setMarkdown] = useState(initialMarkdown)
  const [editing, setEditing] = useState(false)
  const filed = useRef('')
  const scroller = useRef<HTMLDivElement>(null)

  return (
    <div className="general-info-screen slide-in-left">
      <ScreenHeader title={title} subtitle={`${patient.prenom} ${patient.nom}, ${zone}`} onBack={onBack}
        actions={<button type="button" className="ui-btn small" onClick={() => { setEditing(!editing); scroller.current?.scrollTo(0, 0) }}>{editing ? 'Terminé' : 'Modifier'}</button>} />

      <div ref={scroller} className="scroll-area" style={{ paddingBottom: '5.5rem' }}>
        {review && <ReviewNote review={review} markdown={markdown} />}
        {editing ? <Editor markdown={markdown} onChange={setMarkdown} /> : <Document markdown={markdown} pain={pain} />}
        {!editing && (
          <div className="doc-actions">
            <PdfButtons
              build={() => buildReport({ patient, markdown, title, zone, praticien, pain, bilanDate: review?.bilanDate })}
              onDone={({ blob, fileName }) => {
                // Partager puis télécharger le même document ne le range qu'une fois.
                if (filed.current === markdown) return
                filed.current = markdown
                onExported?.(blob, fileName)
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
})
