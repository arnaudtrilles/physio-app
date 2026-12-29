import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { User } from '@supabase/supabase-js'
import type { BilanRecord, NoteSeanceRecord, ProfileData } from '../types'

// Cloud simulé : on observe uniquement ce que useSync envoie, table par table.
const cloud = vi.hoisted(() => ({ replaceStore: vi.fn() }))
vi.mock('../lib/syncEngine', () => {
  const same = (rows: unknown[]) => rows
  return {
    hasCloudData: async () => true,
    uploadAll: async () => {},
    downloadAll: async () => ({
      data: { db: [], dbIntermediaires: [], dbNotes: [], dbObjectifs: [] },
      patientMap: new Map(),
    }),
    deduplicateLocalData: (d: unknown) => d,
    mergeWithLocalDocs: (_cloud: unknown, local: unknown) => local,
    detectUnionedStores: () => ({}),
    syncProfile: async () => {},
    ensurePatient: async () => {},
    replaceStore: cloud.replaceStore,
    convertBilans: same, convertIntermediaires: same, convertNotes: same,
    convertObjectifs: same, convertClosedTreatments: same, convertExerciceBank: same,
  }
})

import { useSync } from './useSync'

type Params = Parameters<typeof useSync>[0]

const noop = () => {}
const makeUser = (id: string) => ({ id }) as User
const bilan = (notes: string) => [{ id: 1, notes }] as unknown as BilanRecord[]
const note = (resume: string) => [{ id: 1, resume }] as unknown as NoteSeanceRecord[]

let params: Params
let root: Root

function Harness(p: Params) {
  useSync(p)
  return null
}

async function update(patch: Partial<Params>) {
  params = { ...params, ...patch }
  await act(async () => { root.render(createElement(Harness, params)) })
}

const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const pushes = () => cloud.replaceStore.mock.calls.map(([userId, table, rows]) => ({ userId, table, rows }))

beforeEach(async () => {
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  // Strict minimum lu par react-dom.
  vi.stubGlobal('window', { document: { activeElement: null }, HTMLIFrameElement: class {} })
  cloud.replaceStore.mockReset().mockResolvedValue(undefined)
  // Le composant ne rend rien : un conteneur factice suffit, sans DOM.
  const container = { nodeType: 1, tagName: 'DIV', namespaceURI: 'http://www.w3.org/1999/xhtml', addEventListener: noop, removeEventListener: noop, textContent: '' } as Record<string, unknown>
  container.ownerDocument = { nodeType: 9, addEventListener: noop, removeEventListener: noop }
  root = createRoot(container as unknown as HTMLElement)
  params = {
    user: makeUser('u1'), allDataLoaded: true,
    db: [], setDb: noop, dbIntermediaires: [], setDbIntermediaires: noop,
    dbNotes: [], setDbNotes: noop, dbObjectifs: [], setDbObjectifs: noop,
    dbExerciceBank: [], setDbExerciceBank: noop, dbPatientDocs: [], setDbPatientDocs: noop,
    dbLetters: [], setDbLetters: noop, dbLetterAudit: [], setDbLetterAudit: noop,
    dbAICallAudit: [], setDbAICallAudit: noop, dbPrescriptions: [], setDbPrescriptions: noop,
    dbClosedTreatments: [], setDbClosedTreatments: noop,
    profile: {} as ProfileData, setProfile: noop,
  }
  await update({})
  // Consomme les marqueurs « vient du cloud » posés par la synchro initiale.
  await update({
    db: [], dbIntermediaires: [], dbNotes: [], dbObjectifs: [], dbExerciceBank: [],
    dbPatientDocs: [], dbLetters: [], dbLetterAudit: [], dbAICallAudit: [],
    dbPrescriptions: [], dbClosedTreatments: [], profile: {} as ProfileData,
  })
  await advance(3000)
  cloud.replaceStore.mockClear()
})

afterEach(async () => {
  await act(async () => { root.unmount() })
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('useSync — envois différés', () => {
  it('envoie les deux stores modifiés à moins de 3 s d’écart', async () => {
    await update({ db: bilan('modifié') })
    await advance(1000)
    await update({ dbNotes: note('modifiée') })
    await advance(3000)
    expect(pushes()).toEqual([
      { userId: 'u1', table: 'bilans', rows: bilan('modifié') },
      { userId: 'u1', table: 'notes_seance', rows: note('modifiée') },
    ])
  })

  it('n’envoie que la dernière version d’un store modifié plusieurs fois', async () => {
    await update({ db: bilan('v1') })
    await advance(1000)
    await update({ db: bilan('v2') })
    await advance(3000)
    expect(pushes()).toEqual([{ userId: 'u1', table: 'bilans', rows: bilan('v2') }])
  })

  it('conserve l’envoi en attente quand la session est rafraîchie', async () => {
    await update({ db: bilan('modifié') })
    await advance(1000)
    await update({ user: makeUser('u1') })
    await advance(3000)
    expect(pushes()).toHaveLength(1)
  })

  it('envoie le dernier journal quand courriers et journal changent en alternance', async () => {
    const letters = (contenu: string) => [{ contenu }] as unknown as Params['dbLetters']
    const audit = (type: string) => [{ type }] as unknown as Params['dbLetterAudit']
    await update({ dbLetterAudit: audit('ancien') })
    await advance(1000)
    await update({ dbLetters: letters('c'), dbLetterAudit: audit('récent') })
    await advance(3000)
    const auditPushes = pushes().filter(p => p.table === 'letter_audit')
    expect(auditPushes).toHaveLength(1)
    expect(auditPushes[0].rows).toMatchObject([{ type: 'récent' }])
    expect(pushes().filter(p => p.table === 'letters')).toHaveLength(1)
  })

  it('abandonne les envois en attente à la déconnexion', async () => {
    await update({ db: bilan('modifié') })
    await update({ user: null })
    await advance(3000)
    await update({ user: makeUser('u2') })
    await advance(3000)
    expect(pushes()).toEqual([])
  })
})
