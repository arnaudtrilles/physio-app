import { describe, expect, it } from 'vitest'
import type { BilanIntermediaireRecord, BilanRecord, NoteSeanceRecord } from '../types'
import { buildFollowUps, buildPatientOverviews, matchesPatient, timeAgo, type OverviewData } from './patientOverview'

const NOW = new Date(2026, 11, 31, 15).getTime()
const bilan = (over: Partial<BilanRecord>) => ({ id: 1, nom: 'MARTIN', prenom: 'Sophie', dateNaissance: '01/01/1980', dateBilan: '01/12/2026', zone: 'Genou', bilanType: 'genou', bilanData: {}, status: 'complet', ...over }) as BilanRecord
const note = (id: number, dateSeance: string, over: Partial<NoteSeanceRecord> = {}) => ({ id, patientKey: 'MARTIN Sophie', dateSeance, zone: 'Genou', bilanType: 'genou', numSeance: String(id), data: {}, ...over }) as NoteSeanceRecord
const data = (over: Partial<OverviewData>): OverviewData => ({ db: [], dbIntermediaires: [], dbNotes: [], dbPrescriptions: [], dbClosedTreatments: [], ...over })

describe('buildPatientOverviews', () => {
  it('résume un patient suivi', () => {
    const [p] = buildPatientOverviews(data({ db: [bilan({ pathologie: 'Entorse' })], dbNotes: [note(2, '05/12/2026'), note(3, '20/12/2026')] }))
    expect(p).toMatchObject({ key: 'MARTIN Sophie', activeZones: ['genou'], motif: 'Entorse', sessions: 3, unfinished: [], sinceReview: { zone: 'genou', sessions: 2 } })
    expect(new Date(p.lastVisit).getDate()).toBe(20)
  })

  it("n'invente ni zone ni séance pour une fiche créée sans bilan", () => {
    const [p] = buildPatientOverviews(data({ db: [bilan({ status: 'incomplet', bilanData: undefined })] }))
    expect(p).toMatchObject({ activeZones: [], sessions: 0, lastVisit: 0, unfinished: [] })
  })

  it('retire les prises en charge clôturées des zones actives', () => {
    const [p] = buildPatientOverviews(data({
      db: [bilan({})],
      dbClosedTreatments: [{ id: 9, patientKey: 'MARTIN Sophie', bilanType: 'genou', closedAt: '2026-12-20T10:00:00Z' }],
    }))
    expect(p).toMatchObject({ activeZones: [], allZones: ['genou'], sinceReview: null })
  })

  it('ne crée pas de patient à partir de séances orphelines (patient archivé)', () => {
    expect(buildPatientOverviews(data({ dbNotes: [note(2, '05/12/2026')] }))).toEqual([])
  })
})

describe('buildFollowUps', () => {
  const followUps = (over: Partial<OverviewData>) => buildFollowUps(buildPatientOverviews(data(over)), NOW).map(f => [f.reason, f.title])

  it('signale un bilan inachevé en priorité', () => {
    expect(followUps({ db: [bilan({ status: 'incomplet' })] })).toEqual([['unfinished', 'Bilan initial à terminer (01/12)']])
  })

  it('propose un nouveau point après dix séances sans bilan', () => {
    const notes = Array.from({ length: 10 }, (_, i) => note(i + 2, '20/12/2026'))
    expect(followUps({ db: [bilan({})], dbNotes: notes })).toEqual([['review', '10 séances depuis le dernier bilan']])
    const interm = { id: 50, patientKey: 'MARTIN Sophie', dateBilan: '28/12/2026', bilanType: 'genou', status: 'complet' } as BilanIntermediaireRecord
    expect(followUps({ db: [bilan({})], dbNotes: notes, dbIntermediaires: [interm] })).toEqual([])
  })

  it('signale un patient actif sans séance depuis trois semaines, pas un dossier ancien', () => {
    expect(followUps({ db: [bilan({})] })).toEqual([['silent', 'Pas de séance depuis 4 semaines']])
    expect(followUps({ db: [bilan({ dateBilan: '01/02/2026' })] })).toEqual([])
  })
})

it('timeAgo compte en jours de calendrier', () => {
  const at = (d: number, m = 11, y = 2026) => new Date(y, m, d).getTime()
  expect(timeAgo(at(31), NOW)).toBe("Aujourd'hui")
  expect(timeAgo(at(30), NOW)).toBe('Hier')
  expect(timeAgo(at(28), NOW)).toBe('Il y a 3 jours')
  expect(timeAgo(at(22), NOW)).toBe('Il y a 1 semaine')
  expect(timeAgo(at(1, 0, 2025), NOW)).toBe('Il y a 1 an')
  expect(timeAgo(0, NOW)).toBe('')
})

it('matchesPatient ignore accents, casse et ordre des mots', () => {
  const p = { key: 'LEFÈVRE Zoé', motif: 'Tendinopathie', allZones: ['epaule' as const] }
  expect(matchesPatient(p, 'zoe lefe')).toBe(true)
  expect(matchesPatient(p, 'epaule')).toBe(true)
  expect(matchesPatient(p, 'genou')).toBe(false)
  expect(matchesPatient(p, '')).toBe(true)
})
