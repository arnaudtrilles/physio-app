/**
 * Correspondance entre les stores locaux et les tables Supabase.
 *
 * Chaque store décrit comment identifier un enregistrement, le convertir en
 * ligne, et récupérer ce que seul l'appareil possède (les fichiers).
 */

import type {
  BilanRecord, BilanIntermediaireRecord, NoteSeanceRecord, SmartObjectif,
  ExerciceBankEntry, PatientDocument, PatientPrescription, PrescriptionEntry,
  LetterRecord, LetterAuditEntry, AICallAuditEntry, ClosedTreatment, ProfileData,
} from '../types'
import { parseFrDate } from '../utils/parseFrDate'
import type { CloudId, ItemRules, Row } from './syncMerge'

export interface LocalData {
  db: BilanRecord[]
  dbIntermediaires: BilanIntermediaireRecord[]
  dbNotes: NoteSeanceRecord[]
  dbObjectifs: SmartObjectif[]
  dbExerciceBank: ExerciceBankEntry[]
  dbPatientDocs: PatientDocument[]
  dbLetters: LetterRecord[]
  dbLetterAudit: LetterAuditEntry[]
  dbAICallAudit: AICallAuditEntry[]
  dbPrescriptions: PatientPrescription[]
  dbClosedTreatments: ClosedTreatment[]
  profile: ProfileData
}

export type StoreKey = Exclude<keyof LocalData, 'profile'>

/** Patient auquel rattacher une ligne : identité complète, ou clé seule. */
export type PatientRef =
  | { nom: string; prenom: string; dateNaissance: string; avatarBg?: string }
  | { patientKey: string }

export interface SyncStore<I> extends ItemRules<I> {
  key: StoreKey
  table: string
  toItems: (data: LocalData) => I[]
  /** Reconstruit le store à partir des enregistrements fusionnés. */
  fromItems: (items: I[], local: LocalData) => LocalData[StoreKey]
  /** null = enregistrement sans patient. */
  patient?: (item: I) => PatientRef | null
  /** L'id métier fait partie de la clé primaire (insertion idempotente). */
  upsertOn?: string
}

// ── Helpers ─────────────────────────────────────────────────────

const upper = (s?: string | null) => (s ?? '').trim().toUpperCase()
const text = (s?: string | number | null) => String(s ?? '')

function toIso(value?: string | null): string | null {
  if (!value) return null
  const ms = parseFrDate(value) || Date.parse(value)
  return Number.isNaN(ms) || ms === 0 ? null : new Date(ms).toISOString()
}

const person = (r: { nom: string; prenom: string }) => `${upper(r.nom)}|${upper(r.prenom)}`

const patientOf = (r: { nom: string; prenom: string; dateNaissance: string; avatarBg?: string }): PatientRef =>
  ({ nom: r.nom, prenom: r.prenom, dateNaissance: r.dateNaissance, avatarBg: r.avatarBg })

const byKey = (r: { patientKey: string }): PatientRef | null => (r.patientKey ? { patientKey: r.patientKey } : null)

function numericId<I extends { id: number }>() {
  return {
    getId: (i: I): CloudId => i.id,
    withId: (i: I, id: CloudId): I => (i.id === id ? i : { ...i, id: Number(id) }),
  }
}

/**
 * Champs sans colonne dédiée, transportés dans le JSON de la ligne sous `_meta`
 * (retiré à la lecture). Évite une migration de la base.
 */
const META_KEY = '_meta'

function withMeta(data: Row | undefined, meta: Row): Row {
  const filled = Object.fromEntries(Object.entries(meta).filter(([, v]) => v !== undefined && v !== null))
  return Object.keys(filled).length > 0 ? { ...(data ?? {}), [META_KEY]: filled } : { ...(data ?? {}) }
}

export function splitMeta(data: unknown): { data: Row; meta: Row } {
  if (!data || typeof data !== 'object') return { data: {}, meta: {} }
  const { [META_KEY]: meta, ...rest } = data as Row
  return { data: rest, meta: (meta as Row | undefined) ?? {} }
}

function mergeBilanDocuments(cloud: BilanRecord, local: BilanRecord): BilanRecord['documents'] {
  const localByName = new Map((local.documents ?? []).map(d => [d.name, d]))
  const merged = (cloud.documents ?? []).map(cd => {
    const ld = localByName.get(cd.name)
    const storagePath = cd.storagePath || ld?.storagePath
    return ld?.data ? { ...cd, data: ld.data, originalData: ld.originalData, storagePath } : { ...cd, storagePath }
  })
  const cloudNames = new Set((cloud.documents ?? []).map(d => d.name))
  // Un fichier jamais téléversé n'existe que sur cet appareil.
  const onlyHere = (local.documents ?? []).filter(d => !cloudNames.has(d.name) && d.data && !d.storagePath)
  const all = [...merged, ...onlyHere]
  return all.length > 0 ? all : cloud.documents
}

// ── Stores ──────────────────────────────────────────────────────

const bilans: SyncStore<BilanRecord> = {
  key: 'db', table: 'bilans',
  toItems: d => d.db, fromItems: items => items,
  ...numericId<BilanRecord>(),
  identity: b => [person(b), b.dateBilan, b.bilanType, b.zone].map(text).join('|'),
  patient: patientOf,
  toRow: b => ({
    date_bilan: b.dateBilan || null, zone_count: b.zoneCount || 0,
    evn: b.evn ?? null, zone: b.zone || null, pathologie: b.pathologie || null,
    status: b.status || 'complet', custom_label: b.customLabel || null,
    bilan_type: b.bilanType || null,
    bilan_data: withMeta(
      b.sexe ? { ...(b.bilanData ?? {}), _patientSexe: b.sexe } : b.bilanData,
      { createdAt: b.createdAt, diagnosticPhysio: b.diagnosticPhysio, compteRendu: b.compteRendu, archivedAt: b.archivedAt, lecture: b.lecture, raisonnement: b.raisonnement },
    ),
    notes: b.notes || null, silhouette_data: b.silhouetteData || null,
    documents: (b.documents ?? []).map(doc => ({
      name: doc.name, mimeType: doc.mimeType, addedAt: doc.addedAt,
      masked: doc.masked, storagePath: doc.storagePath,
    })),
    // Toujours null : le moteur d'analyse diagnostique a été retiré (hors-DM).
    analyse_ia: null, fiche_exercice: b.ficheExercice || null,
  }),
  enrich: (cloud, local, legacy) => ({
    ...cloud,
    documents: mergeBilanDocuments(cloud, local),
    compteRenduError: local.compteRenduError,
    ...(legacy ? {
      createdAt: cloud.createdAt ?? local.createdAt,
      diagnosticPhysio: cloud.diagnosticPhysio ?? local.diagnosticPhysio,
      compteRendu: cloud.compteRendu ?? local.compteRendu,
      sexe: cloud.sexe ?? local.sexe,
      archivedAt: cloud.archivedAt ?? local.archivedAt,
    } : {}),
  }),
}

const intermediaires: SyncStore<BilanIntermediaireRecord> = {
  key: 'dbIntermediaires', table: 'bilans_intermediaires',
  toItems: d => d.dbIntermediaires, fromItems: items => items,
  ...numericId<BilanIntermediaireRecord>(),
  identity: b => [person(b), b.dateBilan, b.bilanType, b.zone].map(text).join('|'),
  patient: patientOf,
  toRow: b => ({
    date_bilan: b.dateBilan || null, zone: b.zone || null,
    bilan_type: b.bilanType || null,
    data: withMeta(b.data, { createdAt: b.createdAt, type: b.type, lecture: b.lecture }),
    status: b.status || 'complet', notes: b.notes || null,
    analyse_ia: b.analyseIA || null, fiche_exercice: b.ficheExercice || null,
  }),
  enrich: (cloud, local, legacy) => (legacy
    ? { ...cloud, createdAt: cloud.createdAt ?? local.createdAt, type: cloud.type ?? local.type }
    : cloud),
}

const notes: SyncStore<NoteSeanceRecord> = {
  key: 'dbNotes', table: 'notes_seance',
  toItems: d => d.dbNotes, fromItems: items => items,
  ...numericId<NoteSeanceRecord>(),
  identity: n => [person(n), n.dateSeance, n.numSeance, n.bilanType].map(text).join('|'),
  patient: patientOf,
  toRow: n => ({
    date_seance: n.dateSeance || null, num_seance: n.numSeance || null,
    zone: n.zone || null, bilan_type: n.bilanType || null,
    data: withMeta(n.data as unknown as Row, { createdAt: n.createdAt, lecture: n.lecture }),
    analyse_ia: n.analyseIA || null, fiche_exercice: n.ficheExercice || null,
  }),
  enrich: (cloud, local, legacy) => (legacy ? { ...cloud, createdAt: cloud.createdAt ?? local.createdAt } : cloud),
}

const objectifs: SyncStore<SmartObjectif> = {
  key: 'dbObjectifs', table: 'objectifs',
  toItems: d => d.dbObjectifs, fromItems: items => items,
  ...numericId<SmartObjectif>(),
  identity: o => [upper(o.patientKey), o.titre, o.cible].join('|'),
  patient: byKey,
  toRow: o => ({
    zone: o.zone || 'Général', titre: o.titre || '', cible: o.cible || '',
    date_cible: o.dateCible || null, status: o.status || 'en_cours',
    ...createdAtColumn(o.createdAt),
  }),
}

/** Colonne NOT NULL : on l'omet si la date est inconnue, Postgres mettra now(). */
function createdAtColumn(value?: string): Row {
  const iso = toIso(value)
  return iso ? { created_at: iso } : {}
}

const closedTreatments: SyncStore<ClosedTreatment> = {
  key: 'dbClosedTreatments', table: 'closed_treatments',
  toItems: d => d.dbClosedTreatments, fromItems: items => items,
  ...numericId<ClosedTreatment>(),
  identity: t => [upper(t.patientKey), t.bilanType, toIso(t.closedAt)].map(text).join('|'),
  patient: byKey,
  toRow: t => ({
    bilan_type: t.bilanType, zone: t.zone || null,
    ...(toIso(t.closedAt) ? { closed_at: toIso(t.closedAt) } : {}),
    note: t.note || null,
  }),
}

const exerciceBank: SyncStore<ExerciceBankEntry> = {
  key: 'dbExerciceBank', table: 'exercice_bank', upsertOn: 'id,practitioner_id',
  toItems: d => d.dbExerciceBank, fromItems: items => items,
  identity: e => e.id,
  getId: e => e.id,
  withId: e => e,
  toRow: e => ({
    id: e.id, nom: e.nom, zone: e.zone || null, bilan_type: e.bilanType || null,
    objectif: e.objectif || null, position_depart: e.positionDepart || null,
    mouvement: e.mouvement || null, dosage: e.dosage || null,
    limite_securite: e.limiteSecurite || null,
    ...(toIso(e.firstSeenAt) ? { first_seen_at: toIso(e.firstSeenAt) } : {}),
    ...(toIso(e.lastSeenAt) ? { last_seen_at: toIso(e.lastSeenAt) } : {}),
    occurrences: e.occurrences || 1,
  }),
}

const letters: SyncStore<LetterRecord> = {
  key: 'dbLetters', table: 'letters',
  toItems: d => d.dbLetters, fromItems: items => items,
  ...numericId<LetterRecord>(),
  identity: l => [upper(l.patientKey), l.type, (l.contenu || '').slice(0, 50)].join('|'),
  patient: byKey,
  toRow: l => ({
    type: l.type, form_data: l.formData || {}, contenu: l.contenu || '',
    titre_affichage: l.titreAffichage || null, status: l.status || 'brouillon',
    ...createdAtColumn(l.createdAt),
    ...(toIso(l.updatedAt) ? { updated_at: toIso(l.updatedAt) } : {}),
  }),
}

const letterAudit: SyncStore<LetterAuditEntry> = {
  key: 'dbLetterAudit', table: 'letter_audit',
  toItems: d => d.dbLetterAudit, fromItems: items => items,
  ...numericId<LetterAuditEntry>(),
  identity: a => [upper(a.patientKey), a.type, toIso(a.timestamp)].map(text).join('|'),
  toRow: a => ({
    letter_id: null, patient_key: a.patientKey || null, type: a.type,
    pseudonymized: a.pseudonymized ?? true, pii_warnings_count: a.piiWarningsCount || 0,
    model_used: a.modelUsed || null, result_length: a.resultLength || 0,
    ...createdAtColumn(a.timestamp),
  }),
  enrich: (cloud, local) => ({ ...cloud, letterId: local.letterId }),
}

const aiCallAudit: SyncStore<AICallAuditEntry> = {
  key: 'dbAICallAudit', table: 'ai_call_audit',
  toItems: d => d.dbAICallAudit, fromItems: items => items,
  ...numericId<AICallAuditEntry>(),
  identity: a => [a.category, upper(a.patientKey), toIso(a.timestamp)].map(text).join('|'),
  toRow: a => ({
    category: a.category, patient_key: a.patientKey || null,
    pseudonymized: a.pseudonymized ?? true, scrub_replacements: a.scrubReplacements || 0,
    has_documents: a.hasDocuments || false, documents_count: a.documentsCount || 0,
    documents_unmasked: a.documentsUnmasked || 0, model_used: a.modelUsed || null,
    prompt_length: a.promptLength || 0, result_length: a.resultLength || 0,
    success: a.success ?? true, ...createdAtColumn(a.timestamp),
  }),
}

/** Une ordonnance = une ligne cloud, alors que l'app les regroupe par patient. */
export interface PrescriptionItem {
  patientKey: string
  seancesAnterieures: number
  entry: PrescriptionEntry
}

export const flattenPrescriptions = (groups: PatientPrescription[]): PrescriptionItem[] =>
  groups.flatMap(g => (g.prescriptions ?? []).map(entry => ({
    patientKey: g.patientKey, seancesAnterieures: g.seancesAnterieures ?? 0, entry,
  })))

export function groupPrescriptions(items: PrescriptionItem[], local: PatientPrescription[]): PatientPrescription[] {
  const groups = new Map<string, PatientPrescription>(
    local.map(g => [g.patientKey, { ...g, prescriptions: [] }]),
  )
  const hadEntries = new Set(local.filter(g => (g.prescriptions ?? []).length > 0).map(g => g.patientKey))
  for (const { patientKey, seancesAnterieures, entry } of items) {
    const group = groups.get(patientKey) ?? { patientKey, prescriptions: [] }
    const first = group.prescriptions.length === 0
    groups.set(patientKey, {
      ...group,
      ...(first ? { seancesAnterieures } : {}),
      prescriptions: [...group.prescriptions, entry],
    })
  }
  // Un groupe vidé par la fusion disparaît ; un groupe déjà vide porte encore
  // les séances antérieures saisies par le praticien.
  return [...groups.values()].filter(g => g.prescriptions.length > 0 || !hadEntries.has(g.patientKey))
}

const prescriptions: SyncStore<PrescriptionItem> = {
  key: 'dbPrescriptions', table: 'prescriptions',
  toItems: d => flattenPrescriptions(d.dbPrescriptions),
  fromItems: (items, local) => groupPrescriptions(items, local.dbPrescriptions),
  getId: p => p.entry.id,
  withId: (p, id) => (p.entry.id === id ? p : { ...p, entry: { ...p.entry, id: Number(id) } }),
  identity: p => [upper(p.patientKey), p.entry.datePrescription, p.entry.bilanType, p.entry.prescripteur].map(text).join('|'),
  patient: byKey,
  toRow: p => ({
    nb_seances: Math.round(Number(p.entry.nbSeances)) || 0, date_prescription: p.entry.datePrescription || null,
    prescripteur: p.entry.prescripteur || null, bilan_type: p.entry.bilanType || null,
    custom_label: p.entry.customLabel || null,
    document: p.entry.document ? {
      mimeType: p.entry.document.mimeType, name: p.entry.document.name,
      storagePath: p.entry.document.storagePath,
    } : null,
    seances_anterieures: p.seancesAnterieures,
  }),
  enrich: (cloud, local) => ({
    ...cloud,
    entry: {
      ...cloud.entry,
      createdAt: local.entry.createdAt,
      document: local.entry.document?.data && local.entry.document.name === cloud.entry.document?.name
        ? { ...local.entry.document, storagePath: cloud.entry.document?.storagePath || local.entry.document.storagePath }
        : cloud.entry.document,
    },
  }),
}

const patientDocs: SyncStore<PatientDocument> = {
  key: 'dbPatientDocs', table: 'patient_documents',
  toItems: d => d.dbPatientDocs, fromItems: items => items,
  getId: d => d.id,
  withId: (d, id) => (d.id === id ? d : { ...d, id: String(id) }),
  // La date distingue deux photos « image.jpg » d'un même patient.
  identity: d => [upper(d.patientKey), d.name, toIso(d.addedAt)].map(text).join('|'),
  patient: byKey,
  toRow: d => ({
    name: d.name, mime_type: d.mimeType, storage_path: d.storagePath || null,
    masked: d.masked || false,
    ...(toIso(d.addedAt) ? { added_at: toIso(d.addedAt) } : {}),
  }),
  enrich: (cloud, local) => ({
    ...cloud,
    storagePath: cloud.storagePath || local.storagePath,
    generated: local.generated ?? cloud.generated,
    source: local.source ?? cloud.source,
    ...(local.data ? { data: local.data, originalData: local.originalData } : {}),
  }),
}

// `any` : la liste est hétérogène, chaque store reste typé à sa définition.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SYNC_STORES: ReadonlyArray<SyncStore<any>> = [
  bilans, intermediaires, notes, objectifs, prescriptions, closedTreatments,
  letters, letterAudit, aiCallAudit, exerciceBank, patientDocs,
]

// ── Profil ──────────────────────────────────────────────────────

export function profileToRow(p: ProfileData): Row {
  return {
    nom: p.nom || '', prenom: p.prenom || '', profession: p.profession || 'Kinésithérapeute',
    photo: p.photo || null, specialites: p.specialites ?? [], techniques: p.techniques ?? [],
    equipements: p.equipements ?? [], autres_competences: p.autresCompetences || null,
    rcc: p.rcc || null, adresse: p.adresse || null,
    adresse_complement: p.adresseComplement || null, code_postal: p.codePostal || null,
    ville: p.ville || null, telephone: p.telephone || null, email: p.email || null,
    signature_image: p.signatureImage || null,
    specialisations_libelle: p.specialisationsLibelle || null,
  }
}
