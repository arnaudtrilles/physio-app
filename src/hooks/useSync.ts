/**
 * Relie l'état React (IndexedDB) à la session de synchro Supabase.
 * Toute la logique est dans `lib/syncSession`.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { SyncSession, hasUnsentWork, emptyState, type SyncState, type SyncStatus, type StoreUpdate } from '../lib/syncSession'
import type { PatientMap } from '../lib/syncEngine'
import type { LocalData } from '../lib/syncStores'
import { idbGet, idbSet, localWritesSaved } from './useIndexedDB'

export type { SyncStatus } from '../lib/syncSession'

type Setter<T> = (value: T | ((prev: T) => T)) => void
type Setters = { [K in keyof LocalData as `set${Capitalize<K>}`]: Setter<LocalData[K]> }

interface UseSyncParams extends LocalData, Setters {
  user: User | null
  allDataLoaded: boolean
}

/** À qui appartiennent les données de cet appareil ? */
export type DataOwner = 'checking' | 'current' | 'other'

const STATE_KEY = 'physio_sync_state'
const SIGN_OUT_TIMEOUT_MS = 15_000

const loadState = () => idbGet<SyncState>(STATE_KEY)

export function useSync(params: UseSyncParams, onForeignDataSafe: () => void) {
  const { user, allDataLoaded } = params
  const {
    db, dbIntermediaires, dbNotes, dbObjectifs, dbExerciceBank, dbPatientDocs,
    dbLetters, dbLetterAudit, dbAICallAudit, dbPrescriptions, dbClosedTreatments, profile,
  } = params
  const userId = user?.id

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')
  const [ownerCheck, setOwnerCheck] = useState<{ userId: string; owner: DataOwner } | null>(null)
  const [revision, setRevision] = useState(0)

  const latest = useRef<UseSyncParams>(params)
  const session = useRef<SyncSession | null>(null)
  const waitingForCommit = useRef<Array<() => void>>([])
  const patientMapRef = useRef<PatientMap>(new Map())
  const onSafe = useRef(onForeignDataSafe)

  // Doit précéder les autres effets : ils lisent `latest`.
  useEffect(() => {
    latest.current = params
    onSafe.current = onForeignDataSafe
  })

  // ── Propriétaire des données ────────────────────────────────

  useEffect(() => {
    if (!userId || !allDataLoaded) return
    let cancelled = false
    void loadState().catch(() => undefined).then(state => {
      if (cancelled) return
      if (!state || state.userId === userId) {
        setOwnerCheck({ userId, owner: 'current' })
        return
      }
      // Session précédente expirée sans déconnexion : rien n'a été effacé.
      if (hasUnsentWork(latest.current, state)) setOwnerCheck({ userId, owner: 'other' })
      else onSafe.current()
    })
    return () => { cancelled = true }
  }, [userId, allDataLoaded])

  const dataOwner: DataOwner = ownerCheck && ownerCheck.userId === userId ? ownerCheck.owner : 'checking'

  // ── Session de synchro ──────────────────────────────────────

  useEffect(() => {
    if (!userId || dataOwner !== 'current') return

    const update = (change: StoreUpdate) => new Promise<void>(resolve => {
      waitingForCommit.current.push(resolve)
      const p = latest.current
      p.setDb(prev => change('db', prev))
      p.setDbIntermediaires(prev => change('dbIntermediaires', prev))
      p.setDbNotes(prev => change('dbNotes', prev))
      p.setDbObjectifs(prev => change('dbObjectifs', prev))
      p.setDbExerciceBank(prev => change('dbExerciceBank', prev))
      p.setDbPatientDocs(prev => change('dbPatientDocs', prev))
      p.setDbLetters(prev => change('dbLetters', prev))
      p.setDbLetterAudit(prev => change('dbLetterAudit', prev))
      p.setDbAICallAudit(prev => change('dbAICallAudit', prev))
      p.setDbPrescriptions(prev => change('dbPrescriptions', prev))
      p.setDbClosedTreatments(prev => change('dbClosedTreatments', prev))
      p.setProfile(prev => change('profile', prev))
      setRevision(r => r + 1)
    })

    const current = new SyncSession(userId, {
      read: () => latest.current,
      update,
      loadState,
      // L'état ne doit jamais être en avance sur les données de l'appareil.
      saveState: async state => { if (await localWritesSaved()) await idbSet(STATE_KEY, state) },
      isOnline: () => navigator.onLine !== false,
      onStatus: setSyncStatus,
    })
    session.current = current
    patientMapRef.current = current.patientMap

    const claimed = loadState()
      .then(state => (state ? undefined : idbSet(STATE_KEY, emptyState(userId))))
      .catch(e => { console.error('[Sync] propriétaire non enregistré:', e) })
    void claimed.then(() => current.start())

    const flush = () => { void current.flush() }
    const flushIfHidden = () => { if (document.visibilityState === 'hidden' && current.hasUnsentWork()) flush() }
    window.addEventListener('online', flush)
    document.addEventListener('visibilitychange', flushIfHidden)
    return () => {
      window.removeEventListener('online', flush)
      document.removeEventListener('visibilitychange', flushIfHidden)
      current.stop()
      session.current = null
      setSyncStatus('idle')
    }
  }, [userId, dataOwner])

  useEffect(() => {
    session.current?.changed()
    waitingForCommit.current.splice(0).forEach(resolve => resolve())
  }, [db, dbIntermediaires, dbNotes, dbObjectifs, dbExerciceBank, dbPatientDocs, dbLetters,
      dbLetterAudit, dbAICallAudit, dbPrescriptions, dbClosedTreatments, profile, revision])

  /** Envoie ce qui reste avant de quitter. Renvoie true si le cloud a tout. */
  const saveBeforeLeaving = useCallback(async (): Promise<boolean> => {
    const current = session.current
    if (!current) return false
    const timeout = new Promise<boolean>(resolve => { setTimeout(() => resolve(false), SIGN_OUT_TIMEOUT_MS) })
    return (await Promise.race([current.flush(), timeout])) && !current.hasUnsentWork()
  }, [])

  const erasePatientFromCloud = useCallback((patientKey: string, files: string[]): boolean => {
    session.current?.erasePatient(patientKey, files)
    return session.current !== null
  }, [])

  // `patientMapRef` sert aux opérations directes sur le cloud (renommage).
  return { syncStatus, patientMapRef, dataOwner, saveBeforeLeaving, erasePatientFromCloud }
}
