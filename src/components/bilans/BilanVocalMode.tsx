import { AiProgress } from '../ui/AiProgress'
import { KnodeRings } from '../ui/KnodeRings'
import { useState, useRef, useEffect, useCallback } from 'react'
import { audioExtension, recorderMimeType } from '../../utils/audioFormat'
import { transcribeAudio, generateNarrativeReport, TranscriptionTransientError } from '../../utils/voiceBilanClient'
import { patientKeyToScrubHint } from '../../utils/transcriptionScrub'
import {
  saveRecovery,
  deleteRecovery,
  listIncompleteRecoveries,
  newRecoveryId,
  concatChunkBlobs,
  concatChunkTranscriptions,
  recoveryHasAudio,
  type VocalRecovery,
  type VocalContext,
} from '../../utils/vocalRecoveryDB'
import type { NarrativeReport } from '../../types'
import { DictableTextarea } from '../VoiceMic'
import { VoiceGuide } from '../voice/VoiceGuide'
import type { GuideItem } from '../voice/guideItems'
import { IconAlertTriangle, IconChevronDown, IconMic, IconPause, IconPlay } from '../../design/icons'

type VocalState =
  | 'idle'
  | 'recovery-prompt'      // un enregistrement précédent incomplet attend une reprise
  | 'recording'
  | 'transcribing'
  | 'generating'
  | 'done'
  | 'error'

// Tronçons courts : le texte et le pense-bête suivent la parole, et une coupure fait perdre peu.
const CHUNK_MS = 45_000
// On coupe de préférence dans un silence, sans attendre plus que ce délai.
const CUT_GRACE_MS = 8_000
const SILENCE_LEVEL = 0.25
const AUDIO_BITRATE = 24000
const WARN_SECONDS = 45 * 60 // alerte douce à 45 min, pas de blocage

interface Props {
  zone: string
  patientKey: string
  initialReport: NarrativeReport | null
  /** Points à ne pas oublier, affichés discrètement à côté du micro. */
  guide?: GuideItem[]
  onChange?: (report: NarrativeReport) => void
  /** Remplace le compte rendu de bilan. Renvoie la fonction qui applique le résultat, appelée seulement si l'écran est encore ouvert. */
  onTranscribed?: (transcription: string, context: VocalContext) => Promise<() => void>
  /** Issue de secours si la mise en forme échoue : garder le texte brut. */
  onKeepText?: (transcription: string) => void
  onBusyChange?: (busy: boolean) => void
}

export function BilanVocalMode({ zone, patientKey, initialReport, guide, onChange, onTranscribed, onKeepText, onBusyChange }: Props) {
  const [state, setState] = useState<VocalState>(initialReport ? 'done' : 'idle')
  const [context, setContext] = useState<VocalContext>('dictee')
  const [report, setReport] = useState<NarrativeReport | null>(initialReport)
  const [error, setError] = useState('')
  // Niveau de voix lissé 0..1 : posé en variable CSS, sans rendu React à chaque image.
  const levelRef = useRef(0)
  const orbRef = useRef<HTMLDivElement>(null)
  const setLevel = (v: number) => { levelRef.current = v; orbRef.current?.style.setProperty('--level', v.toFixed(3)) }
  const [elapsed, setElapsed] = useState(0)
  const [liveText, setLiveText] = useState('')
  const [failed, setFailed] = useState<VocalRecovery | null>(null)
  const inFlightRef = useRef(new Map<number, Promise<void>>())
  const mountedRef = useRef(true)
  const wakeLockRef = useRef<WakeLockSentinel | null>(null)
  const runRef = useRef<() => Promise<void>>(async () => {})
  const [warned, setWarned] = useState(false)

  // Progress detail pour les phases longues (transcription / génération)
  const [phaseDetail, setPhaseDetail] = useState('')

  // Recovery info (proposée à l'utilisateur si trouvée au mount)
  const [pendingRecovery, setPendingRecovery] = useState<VocalRecovery | null>(null)

  // ── Refs MediaRecorder + audio ──────────────────────────────────────────
  const streamRef = useRef<MediaStream | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const animFrameRef = useRef<number>(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const startedAtRef = useRef<number>(0)

  // Chunk en cours
  const currentRecorderRef = useRef<MediaRecorder | null>(null)
  const currentChunksRef = useRef<Blob[]>([])
  const chunkStartAtRef = useRef<number>(0)
  const chunkIndexRef = useRef<number>(0)
  const rotationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ID du recovery en cours (pour persistance progressive)
  const recoveryIdRef = useRef<string>('')
  const recoveryRef = useRef<VocalRecovery | null>(null)

  // Flag pour différencier rotation de chunk vs arrêt définitif
  const stoppingFinalRef = useRef<boolean>(false)

  // ── Pause / Resume ─────────────────────────────────────────────────────
  // `paused` (state) pilote l'UI ; `pausedFlagRef` la même valeur lue depuis
  // les callbacks (setInterval / animateBars) sans capturer une closure stale.
  const [paused, setPaused] = useState(false)
  const pausedFlagRef = useRef(false)
  // ms timestamp du dernier passage en pause + accumulateur de pauses → on
  // soustrait pour que le timer `elapsed` ne compte que le temps réellement
  // enregistré (utile aussi pour la décision « rotation imminente »).
  const pausedAtRef = useRef<number>(0)
  const pausedAccumMsRef = useRef<number>(0)
  // Tracking de la rotation chunk pour pouvoir la suspendre / reprendre.
  const rotationScheduledAtRef = useRef<number>(0)
  const rotationRemainingMsRef = useRef<number>(0)

  // ── Persistence helper ──────────────────────────────────────────────────
  const persistRecovery = useCallback(async (rec: VocalRecovery) => {
    try {
      rec.updatedAt = new Date().toISOString()
      await saveRecovery(rec)
      recoveryRef.current = rec
    } catch (e) {
      console.error('[vocal] persist failed', e)
    }
  }, [])

  // ── Transcription en arrière-plan d'un chunk individuel ────────────────
  // Lance la transcription d'un chunk dès qu'il est enregistré, sans bloquer
  // l'UI ni l'enregistrement en cours. Le résultat est persisté en IDB et le
  // compteur transcribedCount est mis à jour. Si l'appel échoue, on log mais
  // on n'affiche pas d'erreur — le retry sera fait à l'arrêt.
  const transcribeChunkInBackground = useCallback(async (chunkIdx: number) => {
    const rec = recoveryRef.current
    if (!rec) return
    const chunk = rec.chunks.find(c => c.index === chunkIdx)
    if (!chunk || chunk.transcription || !chunk.blob) return

    try {
      const text = await transcribeWithRetry(chunk.blob, 2) // 2 retries en BG (3 tentatives) — autres chunks attendent en queue, ne pas trop ralentir
      // Re-fetch recoveryRef au cas où d'autres chunks aient été ajoutés entre temps
      const current = recoveryRef.current
      if (!current) return
      const target = current.chunks.find(c => c.index === chunkIdx)
      if (target) {
        target.transcription = text
        await persistRecovery(current)
        if (mountedRef.current) setLiveText(concatChunkTranscriptions(current))
      }
    } catch (e) {
      // Pas grave — sera retenté au stop avec le retry x2 standard
      console.warn(`[vocal] BG transcription failed for chunk ${chunkIdx}, will retry on stop:`, (e as Error).message)
    }
  }, [persistRecovery])

  const busy = state === 'recording' || state === 'transcribing' || state === 'generating'
  const busyChangeRef = useRef(onBusyChange)
  useEffect(() => { busyChangeRef.current = onBusyChange })
  useEffect(() => { busyChangeRef.current?.(busy) }, [busy])
  // Tant que le texte n'est pas prêt, les boutons d'enregistrement de l'écran sont masqués.
  useEffect(() => {
    if (!busy) return
    document.body.dataset.recording = 'true'
    return () => { delete document.body.dataset.recording }
  }, [busy])
  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false; busyChangeRef.current?.(false) }
  }, [])

  // Un iPad qui se met en veille coupe le micro : on garde l'écran allumé pendant l'enregistrement.
  useEffect(() => {
    if (state !== 'recording') return
    const keepAwake = async () => {
      if (document.visibilityState !== 'visible') return
      try { wakeLockRef.current = await navigator.wakeLock?.request('screen') ?? null } catch { /* refusé, par exemple batterie faible */ }
    }
    void keepAwake()
    document.addEventListener('visibilitychange', keepAwake)
    return () => {
      document.removeEventListener('visibilitychange', keepAwake)
      wakeLockRef.current?.release().catch(() => {})
      wakeLockRef.current = null
    }
  }, [state])

  // ── Cleanup helper ─────────────────────────────────────────────────────
  const stopAllAudio = useCallback(() => {
    cancelAnimationFrame(animFrameRef.current)
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
    if (rotationTimerRef.current) { clearTimeout(rotationTimerRef.current); rotationTimerRef.current = null }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
    analyserRef.current = null
  }, [])

  useEffect(() => () => stopAllAudio(), [stopAllAudio])

  // ── Recovery detection au mount ─────────────────────────────────────────
  useEffect(() => {
    if (initialReport) return // déjà un rapport, pas de reprise
    if (!patientKey) return  // patient non identifié → on ne propose rien
    let cancelled = false
    listIncompleteRecoveries(patientKey)
      .then(recs => {
        if (cancelled || recs.length === 0) return
        // Match strict sur la zone — on ne propose plus de fallback cross-zone
        // pour éviter qu'un recovery d'une autre zone du même patient ressurgisse
        // ici par erreur. Si l'user a oublié un recovery sur une autre zone, il
        // le retrouvera en ouvrant le bilan de cette zone.
        const match = recs.find(r => r.zone === zone)
        if (!match) return
        setPendingRecovery(match)
        setState('recovery-prompt')
      })
      .catch(e => console.warn('[vocal] recovery scan failed', e))
    return () => { cancelled = true }
  }, [initialReport, zone, patientKey])

  // ── Animation blob vocal ───────────────────────────────────────────────
  // On échantillonne les bins basse-fréquence (voix ≈ 80-1000 Hz, soit ~ les
  // 32 premiers bins avec fftSize=256 sur un sampleRate de 48 kHz), on applique
  // une courbe `pow(x, 0.5)` pour rendre les murmures visibles, puis on lisse
  // pour un rendu organique. Le résultat 0..1 pilote scale + opacité du nuage.
  const animateBars = useCallback(() => {
    const analyser = analyserRef.current
    if (!analyser) return
    const data = new Uint8Array(analyser.frequencyBinCount)
    const VOICE_BINS = Math.min(32, data.length)
    let smoothed = 0
    const tick = () => {
      const a = analyserRef.current
      if (!a || pausedFlagRef.current) {
        // En pause : on laisse le blob retomber doucement vers le repos.
        smoothed *= 0.85
        setLevel(smoothed)
        if (!pausedFlagRef.current) return
        animFrameRef.current = requestAnimationFrame(tick)
        return
      }
      a.getByteFrequencyData(data)
      let sum = 0
      for (let i = 0; i < VOICE_BINS; i++) sum += data[i]
      const rawAvg = sum / VOICE_BINS / 255 // 0..1
      // Courbe `sqrt` : x=0.04 → 0.2, x=0.16 → 0.4 → la voix faible devient visible.
      const boosted = Math.min(1, Math.pow(rawAvg, 0.5) * 1.4)
      // Lissage doux 60/40 → réactif mais pas saccadé.
      smoothed = smoothed * 0.6 + boosted * 0.4
      setLevel(smoothed)
      animFrameRef.current = requestAnimationFrame(tick)
    }
    animFrameRef.current = requestAnimationFrame(tick)
  }, [])

  // ── Sauvegarde du chunk courant + rotation ─────────────────────────────
  // Appelé soit par le timer de rotation (toutes les 10 min), soit par stopRecording final.
  const finalizeCurrentChunk = useCallback((isFinal: boolean) => {
    const mr = currentRecorderRef.current
    if (!mr) return

    stoppingFinalRef.current = isFinal
    // L'event onstop fera le reste (sauvegarde + rotation)
    if (mr.state !== 'inactive') {
      try { mr.stop() } catch { /* already stopped */ }
    }
  }, [])

  const cutAtSilence = useCallback((deadline: number) => {
    if (levelRef.current < SILENCE_LEVEL || Date.now() >= deadline) finalizeCurrentChunk(false)
    else rotationTimerRef.current = setTimeout(() => cutAtSilenceRef.current(deadline), 200)
  }, [finalizeCurrentChunk])
  const cutAtSilenceRef = useRef(cutAtSilence)
  const scheduleCut = useCallback((ms: number) => {
    rotationScheduledAtRef.current = Date.now()
    rotationRemainingMsRef.current = ms
    rotationTimerRef.current = setTimeout(() => cutAtSilence(Date.now() + CUT_GRACE_MS), ms)
  }, [cutAtSilence])

  // ── Démarrage d'un nouveau MediaRecorder pour le chunk suivant ─────────
  const startNewChunkRecorder = useCallback(() => {
    const stream = streamRef.current
    if (!stream) return

    const mr = new MediaRecorder(stream, {
      mimeType: recorderMimeType(),
      audioBitsPerSecond: AUDIO_BITRATE,
    })
    currentChunksRef.current = []
    chunkStartAtRef.current = Date.now()

    mr.ondataavailable = e => {
      if (e.data.size > 0) currentChunksRef.current.push(e.data)
    }

    mr.onstop = async () => {
      const idx = chunkIndexRef.current
      const blob = new Blob(currentChunksRef.current, { type: mr.mimeType })
      const durationSec = Math.round((Date.now() - chunkStartAtRef.current) / 1000)
      const sizeBytes = blob.size

      // Persiste le chunk dans IndexedDB AVANT toute autre opération
      const rec = recoveryRef.current
      if (rec) {
        rec.chunks.push({ index: idx, blob, durationSec, sizeBytes })
        rec.totalDurationSec += durationSec
        rec.totalSizeBytes += sizeBytes
        await persistRecovery(rec)
      }

      chunkIndexRef.current += 1

      currentRecorderRef.current = null
      currentChunksRef.current = []

      // Écran quitté : l'audio est enregistré, il sera proposé à la reprise.
      if (!mountedRef.current) return

      // Micro coupé par le système (appel, veille) : on traite ce qui a été capté.
      if (stoppingFinalRef.current || !stream.active) {
        stoppingFinalRef.current = false
        stopAllAudio()
        await runRef.current()
      } else {
        // Rotation auto → on relance immédiatement un nouveau chunk
        startNewChunkRecorder()
        // Reprogramme la prochaine rotation
        scheduleCut(CHUNK_MS)
        const job = transcribeChunkInBackground(idx).finally(() => inFlightRef.current.delete(idx))
        inFlightRef.current.set(idx, job)
      }
    }

    // Demande des données toutes les 1s pour que ondataavailable accumule progressivement
    mr.start(1000)
    currentRecorderRef.current = mr
  }, [persistRecovery, scheduleCut, stopAllAudio, transcribeChunkInBackground])

  // ── Transcription + Claude (après récupération de tous les chunks) ─────
  const runTranscriptionAndAnalysis = useCallback(async () => {
    const rec = recoveryRef.current
    if (!rec || rec.chunks.length === 0) {
      setError('Aucun son n’a été enregistré.')
      setState('error')
      return
    }

    setState('transcribing')
    setPhaseDetail('')

    try {
      // Transcription séquentielle (évite de saturer Whisper en parallèle)
      // — chaque chunk transcrit est immédiatement persisté
      for (let i = 0; i < rec.chunks.length; i++) {
        const chunk = rec.chunks[i]
        await inFlightRef.current.get(chunk.index)
        if (chunk.transcription || !chunk.blob) continue
        if (rec.chunks.length > 1) setPhaseDetail(`Partie ${i + 1} sur ${rec.chunks.length}`)
        const text = await transcribeWithRetry(chunk.blob, 5) // 5 retries au stop (6 tentatives) — l'user attend, dernière chance avant erreur visible
        chunk.transcription = text
        await persistRecovery(rec)
      }

      // Concatène toutes les transcriptions
      const fullTranscription = concatChunkTranscriptions(rec)
      if (!fullTranscription.trim()) throw new Error('Aucune parole reconnue. Rapprochez l’appareil et réessayez.')
      rec.fullTranscription = fullTranscription
      rec.status = 'transcribed'

      // Audio plus nécessaire — on libère IDB. Si Claude échoue ensuite, le
      // retry s'appuiera uniquement sur le texte (chunk.transcription préservé).
      // Une séance de 45 min = ~10 Mo d'audio qui partent ici.
      for (const c of rec.chunks) c.blob = undefined
      rec.totalSizeBytes = 0
      await persistRecovery(rec)

      setState('generating')
      setPhaseDetail('')

      if (onTranscribed) {
        const apply = await withRetry(() => onTranscribed(fullTranscription, rec.context))
        if (!mountedRef.current) return
        apply()
        try { await deleteRecovery(rec.id) } catch { /* non bloquant */ }
        recoveryRef.current = null
        setState('idle')
        return
      }

      const sections = await withRetry(() => generateNarrativeReport(fullTranscription, zone, rec.context, patientKeyToScrubHint(patientKey)))

      if (!mountedRef.current) return

      const newReport: NarrativeReport = {
        sections,
        transcription: fullTranscription,
        generatedAt: new Date().toISOString(),
      }

      rec.report = newReport
      rec.status = 'completed'
      await persistRecovery(rec)

      setReport(newReport)
      onChange?.(newReport)
      setState('done')
      setPhaseDetail('')

      // Nettoyage : on supprime le recovery une fois tout fini (les chunks audio
      // sont volumineux, on ne les garde pas après succès)
      try { await deleteRecovery(rec.id) } catch { /* non bloquant */ }
    } catch (e) {
      const errMsg = (e as Error).message
      if (rec) {
        rec.status = 'error'
        rec.errorMsg = errMsg
        await persistRecovery(rec)
      }
      setError(errMsg)
      setFailed({ ...rec })
      setState('error')
      setPhaseDetail('')
    }
  }, [zone, patientKey, onChange, onTranscribed, persistRecovery])
  useEffect(() => { runRef.current = runTranscriptionAndAnalysis; cutAtSilenceRef.current = cutAtSilence })

  // ── Démarrage de l'enregistrement ──────────────────────────────────────
  const startRecording = useCallback(async () => {
    setError('')
    setWarned(false)
    setFailed(null)
    setLiveText('')
    inFlightRef.current.clear()
    chunkIndexRef.current = 0

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      const audioCtx = new AudioContext()
      audioCtxRef.current = audioCtx
      // L'AudioContext naît dans l'état "suspended" si créé après un await
      // (le geste utilisateur initial a été consommé par getUserMedia).
      // resume() le ré-active pour que les barres animent vraiment.
      if (audioCtx.state === 'suspended') {
        try { await audioCtx.resume() } catch { /* fail silently — animation seulement */ }
      }
      const source = audioCtx.createMediaStreamSource(stream)
      const analyser = audioCtx.createAnalyser()
      analyser.fftSize = 256
      source.connect(analyser)
      analyserRef.current = analyser

      // Crée le recovery initial dans IndexedDB
      const id = newRecoveryId()
      recoveryIdRef.current = id
      const rec: VocalRecovery = {
        id,
        patientKey,
        zone,
        context,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: 'recorded',
        chunks: [],
        totalDurationSec: 0,
        totalSizeBytes: 0,
      }
      recoveryRef.current = rec
      await persistRecovery(rec)

      // Démarre le premier chunk + programme la rotation
      startNewChunkRecorder()
      scheduleCut(CHUNK_MS)

      startedAtRef.current = Date.now()
      pausedAccumMsRef.current = 0
      pausedAtRef.current = 0
      pausedFlagRef.current = false
      setPaused(false)
      setElapsed(0)

      timerRef.current = setInterval(() => {
        if (pausedFlagRef.current) return // pause → on fige l'affichage
        const secs = Math.floor((Date.now() - startedAtRef.current - pausedAccumMsRef.current) / 1000)
        setElapsed(secs)
        if (secs >= WARN_SECONDS && !warned) setWarned(true)
      }, 1000)

      animateBars()
      setState('recording')
    } catch (e) {
      stopAllAudio()
      setError((e as Error).name === 'NotAllowedError'
        ? 'Le micro est bloqué. Autorisez-le pour ce site dans les réglages du navigateur, puis réessayez.'
        : 'Le micro est inaccessible. Vérifiez qu’aucune autre application ne l’utilise, puis réessayez.')
      setState('error')
    }
  }, [zone, patientKey, context, animateBars, persistRecovery, startNewChunkRecorder, scheduleCut, stopAllAudio, warned])

  // ── Arrêt utilisateur ──────────────────────────────────────────────────
  const stopRecording = useCallback(() => {
    if (rotationTimerRef.current) { clearTimeout(rotationTimerRef.current); rotationTimerRef.current = null }
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null }
    cancelAnimationFrame(animFrameRef.current)
    finalizeCurrentChunk(true)
    // Le stream est arrêté dans onstop → runTranscriptionAndAnalysis → cleanup final
    setTimeout(() => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop())
        streamRef.current = null
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {})
        audioCtxRef.current = null
      }
      analyserRef.current = null
    }, 100)
  }, [finalizeCurrentChunk])

  // ── Pause / Reprise de l'enregistrement ────────────────────────────────
  // Toggle propre : on suspend MediaRecorder + le timer de rotation chunk
  // (en gardant le temps restant), et on fige l'animation du blob. À la
  // reprise on additionne la durée de pause à l'accumulateur pour que
  // `elapsed` ne compte que le temps réellement enregistré.
  const togglePause = useCallback(() => {
    const mr = currentRecorderRef.current
    if (!mr) return
    if (pausedFlagRef.current) {
      // ── RESUME ─────────────────────────────────────────────────────
      try { mr.resume() } catch { /* déjà actif */ }
      const pauseDuration = Date.now() - pausedAtRef.current
      pausedAccumMsRef.current += pauseDuration
      // Reprogramme la rotation avec le temps qu'il restait au moment de la pause.
      scheduleCut(rotationRemainingMsRef.current)
      pausedFlagRef.current = false
      setPaused(false)
      animateBars()
    } else {
      // ── PAUSE ──────────────────────────────────────────────────────
      try { mr.pause() } catch { /* déjà en pause */ }
      pausedAtRef.current = Date.now()
      // Sauvegarde du temps restant avant rotation pour le re-programmer à la reprise.
      const elapsedSinceSchedule = Date.now() - rotationScheduledAtRef.current
      rotationRemainingMsRef.current = Math.max(0, rotationRemainingMsRef.current - elapsedSinceSchedule)
      if (rotationTimerRef.current) {
        clearTimeout(rotationTimerRef.current)
        rotationTimerRef.current = null
      }
      pausedFlagRef.current = true
      setPaused(true)
    }
  }, [scheduleCut, animateBars])

  // ── Reprise d'un recovery existant ─────────────────────────────────────
  const resumeRecovery = useCallback(async (rec: VocalRecovery) => {
    setError('')
    recoveryIdRef.current = rec.id
    recoveryRef.current = rec
    chunkIndexRef.current = rec.chunks.length
    setContext(rec.context)
    setPendingRecovery(null)
    // Lance directement l'analyse depuis les chunks déjà enregistrés
    await runTranscriptionAndAnalysis()
  }, [runTranscriptionAndAnalysis])

  // ── Supprime un recovery existant ──────────────────────────────────────
  const dismissRecovery = useCallback(async () => {
    const rec = pendingRecovery
    if (rec) {
      try { await deleteRecovery(rec.id) } catch { /* ignore */ }
    }
    setPendingRecovery(null)
    setState('idle')
  }, [pendingRecovery])

  // ── Téléchargement de l'audio brut (failsafe) ──────────────────────────
  const downloadAudio = useCallback((rec: VocalRecovery | null) => {
    const target = rec ?? recoveryRef.current
    if (!target || target.chunks.length === 0) return
    const blob = concatChunkBlobs(target)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bilan-vocal-${target.zone}-${target.createdAt.slice(0, 19).replace(/[:T]/g, '-')}.${audioExtension(blob.type)}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, [])

  const updateSection = useCallback((id: string, contenu: string) => {
    if (!report) return
    const updated: NarrativeReport = {
      ...report,
      sections: report.sections.map(s => s.id === id ? { ...s, contenu } : s),
    }
    setReport(updated)
    onChange?.(updated)
  }, [report, onChange])

  const restart = useCallback(() => {
    stopAllAudio()
    setState('idle')
    setReport(null)
    setError('')
    setElapsed(0)
    chunkIndexRef.current = 0
    setFailed(null)
    recoveryIdRef.current = ''
    recoveryRef.current = null
  }, [stopAllAudio])

  const retryFromError = useCallback(async () => {
    const rec = recoveryRef.current
    if (!rec) {
      restart()
      return
    }
    setError('')
    await runTranscriptionAndAnalysis()
  }, [runTranscriptionAndAnalysis, restart])

  const fmtTime = (secs: number) => {
    const h = Math.floor(secs / 3600)
    const m = Math.floor((secs % 3600) / 60).toString().padStart(2, '0')
    const s = (secs % 60).toString().padStart(2, '0')
    return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`
  }

  if (state === 'recovery-prompt' && pendingRecovery) {
    const rec = pendingRecovery
    const date = new Date(rec.createdAt).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
    return (
      <div className="ui-card pad ui-form">
        <div>
          <h3 className="voice-title">Un enregistrement attend d’être terminé</h3>
          <p className="voice-text">Le {date}, durée {fmtTime(rec.totalDurationSec)}.</p>
        </div>
        <button type="button" className="ui-btn primary" onClick={() => { void resumeRecovery(rec) }}>Terminer la rédaction</button>
        {recoveryHasAudio(rec) && <button type="button" className="ui-btn" onClick={() => downloadAudio(rec)}>Télécharger l’audio</button>}
        <button type="button" className="ui-btn" style={{ color: 'var(--danger)' }} onClick={() => { void dismissRecovery() }}>Supprimer l’enregistrement</button>
      </div>
    )
  }

  if (state === 'idle') return (
    <div className="ui-form">
      <div className="voice-choices" role="radiogroup" aria-label="Que voulez-vous enregistrer ?">
        {VOICE_CHOICES.map(c => (
          <button key={c.id} type="button" role="radio" aria-checked={context === c.id} onClick={() => setContext(c.id)}>
            <b>{c.title}</b>
            <span>{c.text}</span>
          </button>
        ))}
      </div>
      <button type="button" className="ui-btn primary" onClick={() => { void startRecording() }}><IconMic size={19} />Commencer</button>
      <p className="voice-text" style={{ textAlign: 'center' }}>
        {context === 'seance' ? 'Le patient doit être informé et d’accord. ' : ''}L’audio est effacé dès que le texte est prêt.
      </p>
    </div>
  )

  if (state === 'recording') return (
    <div className={guide ? 'voice-layout' : undefined}>
    <div className="voice-live">
      <div className="voice-time">{fmtTime(elapsed)}</div>
      <p className="voice-text" role="status">{paused ? 'En pause' : 'En écoute'}</p>
      <div ref={orbRef} className={`voice-orb${paused ? ' paused' : ''}`}>
        <button type="button" onClick={togglePause} aria-label={paused ? 'Reprendre' : 'Mettre en pause'}>{paused ? <IconPlay size={26} /> : <IconPause size={26} />}</button>
      </div>
      {context === 'seance' && (
        <div className="voice-transcript" aria-live="polite">
          {liveText || <span>Le texte s’affiche ici environ toutes les minutes.</span>}
        </div>
      )}
      {warned && <p className="voice-text">Plus de 45 minutes enregistrées. Tout est sauvegardé au fur et à mesure.</p>}
      <button type="button" className="ui-btn primary" style={{ width: '100%' }} onClick={stopRecording}>Terminer et rédiger</button>
    </div>
    {guide && <VoiceGuide items={guide} text={liveText} />}
    </div>
  )

  if (state === 'transcribing' || state === 'generating') return (
    <div className="voice-live" role="status">
      {state === 'generating' ? <AiProgress size={76} /> : <KnodeRings size={76} />}
      <h3 className="voice-title">{state === 'transcribing' ? 'Transcription en cours' : 'Rédaction en cours'}</h3>
      <p className="voice-text">{phaseDetail || 'Restez sur cet écran, cela prend quelques instants.'}</p>
    </div>
  )

  if (state === 'error') {
    const rec = failed
    const saved = !!rec && rec.chunks.length > 0
    const transcription = rec?.fullTranscription
    return (
      <div className="ui-card pad ui-form">
        <div style={{ display: 'flex', gap: 12 }} role="alert">
          <IconAlertTriangle size={22} style={{ color: 'var(--danger)', flexShrink: 0, marginTop: 2 }} />
          <div>
            <h3 className="voice-title">{transcription ? 'La rédaction n’a pas abouti' : saved ? 'La transcription n’a pas abouti' : 'L’enregistrement n’a pas démarré'}</h3>
            <p className="voice-text">{/^(API \d|Réponse|Erreur réseau|OpenAI|Unexpected|\{)/i.test(error) ? 'Le service est momentanément indisponible.' : error}{saved && ' Votre enregistrement est conservé sur cet appareil.'}</p>
          </div>
        </div>
        <button type="button" className="ui-btn primary" onClick={() => { void retryFromError() }}>Réessayer</button>
        {transcription && onKeepText && rec && (
          <button type="button" className="ui-btn" onClick={() => { onKeepText(transcription); void deleteRecovery(rec.id).catch(() => {}); restart() }}>Garder le texte brut</button>
        )}
        {rec && recoveryHasAudio(rec) && <button type="button" className="ui-btn" onClick={() => downloadAudio(null)}>Télécharger l’audio</button>}
        {saved && <button type="button" className="ui-btn" onClick={restart}>Recommencer un enregistrement</button>}
      </div>
    )
  }

  if (state === 'done' && report) return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
        <p className="voice-text">Rédigé le {new Date(report.generatedAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}. Relisez avant d’enregistrer.</p>
        <button type="button" className="ui-btn small" onClick={restart}>Recommencer</button>
      </div>
      <div className="ui-form">
        {report.sections.map(s => (
          <div key={s.id}>
            <span className="ui-label">{s.titre}</span>
            <DictableTextarea aria-label={s.titre} value={s.contenu} onChange={e => updateSection(s.id, e.target.value)} rows={3} placeholder="Non renseigné" textareaStyle={{ width: '100%' }} />
          </div>
        ))}
      </div>
      {report.transcription?.trim() && (
        <details className="ui-details" style={{ marginTop: 18 }}>
          <summary>Transcription<IconChevronDown size={18} /></summary>
          <p style={{ whiteSpace: 'pre-wrap' }}>{report.transcription}</p>
        </details>
      )}
    </div>
  )

  return null
}

const VOICE_CHOICES: { id: VocalContext; title: string; text: string }[] = [
  { id: 'dictee', title: 'Dicter après', text: 'Vous résumez en une ou deux minutes.' },
  { id: 'seance', title: 'Enregistrer pendant', text: 'La séance est transcrite au fil de l’eau.' },
]

// ─── Transcription avec retry — protège des erreurs réseau et infra Vercel ──
// Stratégie defense-in-depth :
//   • Côté serveur (api/transcribe.ts) : 3 retries OpenAI sur 429/5xx
//   • Côté client (ici) : retries supplémentaires sur tout ce qui passe au-dessus
//     de Vercel (FUNCTION_INVOCATION_FAILED, cold start crash, OOM, gateway).
// On ne retente QUE les erreurs transitoires — les erreurs définitives (400, 401,
// 413 audio trop gros, 415 mauvais codec) propagent immédiatement.
async function transcribeWithRetry(blob: Blob, retries: number): Promise<string> {
  // Backoff exponentiel avec jitter — capé à 12s pour rester raisonnable côté UX.
  // Ex: attempts 0..5 → ~1s, ~2s, ~4s, ~8s, ~12s, ~12s entre chaque retry.
  const baseDelay = (attempt: number): number => {
    const exp = Math.min(12_000, 1000 * Math.pow(2, attempt))
    const jitter = Math.random() * 0.3 * exp // ±30% pour casser les thundering herds
    return Math.round(exp + jitter)
  }

  let lastErr: Error | null = null
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await transcribeAudio(blob)
    } catch (e) {
      lastErr = e as Error
      const isTransient = lastErr instanceof TranscriptionTransientError
      // Erreur définitive → on s'arrête tout de suite (aucun retry n'aidera)
      if (!isTransient) {
        console.error(`[vocal] transcription definitive error (no retry):`, lastErr.message)
        throw lastErr
      }
      console.warn(`[vocal] transcription attempt ${attempt + 1}/${retries + 1} failed:`, lastErr.message)
      if (attempt < retries) {
        await new Promise(r => setTimeout(r, baseDelay(attempt)))
      }
    }
  }
  throw lastErr ?? new Error('Transcription échouée')
}

/** Reprend une rédaction échouée, sauf si le serveur l'a refusée définitivement. */
async function withRetry<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run()
    } catch (e) {
      if (attempt === 2 || /API 4(00|01|03|04)/.test((e as Error).message)) throw e
      await new Promise(resolve => setTimeout(resolve, 2000 * (attempt + 1)))
    }
  }
}
