import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, createElement, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { User } from '@supabase/supabase-js'
import type { BilanRecord } from '../types'
import type { LocalData } from '../lib/syncStores'
import { FakeSupabase } from '../test/fakeSupabase'

// Le hook réel sur un Supabase et un IndexedDB en mémoire.
const holder = vi.hoisted(() => ({ cloud: null as unknown, idb: new Map<string, unknown>() }))
vi.mock('../lib/supabase', () => ({ get supabase() { return holder.cloud } }))
vi.mock('./useIndexedDB', () => ({
  idbGet: async (k: string) => structuredClone(holder.idb.get(k)),
  idbSet: async (k: string, v: unknown) => { holder.idb.set(k, structuredClone(v)) },
  localWritesSaved: async () => true,
}))

import { useSync } from './useSync'

const noop = () => {}
const makeUser = (id: string) => ({ id }) as User
const bilan = (over: Partial<BilanRecord> = {}): BilanRecord => ({
  id: 1, nom: 'DUPONT', prenom: 'Jean', dateNaissance: '', dateBilan: '10/01/2026', zoneCount: 1, notes: 'v1', ...over,
})
const initial = (): LocalData => ({
  db: [], dbIntermediaires: [], dbNotes: [], dbObjectifs: [], dbExerciceBank: [], dbPatientDocs: [],
  dbLetters: [], dbLetterAudit: [], dbAICallAudit: [], dbPrescriptions: [], dbClosedTreatments: [],
  profile: { nom: '', prenom: '', profession: 'Kinésithérapeute', photo: null },
})

let cloud: FakeSupabase
let root: Root
let start: LocalData
const onSafe = vi.fn()
const seen = {} as { sync: ReturnType<typeof useSync>; data: LocalData; setDb: (v: BilanRecord[]) => void }

function Harness({ user }: { user: User | null }) {
  const [db, setDb] = useState(start.db)
  const [dbIntermediaires, setDbIntermediaires] = useState(start.dbIntermediaires)
  const [dbNotes, setDbNotes] = useState(start.dbNotes)
  const [dbObjectifs, setDbObjectifs] = useState(start.dbObjectifs)
  const [dbExerciceBank, setDbExerciceBank] = useState(start.dbExerciceBank)
  const [dbPatientDocs, setDbPatientDocs] = useState(start.dbPatientDocs)
  const [dbLetters, setDbLetters] = useState(start.dbLetters)
  const [dbLetterAudit, setDbLetterAudit] = useState(start.dbLetterAudit)
  const [dbAICallAudit, setDbAICallAudit] = useState(start.dbAICallAudit)
  const [dbPrescriptions, setDbPrescriptions] = useState(start.dbPrescriptions)
  const [dbClosedTreatments, setDbClosedTreatments] = useState(start.dbClosedTreatments)
  const [profile, setProfile] = useState(start.profile)
  const data = {
    db, dbIntermediaires, dbNotes, dbObjectifs, dbExerciceBank, dbPatientDocs,
    dbLetters, dbLetterAudit, dbAICallAudit, dbPrescriptions, dbClosedTreatments, profile,
  }
  const sync = useSync({
    user, allDataLoaded: true, ...data,
    setDb, setDbIntermediaires, setDbNotes, setDbObjectifs, setDbExerciceBank, setDbPatientDocs,
    setDbLetters, setDbLetterAudit, setDbAICallAudit, setDbPrescriptions, setDbClosedTreatments, setProfile,
  }, onSafe)
  Object.assign(seen, { sync, data, setDb })
  return null
}

const render = (user: User | null) => act(async () => { root.render(createElement(Harness, { user })) })
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const edit = (db: BilanRecord[]) => act(async () => { seen.setDb(db) })
const notes = () => cloud.rows('bilans').map(r => r.notes)

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  // Strict minimum lu par react-dom et par le hook.
  vi.stubGlobal('window', { document: { activeElement: null }, HTMLIFrameElement: class {}, addEventListener: noop, removeEventListener: noop })
  vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: noop, removeEventListener: noop })
  vi.stubGlobal('navigator', { onLine: true })
  const container = { nodeType: 1, tagName: 'DIV', namespaceURI: 'http://www.w3.org/1999/xhtml', addEventListener: noop, removeEventListener: noop, textContent: '' } as Record<string, unknown>
  container.ownerDocument = { nodeType: 9, addEventListener: noop, removeEventListener: noop }
  root = createRoot(container as unknown as HTMLElement)
  cloud = new FakeSupabase('u1', 'u2')
  holder.cloud = cloud
  holder.idb.clear()
  onSafe.mockReset()
  start = initial()
})

afterEach(async () => {
  await act(async () => { root.unmount() })
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('useSync', () => {
  it('envoie les données de l’appareil puis chaque changement', async () => {
    start.db = [bilan()]
    await render(makeUser('u1'))
    await advance(0)
    expect(notes()).toEqual(['v1'])
    expect(seen.sync.syncStatus).toBe('done')
    await edit([bilan({ notes: 'v2' })])
    await advance(1000)
    await render(makeUser('u1')) // session rafraîchie : même compte, nouvel objet
    await advance(3000)
    expect(notes()).toEqual(['v2'])
  })

  it('n’envoie rien après la déconnexion', async () => {
    await render(makeUser('u1'))
    await advance(0)
    await edit([bilan()])
    await render(null)
    await advance(10_000)
    expect(notes()).toEqual([])
  })

  it('enregistre tout de suite avant de quitter, et le dit quand c’est impossible', async () => {
    await render(makeUser('u1'))
    await advance(0)
    await edit([bilan()])
    let saved: boolean | undefined
    await act(async () => { saved = await seen.sync.saveBeforeLeaving() })
    expect(saved).toBe(true)
    expect(notes()).toEqual(['v1'])

    cloud.offline = true
    vi.spyOn(console, 'error').mockImplementation(noop)
    await edit([bilan({ notes: 'v2' })])
    await act(async () => { saved = await seen.sync.saveBeforeLeaving() })
    expect(saved).toBe(false)
  })

  it('ne mélange jamais le travail non envoyé d’un autre compte', async () => {
    start.db = [bilan()]
    holder.idb.set('physio_sync_state', { userId: 'u1', baselines: {}, deleted: {} })
    await render(makeUser('u2'))
    await advance(5000)
    expect(seen.sync.dataOwner).toBe('other')
    expect(cloud.writes).toEqual([])
    expect(onSafe).not.toHaveBeenCalled()
  })

  it('efface l’appareil si l’autre compte avait tout enregistré', async () => {
    holder.idb.set('physio_sync_state', { userId: 'u1', baselines: {}, deleted: {} })
    await render(makeUser('u2'))
    await advance(0)
    expect(onSafe).toHaveBeenCalledOnce()
    expect(cloud.writes).toEqual([])
  })
})
