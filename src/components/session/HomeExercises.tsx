import { AiProgress } from '../ui/AiProgress'
import { useState } from 'react'
import type { ExerciceDomicile, ExerciceProtocole } from '../NoteSeance'
import { DictableTextarea } from '../VoiceMic'
import { IconChevronDown, IconClose, IconDownload, IconSparkles } from '../../design/icons'

function dosage(proto?: ExerciceProtocole): string {
  const series = (proto?.series ?? '').trim()
  const reps = (proto?.tempsOuReps ?? '')
    .replace(/\b(?:r[ée]p[ée]titions?|reps?)\b/gi, '')
    .replace(/\b(?:secondes?|sec)\b/gi, 's')
    .replace(/\bminutes?\b/gi, 'min')
    .replace(/\s{2,}/g, ' ').trim()
  return series && reps ? `${series} × ${reps}` : reps || series
}

function errorText(err: unknown): string {
  const msg = err instanceof Error ? err.message : ''
  if (/401|403|API[_ ]?key/i.test(msg)) return 'Session expirée. Reconnectez-vous puis réessayez.'
  if (/quota|429|RESOURCE_EXHAUSTED/i.test(msg)) return 'Trop de demandes. Réessayez dans une minute.'
  return 'La mise en forme a échoué. Votre texte est conservé, réessayez.'
}

interface Props {
  exercises: ExerciceDomicile[]
  onChange: (next: ExerciceDomicile[]) => void
  onGenerate?: (prompt: string) => Promise<ExerciceDomicile[]>
  onExport?: (exercises: ExerciceDomicile[]) => void
}

export function HomeExercises({ exercises, onChange, onGenerate, onExport }: Props) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<number | null>(null)

  const update = (i: number, patch: Partial<ExerciceDomicile>) => onChange(exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)))
  const field = (label: string, value: string | undefined, set: (v: string) => void, placeholder = '') => (
    <label><span className="ui-label">{label}</span><input type="text" className="input-luxe" value={value ?? ''} placeholder={placeholder} onChange={e => set(e.target.value)} /></label>
  )
  const addPlain = () => {
    onChange([...exercises, { nom: text.trim(), fait: false, source: 'manuel' }])
    setText('')
  }
  const generate = async () => {
    if (!onGenerate) return
    setBusy(true)
    setError('')
    try {
      const found = await onGenerate(text.trim())
      if (found.length === 0) setError('Aucun exercice reconnu. Précisez le nom et le dosage.')
      else { onChange([...exercises, ...found]); setText('') }
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {exercises.length > 0 && (
        <div className="ui-card">
          {exercises.map((ex, i) => (
            <div key={i} className="session-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button type="button" className="session-row-main" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                  <span style={{ flex: 1, minWidth: 0 }}><b>{ex.nom}</b>{ex.categorie && <small>{ex.categorie}</small>}</span>
                  <span className="session-dose">{dosage(ex.protocole)}</span>
                  <IconChevronDown size={17} style={{ color: 'var(--text-faint)', transform: open === i ? 'rotate(180deg)' : undefined }} />
                </button>
                <button type="button" className="ui-icon-btn" aria-label={`Retirer ${ex.nom}`} onClick={() => { onChange(exercises.filter((_, j) => j !== i)); setOpen(null) }}><IconClose size={16} /></button>
              </div>
              {open === i && (
                <div className="ui-form" style={{ padding: '4px 0 16px' }}>
                  {field('Exercice', ex.nom, nom => update(i, { nom }))}
                  <div className="ui-form-pair">
                    {field('Séries', ex.protocole?.series, series => update(i, { protocole: { ...ex.protocole, series } }), '3')}
                    {field('Répétitions ou durée', ex.protocole?.tempsOuReps, tempsOuReps => update(i, { protocole: { ...ex.protocole, tempsOuReps } }), '15 ou 30 s')}
                    {field('Repos', ex.protocole?.recuperation, recuperation => update(i, { protocole: { ...ex.protocole, recuperation } }), '45 s')}
                    {field('Fréquence', ex.protocole?.frequence, frequence => update(i, { protocole: { ...ex.protocole, frequence } }), '2 fois par jour')}
                  </div>
                  <label><span className="ui-label">Consignes</span><textarea className="input-luxe" rows={3} value={ex.description ?? ''} onChange={e => update(i, { description: e.target.value })} /></label>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <DictableTextarea value={text} onChange={e => setText(e.target.value)} rows={2} placeholder="Ex : squat 3×15, pont fessier 3×12" textareaStyle={{ width: '100%' }} />
      {error && <p role="alert" style={{ color: 'var(--danger)' }}>{error}</p>}
      <div className="ui-row-actions">
        {text.trim() && <button type="button" className="ui-btn small" disabled={busy} onClick={addPlain}>Ajouter tel quel</button>}
        {text.trim() && onGenerate && <button type="button" className="ui-btn soft small" disabled={busy} onClick={() => { void generate() }}>{busy ? <AiProgress size={20} /> : <><IconSparkles size={17} />Rédiger la fiche</>}</button>}
        {!text.trim() && exercises.length > 0 && onExport && <button type="button" className="ui-btn small" onClick={() => onExport(exercises)}><IconDownload size={17} />Fiche patient en PDF</button>}
      </div>
    </div>
  )
}
