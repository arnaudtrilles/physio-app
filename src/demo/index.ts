import type {
  BilanIntermediaireRecord, BilanRecord, NoteSeanceRecord, PatientPrescription, Raisonnement, Sexe, SmartObjectif,
} from '../types'
import { pk } from '../lib/syncEngine'
import type { Cas, ConstruireCas, Jours, Obj, Trait } from './kit'
import { lombaire } from './cas/lombaire'
import { cervical } from './cas/cervical'
import { epaule } from './cas/epaule'
import { ligamentCroise } from './cas/ligamentCroise'
import { femoroPatellaire } from './cas/femoroPatellaire'
import { hanche } from './cas/hanche'
import { cheville } from './cas/cheville'
import { coude } from './cas/coude'
import { geriatrie } from './cas/geriatrie'
import { lymphoedeme } from './cas/lymphoedeme'

const CAS: ConstruireCas[] = [lombaire, cervical, epaule, ligamentCroise, femoroPatellaire, hanche, cheville, coude, geriatrie, lymphoedeme]

export interface DemoData {
  db: BilanRecord[]
  dbIntermediaires: BilanIntermediaireRecord[]
  dbNotes: NoteSeanceRecord[]
  dbObjectifs: SmartObjectif[]
  dbPrescriptions: PatientPrescription[]
  dbPatientSexe: Record<string, Sexe>
}

const DAY = 86_400_000
const deux = (n: number) => String(n).padStart(2, '0')

/** Cale le bilan initial sur la semaine qui place le bilan final au bon moment. */
function calendrier(today: Date, finiIlYa: number, jourFin: number): Jours {
  const debut = new Date(today.getFullYear(), today.getMonth(), today.getDate() - finiIlYa - jourFin, 12)
  debut.setDate(debut.getDate() - ((debut.getDay() + 6) % 7))
  const at = (j: number) => new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + j, 12)
  const c = (j: number) => `${deux(at(j).getDate())}/${deux(at(j).getMonth() + 1)}`
  return {
    c,
    d: j => `${c(j)}/${at(j).getFullYear()}`,
    iso: j => `${at(j).getFullYear()}-${deux(at(j).getMonth() + 1)}-${deux(at(j).getDate())}`,
    ne: (age, mois, jour) => {
      const passe = mois - 1 < debut.getMonth() || (mois - 1 === debut.getMonth() && jour <= debut.getDate())
      return `${debut.getFullYear() - age - (passe ? 0 : 1)}-${deux(mois)}-${deux(jour)}`
    },
  }
}

/** Les bilans ne nomment pas tous un même score de la même façon. */
const SCORE_EPAULE: Record<string, string> = { oss: 'scoreOSS', constant: 'scoreConstant', dash: 'scoreDASH', rowe: 'scoreRowe', had: 'scoreHAD', dn4: 'scoreDN4', sensibilisation: 'scoreSensibilisation' }
const SCORE_MILIEU: Record<string, string> = { sensibilisation: 'sensiC', cait: 'cumberland' }
const SCORE_FIN: Record<string, string> = { constant: 'constantMurley', cait: 'cumberland' }

const fusion = (a: unknown, b: Obj): Obj => ({ ...(a as Obj | undefined), ...b })

function dossier(construire: ConstruireCas, today: Date, dessiner: (traits: Trait[]) => string, nextId: (iso: string) => number): DemoData {
  const repere = construire(calendrier(today, 0, 0))
  const t = calendrier(today, repere.finiIlYa, repere.jours.fin)
  const cas: Cas = construire(t)
  const { jours, bilanType, zone, scores, psfs, evn } = cas
  const patientKey = pk(cas.nom, cas.prenom)
  const nombreAvant = (j: number) => cas.seances.filter(s => s.j < j).length
  const qui = { nom: cas.nom, prenom: cas.prenom, dateNaissance: cas.naissance, zone, bilanType, avatarBg: 'var(--primary-light)' }
  const base = (j: number, heure: number) => ({ id: nextId(t.iso(j)), createdAt: new Date(`${t.iso(j)}T${deux(heure)}:00:00`).toISOString() })

  const chart = dessiner(cas.dessin)
  const data: Obj = { ...cas.initial.data, _mode: 'complet' }
  const objectifs = cas.objectifs.map((o, i) => ({ id: i + 1, titre: o.titre, cible: o.cible, dateCible: t.iso(o.j) }))
  if (bilanType === 'epaule') {
    data.scores = fusion(data.scores, {
      ...Object.fromEntries(Object.entries(scores).map(([k, v]) => [SCORE_EPAULE[k], v[0]])),
      ...Object.fromEntries(psfs.flatMap(([nom, v, note], i) => [[`psfs${i + 1}`, v[0]], [`psfs${i + 1}Label`, nom], [`psfs${i + 1}Notes`, note]])),
    })
    data.contratKine = fusion(data.contratKine, { objectifsSMART: objectifs.map(o => `${o.titre} — ${o.cible}`).join('\n'), objectifsSMARTItems: objectifs })
  } else {
    // Ces deux mesures sont dans la section « tests » du bilan gériatrique.
    const saisis = Object.entries(scores).filter(([k]) => k !== 'tug' && k !== 'cinqLeverTime')
    if (bilanType !== 'drainage-lymphatique') data.scores = fusion(data.scores, Object.fromEntries(saisis.map(([k, v]) => [k, v[0]])))
    data.psfs = psfs.map(([label, v, notes]) => ({ label, score: v[0], notes }))
    data.contrat = fusion(data.contrat, { objectifs })
  }
  if (bilanType === 'drainage-lymphatique') data.bodyChartDrawing = chart
  else if (bilanType !== 'geriatrique') data.douleur = fusion(data.douleur, { evnPire: evn.pire[0], evnMieux: evn.mieux[0], evnMoy: evn.moy[0], bodyChart: chart })

  const raisonnement: Raisonnement = {
    hypotheses: cas.initial.hypotheses.map((h, i) => ({ ...h, id: `h${i + 1}`, poseeLe: t.iso(jours.initial), ...(h.statut === 'ouverte' ? {} : { decideLe: t.iso(jours.initial) }) })),
    conclusion: cas.initial.conclusion,
  }

  const milieu: Obj = { ...cas.milieu.data, _mode: 'complet' }
  if (bilanType === 'geriatrique') {
    milieu.admin = { seanceNum: String(nombreAvant(jours.milieu)) }
  } else {
    milieu.troncCommun = fusion(milieu.troncCommun, {
      prescripteur: cas.prescriptions[0].prescripteur, nbSeances: String(nombreAvant(jours.milieu)),
      evn: { pireActuel: evn.pire[1], pireInitial: evn.pire[0], mieuxActuel: evn.mieux[1], mieuxInitial: evn.mieux[0], moyActuel: evn.moy[1], moyInitial: evn.moy[0] },
      psfs: Object.fromEntries(psfs.flatMap(([nom, v], i) => [[`nom${i + 1}`, nom], [`act${i + 1}`, v[1]], [`init${i + 1}`, v[0]]])),
    })
    milieu.moduleSpecifique = fusion(milieu.moduleSpecifique, {
      scores: Object.fromEntries(Object.entries(scores).flatMap(([k, v]) => [[`${SCORE_MILIEU[k] ?? k}Act`, v[1]], [`${SCORE_MILIEU[k] ?? k}Init`, v[0]]])),
    })
  }

  const fin: Obj = {
    dateFin: t.iso(jours.fin), evnFinal: evn.pire[2],
    scores: Object.entries(scores).map(([k, v]) => ({ name: SCORE_FIN[k] ?? k, initial: v[0], final: v[2] })),
    objectifs: cas.objectifs.map(o => ({ label: `${o.titre} — ${o.cible}`, statut: o.statut, commentaire: o.commentaire })),
    ...cas.fin.data,
  }

  return {
    db: [{
      ...qui, ...base(jours.initial, 9), dateBilan: t.d(jours.initial), sexe: cas.sexe, zoneCount: 1, evn: Number(evn.pire[0]), status: 'complet',
      pathologie: cas.pathologie, customLabel: cas.customLabel, bilanData: data, notes: cas.initial.notes, diagnosticPhysio: cas.initial.diagnosticPhysio, raisonnement,
    }],
    dbIntermediaires: ([['intermediaire', milieu, cas.milieu.notes, jours.milieu], ['sortie', fin, cas.fin.notes, jours.fin]] as const).map(([type, d, notes, j]) => ({
      ...qui, ...base(j, 10), patientKey, type, dateBilan: t.d(j), status: 'complet' as const, data: d, notes,
    })),
    dbNotes: cas.seances.map((s, i) => ({
      ...qui, ...base(s.j, 11), patientKey, dateSeance: t.d(s.j), numSeance: String(i + 1),
      data: {
        eva: s.eva, evolution: s.evolution, observance: s.observance, tolerance: s.tolerance, toleranceDetail: s.toleranceDetail ?? '',
        noteSubjective: s.note, interventions: s.faits, detailDosage: s.dosage, prochaineEtape: s.suite, notePlan: s.plan,
        mesures: s.mesures.map(([nom, resultat]) => ({ nom, resultat })), exercicesDomicile: s.exos,
      },
    })),
    dbObjectifs: cas.objectifs.map(o => ({
      id: nextId(t.iso(jours.initial)), patientKey, zone, titre: o.titre, cible: o.cible, dateCible: t.iso(o.j), createdAt: t.d(jours.initial),
      status: o.statut === 'Atteint' ? 'atteint' as const : o.statut === 'Non atteint' ? 'non_atteint' as const : 'en_cours' as const,
    })),
    dbPrescriptions: [{
      patientKey,
      prescriptions: cas.prescriptions.map(p => ({ id: nextId(t.iso(p.j)), nbSeances: p.nbSeances, datePrescription: t.d(p.j), prescripteur: p.prescripteur, bilanType })),
    }],
    dbPatientSexe: { [patientKey]: cas.sexe },
  }
}

/** Les dix dossiers, datés par rapport au jour où on les charge. */
export function demoPatients(now: Date, dessiner: (traits: Trait[]) => string): DemoData {
  // L'heure du chargement entre dans l'identifiant : deux chargements ne se confondent pas.
  const heure = now.getTime() % DAY
  let n = 0
  const nextId = (iso: string) => Date.parse(iso) + heure + n++
  const dossiers = CAS.map(c => dossier(c, now, dessiner, nextId))
  return {
    db: dossiers.flatMap(d => d.db),
    dbIntermediaires: dossiers.flatMap(d => d.dbIntermediaires),
    dbNotes: dossiers.flatMap(d => d.dbNotes),
    dbObjectifs: dossiers.flatMap(d => d.dbObjectifs),
    dbPrescriptions: dossiers.flatMap(d => d.dbPrescriptions),
    dbPatientSexe: Object.assign({}, ...dossiers.map(d => d.dbPatientSexe)),
  }
}
