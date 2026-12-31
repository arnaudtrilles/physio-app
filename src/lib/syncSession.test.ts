import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { FakeSupabase } from '../test/fakeSupabase'

const holder = vi.hoisted(() => ({ cloud: null as unknown }))
vi.mock('./supabase', () => ({ get supabase() { return holder.cloud } }))

import { SyncSession, hasUnsentWork, type SyncState } from './syncSession'
import type { LocalData } from './syncStores'
import { ERASED_KEY, patientFiles, withoutPatient } from './patientErasure'

const emptyData = (): LocalData => ({
  db: [], dbIntermediaires: [], dbNotes: [], dbObjectifs: [], dbExerciceBank: [], dbPatientDocs: [],
  dbLetters: [], dbLetterAudit: [], dbAICallAudit: [], dbPrescriptions: [], dbClosedTreatments: [],
  profile: { nom: '', prenom: '', profession: 'Kinésithérapeute', photo: null },
})

/** Un appareil : ses données et son état survivent à un redémarrage de l'app. */
class Device {
  data = emptyData()
  state: SyncState | undefined
  status = ''
  session!: SyncSession
  readonly userId: string
  constructor(userId = 'u1') { this.userId = userId }

  async open() {
    this.session = new SyncSession(this.userId, {
      read: () => this.data,
      update: async change => {
        const next = { ...this.data } as Record<string, unknown>
        for (const key of Object.keys(next)) next[key] = change(key as keyof LocalData, next[key] as never)
        this.data = next as unknown as LocalData
        this.session.changed()
      },
      loadState: async () => structuredClone(this.state),
      saveState: async s => { this.state = structuredClone(s) },
      isOnline: () => !cloud.offline,
      onStatus: s => { this.status = s },
    })
    return this.session.start()
  }
  close() { this.session.stop() }
  async reopen() { this.close(); return this.open() }

  edit(patch: Partial<LocalData>) {
    this.data = { ...this.data, ...patch }
    this.session.changed()
  }
}

let cloud: FakeSupabase
const patient = { nom: 'DUPONT', prenom: 'Hélène', dateNaissance: '01/02/1980' }
const bilan = (over: Partial<LocalData['db'][0]> = {}): LocalData['db'][0] => ({
  id: 1, ...patient, dateBilan: '10/01/2026', zoneCount: 1, zone: 'Épaule Droite', bilanType: 'epaule',
  status: 'complet', notes: 'v1', ...over,
})
const settle = (ms = 3000) => vi.advanceTimersByTimeAsync(ms)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime('2026-01-15T10:00:00Z')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  cloud = new FakeSupabase('u1', 'u2')
  holder.cloud = cloud
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

function fullDossier(): LocalData {
  const at = '2026-01-10T09:30:00.123Z'
  const key = 'DUPONT Hélène'
  return {
    db: [bilan({
      createdAt: at, sexe: 'feminin', evn: 6, bilanData: { douleur: { evnPire: 6, b: null } }, diagnosticPhysio: 'Conflit',
      compteRendu: { generatedAt: at, sourceHash: 'x', data: {} as never },
      documents: [{ name: 'radio.jpg', mimeType: 'image/jpeg', data: 'BASE64', addedAt: at }],
    })],
    dbIntermediaires: [{ id: 2, patientKey: key, ...patient, dateBilan: '12/01/2026', zone: 'Épaule Droite', bilanType: 'epaule', type: 'sortie', data: { x: 1 }, createdAt: at }],
    dbNotes: [{ id: 3, patientKey: key, ...patient, dateSeance: '11/01/2026', numSeance: '1', bilanType: 'epaule', createdAt: at, data: { eva: '4', observance: '', evolution: '', noteSubjective: 'ok', interventions: [], detailDosage: '', tolerance: '', toleranceDetail: '', prochaineEtape: [], notePlan: '' } }],
    dbObjectifs: [{ id: 4, patientKey: key, zone: 'Épaule', titre: 'T', cible: 'C', dateCible: '', status: 'en_cours', createdAt: '10/01/2026' }],
    dbExerciceBank: [{ id: 'pont', nom: 'Pont', zone: 'Dos', bilanType: 'lombaire', objectif: '', positionDepart: '', mouvement: '', dosage: '', limiteSecurite: '', firstSeenAt: at, lastSeenAt: at, occurrences: 2 }],
    dbPatientDocs: [{ id: 'd1', patientKey: key, name: 'irm.pdf', mimeType: 'application/pdf', data: 'PDF', addedAt: at }],
    dbLetters: [{ id: 5, patientKey: key, type: 'suivi', createdAt: at, updatedAt: at, formData: { nomPatient: 'DUPONT' } as never, contenu: 'Cher confrère', titreAffichage: 'S', status: 'final' }],
    dbLetterAudit: [{ id: 6, timestamp: at, letterId: 5, patientKey: key, type: 'suivi', pseudonymized: true, piiWarningsCount: 0, modelUsed: 'm', resultLength: 3 }],
    dbAICallAudit: [{ id: 7, timestamp: at, category: 'letter', patientKey: key, pseudonymized: true, scrubReplacements: 0, hasDocuments: false, documentsCount: 0, documentsUnmasked: 0, modelUsed: 'm', promptLength: 1, resultLength: 1, success: true }],
    dbPrescriptions: [{ patientKey: key, seancesAnterieures: 2, prescriptions: [{ id: 8, nbSeances: 9, datePrescription: '09/01/2026', prescripteur: 'Martin', createdAt: at, document: { data: 'SCAN', mimeType: 'image/jpeg', name: 'o.jpg' } }] }],
    dbClosedTreatments: [{ id: 9, patientKey: key, bilanType: 'genou', closedAt: at }],
    profile: { nom: 'KINE', prenom: 'Léa', profession: 'Physiothérapeute', photo: null },
  }
}

describe('aller-retour complet', () => {
  it('n’a plus rien à envoyer ni à modifier après une première synchro, même redémarrée', async () => {
    const a = new Device()
    a.data = fullDossier()
    expect(await a.open()).toBe(true)
    const sizes = Object.fromEntries([...cloud.tables].map(([t, r]) => [t, r.length]))
    expect(sizes).toMatchObject({ patients: 1, bilans: 1, letters: 1, letter_audit: 1, ai_call_audit: 1, prescriptions: 1, closed_treatments: 1, patient_documents: 1 })

    cloud.writes = []
    await a.reopen()
    await settle()
    await a.reopen()
    expect(cloud.writes).toEqual([])
    expect(a.session.hasUnsentWork()).toBe(false)
  })

  it('restitue tout sur un appareil neuf, dates et compte rendu compris', async () => {
    const a = new Device()
    a.data = fullDossier()
    await a.open()
    vi.setSystemTime('2026-03-01T10:00:00Z')
    const b = new Device()
    await b.open()
    expect(b.data.db[0]).toMatchObject({ prenom: 'Hélène', sexe: 'feminin', diagnosticPhysio: 'Conflit', compteRendu: { sourceHash: 'x' }, bilanData: { douleur: { evnPire: 6 } } })
    expect(b.data.dbIntermediaires[0].type).toBe('sortie')
    expect(b.data.profile).toMatchObject({ nom: 'KINE', profession: 'Physiothérapeute' })
    for (const iso of [b.data.dbLetters[0].createdAt, b.data.dbAICallAudit[0].timestamp, b.data.dbLetterAudit[0].timestamp, b.data.dbClosedTreatments[0].closedAt]) {
      expect(new Date(iso).toISOString()).toBe('2026-01-10T09:30:00.123Z')
    }
    cloud.writes = []
    await settle()
    expect(cloud.writes).toEqual([])
  })

  it('garde les fichiers de l’appareil, absents du cloud', async () => {
    const a = new Device()
    a.data = fullDossier()
    await a.open()
    await a.reopen()
    expect(a.data.db[0].documents?.[0].data).toBe('BASE64')
    expect(a.data.dbPatientDocs[0].data).toBe('PDF')
    expect(a.data.dbPrescriptions[0].prescriptions[0].document?.data).toBe('SCAN')
  })
})

describe('échecs et hors-ligne', () => {
  it('renvoie automatiquement un envoi en échec', async () => {
    const a = new Device()
    await a.open()
    cloud.failures = ['insert:bilans']
    a.edit({ db: [bilan()] })
    await settle()
    expect(a.status).toBe('error')
    expect(cloud.rows('bilans')).toHaveLength(0)
    await settle(5000)
    expect(cloud.rows('bilans')).toHaveLength(1)
    expect(a.status).toBe('done')
  })

  it('ne vide jamais le cloud quand l’ajout échoue', async () => {
    const a = new Device()
    await a.open()
    a.edit({ db: [bilan()] })
    await settle()
    cloud.failures = ['insert:bilans']
    a.edit({ db: [bilan({ zone: 'Genou', bilanType: 'genou' })] })
    await settle()
    expect(cloud.rows('bilans')).toHaveLength(1)
  })

  it('conserve modifications, ajouts et suppressions faits hors ligne puis app fermée', async () => {
    const a = new Device()
    await a.open()
    a.edit({ db: [bilan(), bilan({ id: 2, dateBilan: '11/01/2026' })] })
    await settle()
    cloud.offline = true
    a.edit({ db: [bilan({ notes: 'hors ligne' }), bilan({ id: 3, dateBilan: '12/01/2026' })] })
    await settle()
    a.close()
    cloud.offline = false
    await a.open()
    const rows = cloud.rows('bilans')
    expect(rows.map(r => r.date_bilan).sort()).toEqual(['10/01/2026', '12/01/2026'])
    expect(rows.find(r => r.date_bilan === '10/01/2026')?.notes).toBe('hors ligne')
    expect(a.data.db).toHaveLength(2)
  })

  it('un téléchargement partiel n’efface rien', async () => {
    const a = new Device()
    await a.open()
    a.edit({ db: [bilan()] })
    await settle()
    cloud.failures = ['select:bilans']
    expect(await a.reopen()).toBe(false)
    expect(a.data.db).toHaveLength(1)
    expect(cloud.rows('bilans')).toHaveLength(1)
  })

  it('un stockage local évincé n’est pas pris pour une suppression', async () => {
    const a = new Device()
    await a.open()
    a.edit({ db: [bilan()] })
    await settle()
    a.data = { ...a.data, db: [] }
    await a.reopen()
    expect(a.data.db).toHaveLength(1)
    expect(cloud.rows('bilans')).toHaveLength(1)
  })

  it('un store en échec ne bloque pas les autres', async () => {
    const a = new Device()
    await a.open()
    cloud.failures = ['insert:bilans']
    const full = fullDossier()
    a.edit({ db: full.db, dbNotes: full.dbNotes })
    await settle()
    expect(cloud.rows('notes_seance')).toHaveLength(1)
  })
})

describe('deux appareils', () => {
  async function pair() {
    const a = new Device(), b = new Device()
    await a.open()
    a.edit({ db: [bilan()] })
    await settle()
    await b.open()
    return { a, b }
  }

  it('n’écrase pas le bilan créé sur l’autre appareil', async () => {
    const { a, b } = await pair()
    a.edit({ db: [...a.data.db, bilan({ id: 2, dateBilan: '11/01/2026' })] })
    await settle()
    b.edit({ db: [...b.data.db, bilan({ id: 2, dateBilan: '12/01/2026' })] })
    await settle()
    expect(cloud.rows('bilans')).toHaveLength(3)
    await a.reopen()
    expect(a.data.db).toHaveLength(3)
    expect(new Set(a.data.db.map(r => r.id)).size).toBe(3)
  })

  it('propage modifications et suppressions', async () => {
    const { a, b } = await pair()
    a.edit({ db: [bilan({ notes: 'v2' })] })
    await settle()
    await b.reopen()
    expect(b.data.db[0].notes).toBe('v2')
    b.edit({ db: [] })
    await settle()
    await a.reopen()
    expect(a.data.db).toEqual([])
    expect(cloud.rows('bilans')).toEqual([])
  })

  it('garde la fiche supprimée ici mais modifiée ailleurs entre-temps', async () => {
    const { a, b } = await pair()
    cloud.offline = true
    b.edit({ db: [] })
    b.close()
    cloud.offline = false
    a.edit({ db: [bilan({ notes: 'v2' })] })
    await settle()
    await b.open()
    expect(b.data.db[0].notes).toBe('v2')
  })
})

describe('données héritées', () => {
  it('répare les prénoms accentués déformés, sans dédoubler le patient', async () => {
    cloud.rows('patients').push({ id: 'p1', practitioner_id: 'u1', nom: 'DUPONT', prenom: 'HéLèNe', date_naissance: '01/02/1980' })
    cloud.rows('bilans').push({ id: 1, practitioner_id: 'u1', patient_id: 'p1', date_bilan: '10/01/2026', bilan_type: 'epaule', zone: 'Épaule Droite', notes: 'v1' })
    const a = new Device()
    a.data = { ...emptyData(), db: [bilan({ prenom: 'HéLèNe' })] }
    await a.open()
    expect(a.data.db.map(b => b.prenom)).toEqual(['Hélène'])
    expect(cloud.rows('patients').map(p => p.prenom)).toEqual(['Hélène'])
  })

  it('résorbe les doublons stricts', async () => {
    cloud.rows('patients').push({ id: 'p1', practitioner_id: 'u1', nom: 'DUPONT', prenom: 'Hélène', date_naissance: '01/02/1980' })
    for (const id of [1, 2]) cloud.rows('bilans').push({ id, practitioner_id: 'u1', patient_id: 'p1', date_bilan: '10/01/2026', bilan_type: 'epaule', zone: 'Genou' })
    const a = new Device()
    await a.open()
    expect(a.data.db).toHaveLength(1)
    expect(cloud.rows('bilans')).toHaveLength(1)
  })

  it('rattache un nom composé au bon patient', async () => {
    const a = new Device()
    await a.open()
    a.edit({ dbObjectifs: [{ ...fullDossier().dbObjectifs[0], patientKey: 'LE GALL Anne Marie' }] })
    await settle()
    expect(cloud.rows('patients')[0]).toMatchObject({ nom: 'LE GALL', prenom: 'Anne Marie' })
  })
})

describe('hasUnsentWork', () => {
  it('distingue un appareil à jour d’un appareil avec du travail non envoyé', async () => {
    const a = new Device()
    await a.open()
    a.edit({ db: [bilan()] })
    await settle()
    expect(hasUnsentWork(a.data, a.state!)).toBe(false)
    expect(hasUnsentWork({ ...a.data, db: [bilan({ notes: 'v2' })] }, a.state!)).toBe(true)
  })
})

describe('suppression définitive d\'un patient', () => {
  const KEY = 'DUPONT Hélène'
  const CHILDREN = ['bilans', 'bilans_intermediaires', 'notes_seance', 'objectifs', 'prescriptions', 'closed_treatments', 'letters', 'patient_documents']
  const other = bilan({ id: 50, nom: 'MARTIN', prenom: 'Luc', dateNaissance: '03/03/1970' })

  const dossier = (): LocalData => {
    const d = fullDossier()
    d.db.push(other)
    d.dbPatientDocs[0].storagePath = 'u1/patient-doc/irm.pdf'
    d.db[0].documents![0].storagePath = 'u1/bilan-1/radio.jpg'
    d.dbPrescriptions[0].prescriptions[0].document!.storagePath = 'u1/ordonnance/o.jpg'
    return d
  }
  const erase = (device: Device) => {
    const files = patientFiles(device.data, KEY)
    const data = Object.fromEntries(Object.entries(device.data)
      .map(([k, v]) => [k, withoutPatient(k as keyof LocalData, v as never, KEY)])) as unknown as LocalData
    device.session.erasePatient(KEY, files)
    device.edit(data)
  }
  const expectGone = () => {
    expect(cloud.rows('patients').map(p => p.nom)).toEqual(['MARTIN'])
    for (const t of CHILDREN.filter(c => c !== 'bilans')) expect(cloud.rows(t), t).toEqual([])
    expect(cloud.rows('bilans')).toHaveLength(1)
    expect([...cloud.removedFiles].sort()).toEqual(['u1/bilan-1/radio.jpg', 'u1/ordonnance/o.jpg', 'u1/patient-doc/irm.pdf'])
    expect(JSON.stringify([...cloud.tables.values()])).not.toContain('DUPONT')
  }

  it('efface tout dans le cloud, fichiers compris, sans toucher aux autres patients', async () => {
    const a = new Device()
    a.data = dossier()
    await a.open()
    erase(a)
    await settle()
    expectGone()
    expect(cloud.rows('ai_call_audit').map(r => r.patient_key)).toEqual([ERASED_KEY])
    expect(a.session.hasUnsentWork()).toBe(false)
    await a.reopen()
    expect(a.data.db.map(b => b.nom)).toEqual(['MARTIN'])
  })

  it('aboutit au redémarrage quand la suppression a été faite hors ligne', async () => {
    const a = new Device()
    a.data = dossier()
    await a.open()
    cloud.offline = true
    erase(a)
    await settle()
    expect(a.session.hasUnsentWork()).toBe(true)
    a.close()
    cloud.offline = false
    await a.open()
    expectGone()
    expect(a.data.db.map(b => b.nom)).toEqual(['MARTIN'])
  })

  it('disparaît aussi des autres appareils', async () => {
    const a = new Device()
    a.data = dossier()
    await a.open()
    const b = new Device()
    await b.open()
    expect(b.data.db).toHaveLength(2)
    erase(a)
    await settle()
    await b.reopen()
    expect(b.data.db.map(r => r.nom)).toEqual(['MARTIN'])
    expect(b.data.dbNotes).toEqual([])
    expectGone()
  })

  it('un patient recréé aussitôt sous le même nom n\'est pas emporté', async () => {
    const a = new Device()
    a.data = dossier()
    await a.open()
    erase(a)
    a.edit({ db: [...a.data.db, bilan({ id: 99, dateBilan: '15/01/2026', notes: 'nouveau' })] })
    await settle()
    expect(cloud.rows('bilans').map(r => r.notes).sort()).toEqual(['nouveau', 'v1'])
    await a.reopen()
    expect(a.data.db.map(r => r.id).sort()).toEqual([50, 99])
  })

  it('réessaie les fichiers sans bloquer la synchro', async () => {
    const a = new Device()
    a.data = dossier()
    await a.open()
    cloud.failures.push('remove:files')
    erase(a)
    await settle()
    expect(a.status).toBe('done')
    expect(cloud.removedFiles).toEqual([])
    cloud.failures = []
    await a.reopen()
    expectGone()
  })
})
