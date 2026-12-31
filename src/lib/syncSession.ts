/**
 * Enchaînement de la synchro pour un praticien connecté.
 *
 * 1. Synchro complète : télécharge, fusionne avec l'appareil, envoie le reste.
 * 2. Ensuite, chaque changement local part après un court délai.
 * 3. Au moindre échec, nouvelle synchro complète, de plus en plus espacée.
 *
 * L'état (références, suppressions en attente) est enregistré sur l'appareil :
 * un travail hors ligne ou interrompu repart au prochain démarrage.
 */

import {
  downloadAll, erasePatientInCloud, fixPatientNames, hasPendingChanges, pushProfile, pushStore,
  type PatientMap,
} from './syncEngine'
import { baselineOf, hashRow, keysOf, mergeItems, type StoreBaseline } from './syncMerge'
import { profileToRow, SYNC_STORES, type LocalData, type StoreKey } from './syncStores'
import { stripDeadAnalyseIA } from './bilanAnalyseIAPurge'
import { deleteDocBlobs } from './documentStorage'
import { repairRecordNames } from '../utils/patientName'
import type { ProfileData } from '../types'

export type SyncStatus = 'idle' | 'syncing' | 'done' | 'error'

export interface SyncState {
  /** Praticien à qui appartiennent les données de cet appareil. */
  userId: string
  baselines: Partial<Record<StoreKey, StoreBaseline>>
  deleted: Partial<Record<StoreKey, string[]>>
  profileHash?: string
  /** Patients supprimés ici et encore à effacer du cloud. */
  erasedPatients?: string[]
  /** Leurs fichiers, à supprimer du stockage. */
  erasedFiles?: string[]
}

/** Calcule la nouvelle valeur d'un store à partir de sa valeur au moment d'écrire. */
export type StoreUpdate = <K extends keyof LocalData>(key: K, current: LocalData[K]) => LocalData[K]

export interface SyncDevice {
  read: () => LocalData
  /** Résout une fois la mise à jour visible par `read`. */
  update: (update: StoreUpdate) => Promise<void>
  loadState: () => Promise<SyncState | undefined>
  saveState: (state: SyncState) => Promise<void>
  isOnline: () => boolean
  onStatus: (status: SyncStatus) => void
}

export const PUSH_DELAY_MS = 3000
const RETRY_DELAYS_MS = [5_000, 15_000, 60_000, 300_000]

export const emptyState = (userId: string): SyncState => ({ userId, baselines: {}, deleted: {} })

/** Répare les anomalies laissées par d'anciennes versions de l'app. */
function normalize(key: keyof LocalData, value: LocalData[keyof LocalData]): LocalData[keyof LocalData] {
  if (key === 'profile' || key === 'dbExerciceBank') return value
  const repaired = repairRecordNames(value as Array<{ prenom?: string; patientKey?: string }>)
  return key === 'db' ? stripDeadAnalyseIA(repaired as LocalData['db']) : repaired as LocalData[StoreKey]
}

function mergeProfile(cloud: ProfileData, local: ProfileData, knownHash: string | undefined): ProfileData {
  if (knownHash !== undefined && hashRow(profileToRow(local)) !== knownHash) return local
  if (knownHash !== undefined) return { ...local, ...cloud }
  // Première synchro : le cloud prime, l'appareil complète ses champs vides.
  const filled = Object.entries(cloud).filter(([, v]) => (Array.isArray(v) ? v.length > 0 : Boolean(v)))
  // Compte dont le profil n'a jamais été rempli : la saisie en cours l'emporte.
  if (!cloud.nom) return { ...Object.fromEntries(filled), ...local }
  return { ...local, ...Object.fromEntries(filled) }
}

/** Reste-t-il sur l'appareil du travail que le cloud n'a pas ? */
export function hasUnsentWork(data: LocalData, state: SyncState): boolean {
  if (state.erasedPatients?.length) return true
  if (state.profileHash !== undefined && hashRow(profileToRow(data.profile)) !== state.profileHash) return true
  return SYNC_STORES.some(store => hasPendingChanges(store, data, state.baselines[store.key] ?? {}))
}

/** Fichiers présents sur cet appareil et pas encore enregistrés dans le cloud. */
export function countLocalOnlyFiles(data: Pick<LocalData, 'db' | 'dbPatientDocs' | 'dbPrescriptions'>): number {
  const files = [
    ...data.dbPatientDocs,
    ...data.db.flatMap(b => b.documents ?? []),
    ...data.dbPrescriptions.flatMap(p => (p.prescriptions ?? []).map(e => e.document)),
  ]
  return files.filter(f => f?.data && !f.storagePath).length
}

export class SyncSession {
  readonly patientMap: PatientMap = new Map()
  private readonly userId: string
  private readonly device: SyncDevice
  private state: SyncState
  private chain: Promise<unknown> = Promise.resolve()
  private saving: Promise<void> = Promise.resolve()
  private timer: ReturnType<typeof setTimeout> | undefined
  private previous: LocalData | undefined
  private synced = false
  private stopped = false
  private failures = 0

  constructor(userId: string, device: SyncDevice) {
    this.userId = userId
    this.device = device
    this.state = emptyState(userId)
  }

  start(): Promise<boolean> {
    return this.enqueue(async () => {
      const saved = await this.device.loadState() ?? emptyState(this.userId)
      // Une suppression demandée pendant ce chargement ne doit pas être oubliée.
      const { erasedPatients = [], erasedFiles = [] } = this.state
      this.state = {
        ...saved,
        erasedPatients: [...(saved.erasedPatients ?? []), ...erasedPatients],
        erasedFiles: [...(saved.erasedFiles ?? []), ...erasedFiles],
      }
      return this.syncAll()
    })
  }

  /** À appeler à chaque changement des données de l'appareil. */
  changed(): void {
    if (this.stopped) return
    const data = this.device.read()
    this.recordDeletions(data)
    this.previous = data
    if (this.synced) this.schedule(PUSH_DELAY_MS)
  }

  /** Envoie tout de suite. Renvoie true si le cloud est à jour. */
  flush(): Promise<boolean> {
    clearTimeout(this.timer)
    if (!this.device.isOnline()) return Promise.resolve(false)
    return this.enqueue(() => this.syncNow())
  }

  /** Efface aussi du cloud un patient déjà retiré de l'appareil. La demande survit à une coupure. */
  erasePatient(patientKey: string, files: string[]): void {
    this.state = {
      ...this.state,
      erasedPatients: [...new Set([...(this.state.erasedPatients ?? []), patientKey])],
      erasedFiles: [...new Set([...(this.state.erasedFiles ?? []), ...files])],
    }
    void this.saveState()
    this.schedule(0)
  }

  hasUnsentWork(): boolean {
    return !this.synced || hasUnsentWork(this.device.read(), this.state)
  }

  stop(): void {
    this.stopped = true
    clearTimeout(this.timer)
  }

  // ── Interne ───────────────────────────────────────────────────

  /** Une seule opération à la fois : deux envois ne peuvent pas s'entrecroiser. */
  private enqueue(task: () => Promise<boolean>): Promise<boolean> {
    const run = this.chain.then(() => (this.stopped ? false : task()))
    this.chain = run.catch(() => undefined)
    return run
  }

  private schedule(delay: number): void {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => { void this.enqueue(() => this.syncNow()) }, delay)
  }

  private syncNow(): Promise<boolean> {
    return this.synced ? this.attempt(() => this.pushChanges()) : this.syncAll()
  }

  private syncAll(): Promise<boolean> {
    return this.attempt(async () => {
      this.device.onStatus('syncing')
      await this.downloadAndMerge()
      if (!this.stopped) await this.pushChanges()
    })
  }

  private async attempt(task: () => Promise<void>): Promise<boolean> {
    try {
      await task()
      if (this.stopped) return false
      this.failures = 0
      this.device.onStatus('done')
      return true
    } catch (e) {
      if (this.stopped) return false
      console.error('[Sync]', e)
      // Après un échec on ignore ce que le cloud a retenu : on repart d'un téléchargement.
      this.synced = false
      const delay = RETRY_DELAYS_MS[Math.min(this.failures, RETRY_DELAYS_MS.length - 1)]
      this.failures += 1
      this.device.onStatus(this.device.isOnline() ? 'error' : 'idle')
      this.schedule(delay)
      return false
    }
  }

  /**
   * Passe avant tout téléchargement ou envoi : un patient recréé sous le même nom
   * doit partir sur une ligne neuve, pas sur celle qu'on efface.
   */
  private async eraseInCloud(): Promise<void> {
    for (const patientKey of this.state.erasedPatients ?? []) {
      const files = await erasePatientInCloud(this.userId, patientKey, this.patientMap)
      this.state = {
        ...this.state,
        erasedPatients: (this.state.erasedPatients ?? []).filter(k => k !== patientKey),
        erasedFiles: [...new Set([...(this.state.erasedFiles ?? []), ...files])],
      }
      await this.saveState()
    }
    const files = this.state.erasedFiles ?? []
    // Un fichier récalcitrant ne bloque pas la synchro : nouvel essai la fois suivante.
    if (files.length === 0 || !await deleteDocBlobs(files)) return
    this.state = { ...this.state, erasedFiles: (this.state.erasedFiles ?? []).filter(f => !files.includes(f)) }
    await this.saveState()
  }

  private async downloadAndMerge(): Promise<void> {
    await this.eraseInCloud()
    const cloud = await downloadAll(this.userId)
    if (this.stopped) return
    const { baselines, deleted, profileHash } = this.state

    await this.device.update((key, current) => {
      if (key === 'profile') {
        return mergeProfile(cloud.data.profile, current as ProfileData, profileHash) as typeof current
      }
      const store = SYNC_STORES.find(s => s.key === key)!
      const local = { ...this.device.read(), [key]: normalize(key, current) }
      const merged = mergeItems(
        store.toItems(cloud.data), store.toItems(local),
        baselines[store.key], new Set(deleted[store.key] ?? []), store,
      )
      return store.fromItems(merged, local) as typeof current
    })
    if (this.stopped) return

    this.patientMap.clear()
    for (const [k, id] of cloud.patientMap) this.patientMap.set(k, id)
    this.state = {
      ...this.state,
      userId: this.userId,
      baselines: Object.fromEntries(SYNC_STORES.map(s => [s.key, baselineOf(s.toItems(cloud.data), s)])),
      deleted: {},
      profileHash: hashRow(profileToRow(cloud.data.profile)),
    }
    this.previous = this.device.read()
    this.synced = true
    await this.saveState()
    if (cloud.misspelled.length > 0) await fixPatientNames(this.userId, cloud.misspelled)
  }

  private async pushChanges(): Promise<void> {
    await this.eraseInCloud()
    const data = this.device.read()
    const errors: unknown[] = []
    let sent = false

    const profileHash = hashRow(profileToRow(data.profile))
    if (profileHash !== this.state.profileHash) {
      this.device.onStatus('syncing')
      try {
        await pushProfile(this.userId, data.profile)
        this.state = { ...this.state, profileHash }
        sent = true
      } catch (e) { errors.push(e) }
    }

    for (const store of SYNC_STORES) {
      if (this.stopped) return
      const baseline = this.state.baselines[store.key] ?? {}
      if (!hasPendingChanges(store, data, baseline)) continue
      this.device.onStatus('syncing')
      try {
        const next = await pushStore(this.userId, store, data, baseline, this.patientMap)
        if (!next) continue
        const stillPending = (this.state.deleted[store.key] ?? []).filter(k => next[k])
        this.state = {
          ...this.state,
          baselines: { ...this.state.baselines, [store.key]: next },
          deleted: { ...this.state.deleted, [store.key]: stillPending },
        }
        sent = true
      } catch (e) { errors.push(e) } // un store en échec ne bloque pas les autres
    }

    if (sent && !this.stopped) await this.saveState()
    if (errors.length > 0) throw errors.length === 1 ? errors[0] : new AggregateError(errors, `${errors.length} envois en échec`)
  }

  /** Retient les fiches que l'utilisateur vient de supprimer, pour ne pas les faire revenir. */
  private recordDeletions(data: LocalData): void {
    const before = this.previous
    if (!before) return
    let changed = false
    const deleted = { ...this.state.deleted }
    for (const store of SYNC_STORES) {
      if (before[store.key] === data[store.key]) continue
      const known = this.state.baselines[store.key]
      if (!known) continue
      const now = keysOf(store.toItems(data), store)
      const pending = new Set((deleted[store.key] ?? []).filter(k => !now.has(k)))
      for (const key of keysOf(store.toItems(before), store)) {
        if (!now.has(key) && known[key]) pending.add(key)
      }
      const next = [...pending]
      if (next.join() === (deleted[store.key] ?? []).join()) continue
      deleted[store.key] = next
      changed = true
    }
    if (!changed) return
    this.state = { ...this.state, deleted }
    void this.saveState()
  }

  private saveState(): Promise<void> {
    this.saving = this.saving
      .then(() => this.device.saveState(this.state))
      .catch(e => { console.error('[Sync] état non enregistré:', e) })
    return this.saving
  }
}
