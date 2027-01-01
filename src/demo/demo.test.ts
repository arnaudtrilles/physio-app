import { describe, expect, it } from 'vitest'
import { demoPatients } from './index'
import { getBilanType } from '../utils/bilanRouter'
import { parseFrDate } from '../utils/parseFrDate'
import { buildPatientOverviews } from '../utils/patientOverview'

const NOW = new Date(2027, 4, 19, 14, 32, 7)
const demo = demoPatients(NOW, traits => (traits.length ? 'data:image/png;base64,AAAA' : ''))
const key = (r: { nom: string; prenom: string }) => `${r.nom} ${r.prenom}`

/** Chemins des champs vides. */
const vides = (v: unknown, path = ''): string[] => {
  if (v === '' || v === undefined || v === null) return [path]
  if (typeof v !== 'object') return []
  return Object.entries(v).flatMap(([k, x]) => vides(x, path ? `${path}.${k}` : k))
}
/** Champs laissés vides à dessein : sans objet pour ce patient. */
const SANS_OBJET = /douleur(NocturneType)$|douleur\.(insomniante|derouillage)|stadeLipo|typeLipo|ceap|circoMI|volumeMI|ecartVolumiqueMI|bioImpedance|contentionMedicaleDegre|niveaux|bodyChart/

describe('patients de démonstration', () => {
  it('compte dix patients, avec des pathologies et des zones variées', () => {
    expect(demo.db).toHaveLength(10)
    expect(new Set(demo.db.map(key)).size).toBe(10)
    expect(new Set(demo.db.map(b => b.pathologie)).size).toBe(10)
    expect(new Set(demo.db.map(b => b.bilanType)).size).toBe(9)
  })

  it.each(demo.db.map(b => [key(b), b] as const))('%s : dossier complet et cohérent', (k, bilan) => {
    const suivis = demo.dbIntermediaires.filter(r => r.patientKey === k)
    const notes = demo.dbNotes.filter(r => r.patientKey === k)
    expect(suivis.map(r => r.type)).toEqual(['intermediaire', 'sortie'])
    expect(notes.length).toBeGreaterThanOrEqual(9)
    expect(notes.length + 3).toBeLessThanOrEqual(19)
    expect(getBilanType(bilan.zone!)).toBe(bilan.bilanType)

    const dates = [bilan.dateBilan, ...[...notes.map(n => [n.id, n.dateSeance] as const), ...suivis.map(s => [s.id, s.dateBilan] as const)].sort((a, b) => a[0] - b[0]).map(x => x[1])].map(parseFrDate)
    dates.forEach((ms, i) => {
      expect([0, 6]).not.toContain(new Date(ms).getDay())
      if (i) expect(ms).toBeGreaterThan(dates[i - 1])
      expect(ms).toBeLessThanOrEqual(NOW.getTime())
    })
    expect(dates.at(-1)).toBe(parseFrDate(suivis[1].dateBilan))
    expect(notes.map(n => n.numSeance)).toEqual(notes.map((_, i) => String(i + 1)))

    expect(vides(bilan.bilanData).filter(p => !SANS_OBJET.test(p))).toEqual([])
    expect(suivis.flatMap(s => vides(s.data))).toEqual([])
    expect(notes.flatMap(n => vides({ ...n.data, toleranceDetail: n.data.toleranceDetail || '-' }))).toEqual([])
    for (const s of ['diagnosticPhysio', 'notes', 'raisonnement'] as const) expect(bilan[s]).toBeTruthy()

    const sortie = suivis[1].data as { resumePEC: string }
    expect(sortie.resumePEC).toContain(`${notes.length} séances en `)
    expect(demo.dbObjectifs.filter(o => o.patientKey === k).length).toBeGreaterThanOrEqual(3)
    expect(demo.dbPrescriptions.some(p => p.patientKey === k)).toBe(true)
    expect(demo.dbPatientSexe[k]).toBe(bilan.sexe)
  })

  it('donne des identifiants uniques, différents à chaque chargement', () => {
    const ids = (d: typeof demo) => [...d.db, ...d.dbIntermediaires, ...d.dbNotes, ...d.dbObjectifs, ...d.dbPrescriptions.flatMap(p => p.prescriptions)].map(r => r.id)
    const premier = ids(demo), second = ids(demoPatients(new Date(NOW.getTime() + 60_000), () => ''))
    expect(new Set([...premier, ...second]).size).toBe(premier.length + second.length)
  })

  it('reste valable quel que soit le jour du chargement', () => {
    for (let i = 0; i < 7; i++) {
      const jour = new Date(2026, 11, 28 + i, 9)
      const d = demoPatients(jour, () => '')
      for (const r of [...d.dbIntermediaires.map(x => x.dateBilan), ...d.dbNotes.map(x => x.dateSeance)]) {
        expect([0, 6]).not.toContain(new Date(parseFrDate(r)).getDay())
        expect(parseFrDate(r)).toBeLessThanOrEqual(jour.getTime())
      }
      expect(JSON.stringify(d)).not.toMatch(/undefined|NaN/)
    }
  })

  it('apparaît actif sur l’accueil', () => {
    const vus = buildPatientOverviews({ db: demo.db, dbIntermediaires: demo.dbIntermediaires, dbNotes: demo.dbNotes, dbClosedTreatments: [], dbPrescriptions: demo.dbPrescriptions })
    expect(vus).toHaveLength(10)
    for (const p of vus) expect(NOW.getTime() - p.lastVisit).toBeLessThan(21 * 86_400_000)
  })
})
