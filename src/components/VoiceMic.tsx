import { useState, useRef, useCallback, useEffect, useLayoutEffect } from 'react'
import { transcribeAudio, reformulateTranscription, warmUpDictation, TranscriptionTransientError } from '../utils/voiceBilanClient'
import { recorderMimeType } from '../utils/audioFormat'
import { replaceDictation } from '../utils/dictation'
import { KnodeRings } from './ui/KnodeRings'
import { useVoicePatientHint } from '../utils/voicePatientContext'

type VoiceMicState = 'idle' | 'recording' | 'transcribing' | 'error'

const BAR_COUNT = 24
/** Largement assez pour de la voix, et quatre fois moins à envoyer qu'avec le réglage du navigateur. */
const VOICE_BITRATE = 32_000
// 4 retries (5 tentatives) — l'user attend, on couvre les cold starts Vercel +
// propagation OpenAI. Pour une dictée courte (textarea), payload léger donc on
// peut se permettre plusieurs retries sans pénaliser l'UX outre mesure.
const MAX_RETRIES = 4

interface RecordingOverlayProps {
  bars: number[]
  onStop: () => void
}

function RecordingOverlay({ bars, onStop }: RecordingOverlayProps) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12,
      width: '100%', height: '100%', minHeight: 44,
      padding: '8px 12px', boxSizing: 'border-box',
      background: 'var(--secondary)', borderRadius: 'inherit',
      border: '1.5px solid var(--border-color)',
    }}>
      <div style={{
        flex: 1, display: 'flex', alignItems: 'center',
        justifyContent: 'center', gap: 2, height: 28,
        overflow: 'hidden',
      }}>
        {bars.map((h, i) => (
          <div key={i} style={{
            width: 2.5, height: h, borderRadius: 2,
            background: 'var(--text-muted)',
            transition: 'height 0.08s ease',
            flexShrink: 0,
          }} />
        ))}
      </div>
      <button
        type="button"
        onClick={onStop}
        style={{
          width: 32, height: 32, borderRadius: '50%',
          background: 'var(--text-muted)', border: 'none',
          cursor: 'pointer', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}
        title="Arrêter et transcrire"
      >
        <div style={{ width: 12, height: 12, borderRadius: 2, background: 'var(--surface)' }} />
      </button>
    </div>
  )
}

function ProcessingOverlay() {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      width: '100%', height: '100%', minHeight: 44,
      padding: '8px 12px', boxSizing: 'border-box',
      background: 'var(--secondary)', borderRadius: 'inherit',
      border: '1.5px solid var(--border-color)',
    }}>
      <span className="ai-inline" role="status" style={{ fontSize: '1rem' }}>
        <KnodeRings size={24} /><span className="ai-inline-step">Écrit ce que vous avez dit</span>
      </span>
    </div>
  )
}

/** Sous le champ tant que la dictée brute n'est pas encore mise au propre. */
function PolishingNote() {
  return <div className="ai-inline dictation-note" role="status"><KnodeRings size={18} /><span className="ai-inline-step">Met au propre</span></div>
}
/** Texte estompé pendant la mise au propre, puis rendu à sa couleur : le changement se voit. */
const fieldText = (style: React.CSSProperties | undefined, polishing: boolean): React.CSSProperties =>
  ({ ...style, transition: 'color 0.5s ease', ...(polishing && { color: 'var(--text-faint)' }) })

function ErrorOverlay({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div
      onClick={onDismiss}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        gap: 6, width: '100%', height: '100%', minHeight: 44,
        padding: '8px 12px', boxSizing: 'border-box',
        background: 'var(--danger-soft)', borderRadius: 'inherit',
        border: '1.5px solid var(--danger-border)', cursor: 'pointer',
      }}
    >
      <span style={{ fontSize: '0.925rem', color: 'var(--danger)', fontWeight: 600 }}>
        {message}
      </span>
    </div>
  )
}

// Backoff exponentiel + jitter — couvre cold starts Vercel et propagation OpenAI
// sans hammering. 1s → 2s → 4s → 8s (capé), avec ±30% de bruit pour casser les
// thundering herds quand Vercel revient après panne.
async function transcribeWithRetry(blob: Blob, retries = MAX_RETRIES): Promise<string> {
  const baseDelay = (attempt: number): number => {
    const exp = Math.min(8_000, 1000 * Math.pow(2, attempt))
    const jitter = Math.random() * 0.3 * exp
    return Math.round(exp + jitter)
  }

  let lastError: Error | null = null
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await transcribeAudio(blob)
    } catch (err) {
      lastError = err as Error
      const isTransient = lastError instanceof TranscriptionTransientError
      // Erreur définitive (400, 401, 413, "Aucune parole détectée"…) → on s'arrête
      if (!isTransient) {
        console.error(`[VoiceMic] Transcription definitive error (no retry):`, lastError.message)
        throw lastError
      }
      console.warn(`[VoiceMic] Transcription attempt ${attempt + 1}/${retries + 1} failed:`, lastError.message)
      if (attempt < retries) {
        await new Promise(r => setTimeout(r, baseDelay(attempt)))
      }
    }
  }
  throw lastError!
}

/**
 * `onResult` reçoit la dictée dès qu'elle est transcrite. Avec `onPolished`, elle est
 * ensuite mise au propre sans bloquer la saisie, puis rendue avec le texte à remplacer.
 */
export function useVoiceRecorder(onResult: (text: string) => void, fieldHint: string, onPolished?: (raw: string, clean: string) => void) {
  const [polishing, setPolishing] = useState(0)
  const [state, setState] = useState<VoiceMicState>('idle')
  const [errorMsg, setErrorMsg] = useState('')
  const [bars, setBars] = useState<number[]>(() => Array(BAR_COUNT).fill(3))
  const mediaRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const analyserRef = useRef<AnalyserNode | null>(null)
  const rafRef = useRef<number>(0)
  const streamRef = useRef<MediaStream | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const startTimeRef = useRef<number>(0)
  const onResultRef = useRef(onResult)
  const onPolishedRef = useRef(onPolished)
  const mountedRef = useRef(true)
  const fieldHintRef = useRef(fieldHint)
  // Patient courant (via contexte) → anonymisation nom/prénom avant l'IA.
  // Lu paresseusement au moment de la reformulation ; undefined sans provider.
  const getPatientHint = useVoicePatientHint()
  const getPatientHintRef = useRef(getPatientHint)
  useLayoutEffect(() => {
    onResultRef.current = onResult
    onPolishedRef.current = onPolished
    fieldHintRef.current = fieldHint
    getPatientHintRef.current = getPatientHint
  })

  const stopAll = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    // Sans fermeture, le navigateur refuse tout nouveau micro après quelques dictées.
    void audioCtxRef.current?.close().catch(() => {})
    audioCtxRef.current = null
    analyserRef.current = null
    mediaRef.current = null
  }, [])

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false; stopAll() }
  }, [stopAll])

  const polish = useCallback(async (raw: string) => {
    if (!onPolishedRef.current) return
    setPolishing(n => n + 1)
    try {
      const clean = await reformulateTranscription(raw, fieldHintRef.current, getPatientHintRef.current())
      // Champ quitté entre-temps : la dictée brute, déjà enregistrée, reste en place.
      if (mountedRef.current && clean.trim()) onPolishedRef.current?.(raw, clean.trim())
    } catch (err) {
      console.warn('[VoiceMic] Mise au propre impossible, dictée brute conservée :', err)
    } finally {
      setPolishing(n => n - 1)
    }
  }, [])

  const start = useCallback(async () => {
    if (state !== 'idle' && state !== 'error') return
    setErrorMsg('')
    try {
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        throw new DOMException(
          window.isSecureContext ? 'API micro indisponible' : 'Contexte non sécurisé (HTTPS requis)',
          'NotSupportedError'
        )
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const ctx = new AudioContext()
      audioCtxRef.current = ctx
      // L'AudioContext naît dans l'état "suspended" si créé après un await
      // (le geste utilisateur initial a été consommé par getUserMedia).
      // resume() le ré-active pour que les barres animent vraiment.
      if (ctx.state === 'suspended') {
        try { await ctx.resume() } catch { /* fail silently — animation seulement */ }
      }
      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 64
      source.connect(analyser)
      analyserRef.current = analyser

      const recorder = new MediaRecorder(stream, { mimeType: recorderMimeType(), audioBitsPerSecond: VOICE_BITRATE })
      chunksRef.current = []
      recorder.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      recorder.onstop = async () => {
        const allChunks = [...chunksRef.current]
        const blob = new Blob(allChunks, { type: recorder.mimeType })
        const duration = Date.now() - startTimeRef.current
        stopAll()


        if (blob.size < 100 || duration < 800) {
          setState('idle')
          return
        }

        setState('transcribing')
        try {
          const rawText = (await transcribeWithRetry(blob)).trim()
          onResultRef.current(rawText)
          void polish(rawText)
          setState('idle')
        } catch (err) {
          const msg = (err as Error).message
          console.error('[VoiceMic] Transcription failed:', msg)
          let userMsg: string
          if (msg.includes('parole')) {
            userMsg = 'Aucune parole détectée'
          } else if (err instanceof TranscriptionTransientError) {
            userMsg = 'Service indisponible — réessayer'
          } else if (msg.includes('413') || msg.toLowerCase().includes('too large')) {
            userMsg = 'Audio trop long'
          } else {
            userMsg = msg.length > 80 ? msg.slice(0, 80) + '…' : msg
          }
          setErrorMsg(userMsg)
          setState('error')
          setTimeout(() => {
            setState(s => s === 'error' ? 'idle' : s)
            setErrorMsg('')
          }, 6000)
        }
      }
      recorder.start(200)
      // Pendant que le praticien parle, le serveur se réveille : rien à attendre à la fin.
      warmUpDictation(!!onPolishedRef.current)
      mediaRef.current = recorder
      startTimeRef.current = Date.now()
      setState('recording')

      const data = new Uint8Array(analyser.frequencyBinCount)
      const tick = () => {
        if (!analyserRef.current) return
        analyser.getByteFrequencyData(data)
        const slice = Math.max(1, Math.floor(data.length / BAR_COUNT))
        const newBars = Array.from({ length: BAR_COUNT }, (_, i) => {
          let sum = 0
          for (let j = 0; j < slice; j++) sum += data[i * slice + j]
          return Math.max(3, (sum / slice / 255) * 24)
        })
        setBars(newBars)
        rafRef.current = requestAnimationFrame(tick)
      }
      tick()
    } catch (err) {
      stopAll()
      console.error('[VoiceMic] Mic access error:', err)
      const e = err as DOMException & { message?: string }
      const name = e?.name ?? ''
      let msg = 'Micro non disponible'
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        msg = 'Accès micro refusé — autorise-le dans le navigateur'
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        msg = 'Aucun micro détecté'
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        msg = 'Micro utilisé par une autre app'
      } else if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
        msg = 'Micro incompatible'
      } else if (name === 'SecurityError' || name === 'NotSupportedError') {
        msg = e?.message || 'Contexte non sécurisé (HTTPS requis)'
      }
      setErrorMsg(msg)
      setState('error')
      setTimeout(() => {
        setState(s => s === 'error' ? 'idle' : s)
        setErrorMsg('')
      }, 4500)
    }
  }, [state, stopAll, polish])

  const stop = useCallback(() => {
    const recorder = mediaRef.current
    if (recorder && recorder.state === 'recording') {
      recorder.requestData()
      setTimeout(() => {
        if (recorder.state === 'recording') {
          recorder.stop()
        }
      }, 50)
    }
  }, [])

  const dismissError = useCallback(() => {
    setState('idle')
    setErrorMsg('')
  }, [])

  return { state, bars, errorMsg, start, stop, dismissError, polishing: polishing > 0 }
}

function MicButton({ onClick, style }: { onClick: () => void; style?: React.CSSProperties }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: 28, height: 28, padding: 0, border: 'none',
        borderRadius: 6, background: 'transparent', cursor: 'pointer',
        color: 'var(--text-muted)', flexShrink: 0, ...style,
      }}
      title="Dicter"
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="1" width="6" height="12" rx="3" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" y1="19" x2="12" y2="23" />
        <line x1="8" y1="23" x2="16" y2="23" />
      </svg>
    </button>
  )
}

// ─── AUTO-RESIZE HELPER ─────────────────────────────────────────────────────

function useAutoResize(
  ref: React.RefObject<HTMLTextAreaElement | null>,
  value: string,
  minHeight = 38,
  placeholder?: string,
) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = '0'
    let target = el.scrollHeight
    // Quand le textarea est vide, scrollHeight ne mesure pas le placeholder —
    // on l'injecte temporairement pour que la zone grandisse aux dimensions
    // réelles du texte d'exemple (sinon les placeholders longs débordent).
    if (!value && placeholder) {
      const originalValue = el.value
      el.value = placeholder
      el.style.height = '0'
      target = Math.max(target, el.scrollHeight)
      el.value = originalValue
    }
    el.style.height = `${Math.max(target, minHeight)}px`
  }, [ref, value, minHeight, placeholder])
}

// ─── DICTABLE INPUT ──────────────────────────────────────────────────────────

interface DictableInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'style'> {
  inputStyle?: React.CSSProperties
  value: string
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}

export function DictableInput({ inputStyle: is, value, onChange, placeholder, ...rest }: DictableInputProps) {
  const valueRef = useRef(value)
  useLayoutEffect(() => { valueRef.current = value })
  const taRef = useRef<HTMLTextAreaElement>(null)
  useAutoResize(taRef, value, 38, placeholder)

  const appendText = useCallback((text: string) => {
    const cur = valueRef.current
    onChange({ target: { value: cur ? `${cur} ${text}` : text } } as React.ChangeEvent<HTMLInputElement>)
  }, [onChange])
  const polishText = useCallback((raw: string, clean: string) => {
    const next = replaceDictation(valueRef.current, raw, clean)
    if (next !== null) onChange({ target: { value: next } } as React.ChangeEvent<HTMLInputElement>)
  }, [onChange])

  const { state, bars, errorMsg, start, stop, dismissError, polishing } = useVoiceRecorder(appendText, placeholder ?? '', polishText)

  if (state === 'error') {
    return (
      <div style={{ ...is, padding: 0, overflow: 'hidden' }}>
        <ErrorOverlay message={errorMsg} onDismiss={dismissError} />
      </div>
    )
  }

  if (state === 'transcribing') {
    return (
      <div style={{ ...is, padding: 0, overflow: 'hidden' }}>
        <ProcessingOverlay />
      </div>
    )
  }

  if (state === 'recording') {
    return (
      <div style={{ ...is, padding: 0, overflow: 'hidden' }}>
        <RecordingOverlay bars={bars} onStop={stop} />
      </div>
    )
  }

  const textareaCompatRest: Record<string, unknown> = { ...rest }
  delete textareaCompatRest.type

  return (
    <>
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
      <textarea
        {...textareaCompatRest}
        ref={taRef}
        value={value}
        onChange={e => onChange({ target: { value: e.target.value } } as React.ChangeEvent<HTMLInputElement>)}
        placeholder={placeholder}
        rows={1}
        style={{ ...fieldText(is, polishing), paddingRight: 36, resize: 'none', overflow: 'hidden', boxSizing: 'border-box' }}
      />
      <MicButton onClick={start} style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)' }} />
    </div>
    {polishing && <PolishingNote />}
    </>
  )
}

// ─── DICTABLE TEXTAREA ───────────────────────────────────────────────────────

interface DictableTextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'style'> {
  textareaStyle?: React.CSSProperties
  value: string
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void
  minHeight?: number
}

export function DictableTextarea({ textareaStyle: ts, value, onChange, placeholder, minHeight, ...rest }: DictableTextareaProps) {
  const valueRef = useRef(value)
  useLayoutEffect(() => { valueRef.current = value })
  const taRef = useRef<HTMLTextAreaElement>(null)
  useAutoResize(taRef, value, minHeight, placeholder)

  const appendText = useCallback((text: string) => {
    const cur = valueRef.current
    onChange({ target: { value: cur ? `${cur} ${text}` : text } } as React.ChangeEvent<HTMLTextAreaElement>)
  }, [onChange])
  const polishText = useCallback((raw: string, clean: string) => {
    const next = replaceDictation(valueRef.current, raw, clean)
    if (next !== null) onChange({ target: { value: next } } as React.ChangeEvent<HTMLTextAreaElement>)
  }, [onChange])

  const { state, bars, errorMsg, start, stop, dismissError, polishing } = useVoiceRecorder(appendText, placeholder ?? '', polishText)

  if (state === 'error') {
    return (
      <div style={{ ...ts, padding: 0, overflow: 'hidden' }}>
        <ErrorOverlay message={errorMsg} onDismiss={dismissError} />
      </div>
    )
  }

  if (state === 'transcribing') {
    return (
      <div style={{ ...ts, padding: 0, overflow: 'hidden' }}>
        <ProcessingOverlay />
      </div>
    )
  }

  if (state === 'recording') {
    return (
      <div style={{ ...ts, padding: 0, overflow: 'hidden' }}>
        <RecordingOverlay bars={bars} onStop={stop} />
      </div>
    )
  }

  const micTop = minHeight !== undefined && minHeight < 40 ? Math.max(0, Math.round((minHeight - 28) / 2)) : 7
  return (
    <div style={{ position: 'relative' }}>
      <textarea {...rest} ref={taRef} value={value} onChange={onChange} placeholder={placeholder} style={{ ...fieldText(ts, polishing), paddingRight: 36, resize: 'none', overflow: 'hidden', boxSizing: 'border-box' }} />
      <MicButton onClick={start} style={{ position: 'absolute', right: 6, top: micTop }} />
      {polishing && <PolishingNote />}
    </div>
  )
}
