import { useImperativeHandle, useMemo, useState, forwardRef, type ReactNode } from 'react'
import type { BilanType, NoteSeanceRecord } from '../types'
import { DictableTextarea } from './VoiceMic'
import { ModeTabs, EVASlider } from './bilans/shared'
import { BilanVocalMode } from './bilans/BilanVocalMode'
import { HomeExercises } from './session/HomeExercises'
import { TestsBlock } from './session/TestsBlock'
import {
  BLOCKS, EMPTY_SESSION, EVOLUTIONS, OBSERVANCES, TOLERANCES, addUnique, clearBlock, isBlockFilled, loadBlocks,
  mergeDictation, saveBlocks, suggestTechniques, suggestTests, type BlockId, type SessionData,
} from './session/sessionModel'
import { voiceGuide } from './voice/voiceGuide'
import { structureSession } from '../utils/sessionDictation'
import { patientKeyToScrubHint } from '../utils/transcriptionScrub'
import { ConfirmDialog } from '../design/ui'
import { IconChevronDown, IconPlus } from '../design/icons'

export interface NoteSeanceHandle {
  getData: () => NoteSeanceData
  isDirty: () => boolean
}

export type NoteSeanceData = SessionData
export type ExerciceDomicile = NonNullable<SessionData['exercicesDomicile']>[number]
export type ExerciceProtocole = NonNullable<ExerciceDomicile['protocole']>

interface NoteSeanceProps {
  initialData?: NoteSeanceData
  zoneLabel: string
  zone: BilanType
  patientKey: string
  /** Toutes les séances du praticien : ses habitudes ordonnent les propositions. */
  history: NoteSeanceRecord[]
  /** Techniques choisies dans le profil. */
  ownTechniques?: string[]
  /** Vrai sur l'onglet Vocal : la note n'est pas encore prête à être enregistrée. */
  onVocalChange: (vocal: boolean) => void
  /** Séances précédentes de ce patient pour cette zone, la plus récente d'abord. */
  previous: NoteSeanceRecord[]
  onGenerateExercices?: (prompt: string) => Promise<ExerciceDomicile[]>
  onExportExercicesPDF?: (exercices: ExerciceDomicile[]) => void
}

const clean = (d: SessionData): SessionData => ({ ...d, mesures: (d.mesures ?? []).filter(m => m.resultat.trim()) })

export const NoteSeance = forwardRef<NoteSeanceHandle, NoteSeanceProps>(function NoteSeance(
  { initialData, zoneLabel, zone, patientKey, history, ownTechniques, previous, onVocalChange, onGenerateExercices, onExportExercicesPDF }, ref,
) {
  const last = previous[0]
  const [initial] = useState<SessionData>(() => ({
    ...EMPTY_SESSION,
    ...initialData,
    // Les tests suivis la dernière fois sont proposés à nouveau, sans leur résultat.
    mesures: initialData ? initialData.mesures ?? [] : (last?.data.mesures ?? []).map(m => ({ nom: m.nom, resultat: '' })),
  }))
  const [data, setData] = useState(initial)
  const [mode, showMode] = useState<'ecrit' | 'vocal'>('ecrit')
  const setMode = (next: 'ecrit' | 'vocal') => { showMode(next); onVocalChange(next === 'vocal') }
  const [busy, setBusy] = useState(false)
  const [dictated, setDictated] = useState(false)
  const [blocks, setBlocks] = useState<BlockId[]>(loadBlocks)
  const [removing, setRemoving] = useState<BlockId | null>(null)
  const [other, setOther] = useState<string | null>(null)
  const techniques = useMemo(() => suggestTechniques(history, ownTechniques), [history, ownTechniques])
  const tests = useMemo(() => suggestTests(history, zone), [history, zone])

  const patch = (p: Partial<SessionData>) => setData(d => ({ ...d, ...p }))
  const toggle = (value: string) => patch({ interventions: data.interventions.includes(value) ? data.interventions.filter(x => x !== value) : [...data.interventions, value] })
  const addOther = () => { patch({ interventions: addUnique(data.interventions, other ?? '') }); setOther(null) }

  useImperativeHandle(ref, () => ({
    getData: () => clean(data),
    isDirty: () => busy || JSON.stringify(clean(data)) !== JSON.stringify(clean(initial)),
  }))

  const changeBlocks = (next: BlockId[]) => { setBlocks(next); saveBlocks(next) }
  const removeBlock = (id: BlockId) => { setData(d => clearBlock(d, id)); changeBlocks(blocks.filter(b => b !== id)); setRemoving(null) }
  const visible = BLOCKS.filter(b => blocks.includes(b.id) || isBlockFilled(data, b.id))
  const hidden = BLOCKS.filter(b => !visible.includes(b))

  const choices = (label: string, key: 'evolution' | 'observance' | 'tolerance', options: string[]) => (
    <div>
      <span className="ui-label">{label}</span>
      <div className="chip-wrap">
        {options.map(o => <button key={o} type="button" className="ui-chip" aria-pressed={data[key] === o} onClick={() => patch({ [key]: data[key] === o ? '' : o })}>{o}</button>)}
      </div>
    </div>
  )

  const renderBlock = (id: BlockId): ReactNode => {
    switch (id) {
      case 'tests': return <TestsBlock measures={data.mesures ?? []} onChange={mesures => patch({ mesures })} suggestions={tests} previous={previous} />
      case 'exercices': return <HomeExercises exercises={data.exercicesDomicile ?? []} onChange={exercicesDomicile => patch({ exercicesDomicile })} onGenerate={onGenerateExercices} onExport={onExportExercicesPDF} />
      case 'suivi': return <div className="ui-form">{choices('Depuis la dernière séance', 'evolution', EVOLUTIONS)}{choices('Exercices à la maison', 'observance', OBSERVANCES)}</div>
      case 'dosage': return <DictableTextarea aria-label="Dosage" value={data.detailDosage} onChange={e => patch({ detailDosage: e.target.value })} rows={2} placeholder="Ex : presse 3×12 à 40 kg, vélo 10 min" textareaStyle={{ width: '100%' }} />
      case 'reaction': return (
        <div className="ui-form">
          {choices('Pendant la séance', 'tolerance', TOLERANCES)}
          {(data.toleranceDetail || (data.tolerance && data.tolerance !== TOLERANCES[0])) && <DictableTextarea aria-label="Précision" value={data.toleranceDetail} onChange={e => patch({ toleranceDetail: e.target.value })} rows={2} placeholder="Ex : douleur à 4/10 en fin de série" textareaStyle={{ width: '100%' }} />}
        </div>
      )
      case 'suite': return (
        <>
          {data.prochaineEtape.length > 0 && <div className="chip-wrap" style={{ marginBottom: 10 }}>{data.prochaineEtape.map(p => <button key={p} type="button" className="ui-chip" aria-pressed onClick={() => patch({ prochaineEtape: data.prochaineEtape.filter(x => x !== p) })}>{p}</button>)}</div>}
          <DictableTextarea aria-label="À prévoir pour la prochaine séance" value={data.notePlan} onChange={e => patch({ notePlan: e.target.value })} rows={2} placeholder="Ex : monter à 25 kg, tester le footing" textareaStyle={{ width: '100%' }} />
        </>
      )
    }
  }

  const lastDone = (last?.data.interventions ?? []).join(', ')
  const lastPlan = [...(last?.data.prochaineEtape ?? []), last?.data.notePlan].filter(Boolean).join(', ')

  return (
    <div>
      <ModeTabs vocal={mode === 'vocal'} disabled={busy} onChange={v => setMode(v ? 'vocal' : 'ecrit')} />

      {mode === 'vocal' ? (
        <BilanVocalMode
          zone={`Séance ${zoneLabel}`}
          patientKey={patientKey}
          initialReport={null}
          guide={voiceGuide('seance', zone)}
          onBusyChange={setBusy}
          onTranscribed={async (transcription, context) => {
            const result = await structureSession(transcription, zoneLabel, context, patientKeyToScrubHint(patientKey))
            return () => {
              setData(d => mergeDictation(d, result, transcription))
              setDictated(true)
              setMode('ecrit')
            }
          }}
          onKeepText={transcription => {
            setData(d => mergeDictation(d, { noteSubjective: transcription }, transcription))
            setMode('ecrit')
          }}
        />
      ) : (
        <div className="session">
          {dictated && <p role="status" className="session-notice">Note rédigée à partir de l’enregistrement. Relisez-la avant de l’enregistrer.</p>}

          {!dictated && (lastDone || lastPlan) && (
            <div className="recall" style={{ margin: 0 }}>
              <h4>Dernière séance, le {last.dateSeance}</h4>
              {lastDone && <p><b>Fait :</b> {lastDone}</p>}
              {lastPlan && <p><b>Prévu :</b> {lastPlan}</p>}
              {lastDone && data.interventions.length === 0 && <button type="button" className="ui-btn small" style={{ marginTop: 10 }} onClick={() => patch({ interventions: last.data.interventions })}>Reprendre ces techniques</button>}
            </div>
          )}

          <section>
            <h3>Douleur du jour</h3>
            <EVASlider label="" value={data.eva} onChange={eva => patch({ eva })} />
          </section>

          <section>
            <h3>Techniques</h3>
            <div className="chip-wrap">
              {data.interventions.reduce(addUnique, techniques).map(t => <button key={t} type="button" className="ui-chip" aria-pressed={data.interventions.includes(t)} onClick={() => toggle(t)}>{t}</button>)}
              {other === null && <button type="button" className="ui-chip add" onClick={() => setOther('')}><IconPlus size={15} />Autre</button>}
            </div>
            {other !== null && (
              <form style={{ display: 'flex', gap: 8, marginTop: 10 }} onSubmit={e => { e.preventDefault(); addOther() }}>
                <input autoFocus type="text" className="input-luxe" aria-label="Autre technique" placeholder="Ex : dry needling" value={other} onChange={e => setOther(e.target.value)} />
                <button type="submit" className="ui-btn soft">{other.trim() ? 'Ajouter' : 'Fermer'}</button>
              </form>
            )}
          </section>

          <section>
            <h3>Note</h3>
            <DictableTextarea aria-label="Note de séance" value={data.noteSubjective} onChange={e => patch({ noteSubjective: e.target.value })} rows={3} placeholder="Ressenti du patient, ce que vous avez observé" textareaStyle={{ width: '100%' }} />
          </section>

          {visible.map(b => (
            <section key={b.id} aria-label={b.label}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <h3>{b.label}</h3>
                <button type="button" className="session-remove" aria-label={`Retirer la rubrique ${b.label}`} onClick={() => (isBlockFilled(data, b.id) ? setRemoving(b.id) : removeBlock(b.id))}>Retirer</button>
              </div>
              {renderBlock(b.id)}
            </section>
          ))}

          {hidden.length > 0 && (
            <section>
              <h3>Ajouter à la séance</h3>
              <div className="chip-wrap">
                {hidden.map(b => <button key={b.id} type="button" className="ui-chip add" onClick={() => changeBlocks([...blocks, b.id])}><IconPlus size={15} />{b.label}</button>)}
              </div>
              <p className="session-hint">Vos rubriques restent affichées aux séances suivantes.</p>
            </section>
          )}

          {data.transcription && (
            <details className="ui-details">
              <summary>Transcription<IconChevronDown size={18} /></summary>
              <p style={{ whiteSpace: 'pre-wrap' }}>{data.transcription}</p>
              <button type="button" className="ui-btn small" style={{ marginBottom: 16, color: 'var(--danger)' }} onClick={() => patch({ transcription: '' })}>Supprimer la transcription</button>
            </details>
          )}
        </div>
      )}

      {removing && (
        <ConfirmDialog danger title="Retirer cette rubrique ?" confirmLabel="Retirer" onCancel={() => setRemoving(null)} onConfirm={() => removeBlock(removing)}>
          Ce que vous y avez saisi pour cette séance sera effacé.
        </ConfirmDialog>
      )}
    </div>
  )
})
