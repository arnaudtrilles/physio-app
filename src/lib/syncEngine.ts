/**
 * Accès au cloud Supabase : téléchargement complet et envoi des différences.
 *
 * - Local : tableaux dans IndexedDB, patients identifiés par « NOM Prenom ».
 * - Cloud : tables relationnelles, patients identifiés par UUID.
 *
 * La fusion est dans `syncMerge`, la correspondance store ↔ table dans
 * `syncStores`, l'enchaînement (reprises, déconnexion) dans `syncSession`.
 * Toute erreur est levée : un échec passé sous silence serait une perte de données.
 */

import { supabase } from './supabase'
import { formatNom, formatPrenom, repairCase } from '../utils/patientName'
import { diffItems, type CloudId, type KeyedItem, type Row, type StoreBaseline } from './syncMerge'
import { profileToRow, splitMeta, type LocalData, type PatientRef, type SyncStore } from './syncStores'
import type {
  BilanRecord, BilanIntermediaireRecord, NoteSeanceRecord,
  SmartObjectif, ExerciceBankEntry, PatientDocument,
  PatientPrescription, LetterRecord, LetterAuditEntry,
  AICallAuditEntry, ClosedTreatment, ProfileData, BilanType,
} from '../types'

export type { LocalData } from './syncStores'

/** patientKey → UUID du patient dans le cloud */
export type PatientMap = Map<string, string>

type Person = Extract<PatientRef, { nom: string }>

const BATCH_SIZE = 500
const DELETE_BATCH_SIZE = 100 // les ids passent dans l'URL
const PAGE_SIZE = 1000
const PARALLEL_UPDATES = 8

function client() {
  if (!supabase) throw new Error('Supabase non configuré')
  return supabase
}

// ── Clés patient ────────────────────────────────────────────────

/**
 * Clé patient locale. Avec `dateNaissance` (« NOM Prenom|date ») elle distingue
 * les homonymes ; sans, c'est la clé courte stockée dans les enregistrements.
 * Pour retrouver un patient dans le cloud, toujours passer la date si on l'a.
 */
export function pk(nom: string, prenom: string, dateNaissance?: string): string {
  const base = `${formatNom(nom)} ${formatPrenom(prenom)}`
  const dob = dateNaissance?.trim()
  return dob ? `${base}|${dob}` : base
}

/** Entre homonymes, la clé courte reste attribuée au premier rencontré. */
function setPatientMap(pm: PatientMap, nom: string, prenom: string, dateNaissance: string, uuid: string): void {
  pm.set(pk(nom, prenom, dateNaissance), uuid)
  const shortKey = pk(nom, prenom)
  if (!pm.has(shortKey)) pm.set(shortKey, uuid)
}

/** « LE GALL Anne » → nom « LE GALL », prénom « Anne ». */
export function splitPatientKey(key: string): { nom: string; prenom: string } {
  const words = key.split('|')[0].trim().split(/\s+/)
  const firstPrenom = words.findIndex(w => w !== w.toUpperCase())
  const cut = firstPrenom > 0 ? firstPrenom : 1
  return { nom: words.slice(0, cut).join(' '), prenom: words.slice(cut).join(' ') }
}

function resolvePerson(ref: PatientRef, data: LocalData): Person {
  if ('nom' in ref) return ref
  const known = [...data.db, ...data.dbIntermediaires, ...data.dbNotes]
    .find(r => pk(r.nom, r.prenom) === ref.patientKey)
  return known
    ? { nom: known.nom, prenom: known.prenom, dateNaissance: known.dateNaissance, avatarBg: known.avatarBg }
    : { ...splitPatientKey(ref.patientKey), dateNaissance: '' }
}

function findPatient(nom: string, prenom: string, dateNaissance: string, userId: string) {
  const query = client().from('patients').select('id')
    .eq('practitioner_id', userId).eq('nom', nom).eq('prenom', prenom)
  // La date départage deux homonymes ; limit(1) tolère d'anciens doublons.
  return (dateNaissance ? query.eq('date_naissance', dateNaissance) : query.is('date_naissance', null)).limit(1)
}

export async function ensurePatient(userId: string, person: Person, pm: PatientMap): Promise<string> {
  const known = pm.get(pk(person.nom, person.prenom, person.dateNaissance))
  if (known) return known

  const nom = formatNom(person.nom)
  const prenom = formatPrenom(person.prenom)
  const dateNaissance = person.dateNaissance?.trim() ?? ''
  // Un autre appareil a pu créer ce patient depuis le dernier téléchargement.
  const { data: rows, error: findError } = await findPatient(nom, prenom, dateNaissance, userId)
  if (findError) throw new Error(`Find patient: ${findError.message}`)
  let id = rows?.[0]?.id as string | undefined
  if (!id) {
    const { data, error } = await client().from('patients')
      .insert({ practitioner_id: userId, nom, prenom, date_naissance: dateNaissance || null, avatar_bg: person.avatarBg || null })
      .select('id').single()
    if (error) throw new Error(`Ensure patient: ${error.message}`)
    id = data.id as string
  }
  setPatientMap(pm, nom, prenom, dateNaissance, id)
  return id
}

/**
 * Renomme un patient dans le cloud. L'UUID ne change pas : bilans, notes, etc.
 * restent rattachés. Le PatientMap suit, sinon le prochain envoi recréerait un patient.
 */
export async function renamePatientInCloud(
  userId: string, from: Person, to: Person, pm: PatientMap,
): Promise<void> {
  const nom = formatNom(to.nom)
  const prenom = formatPrenom(to.prenom)
  const oldLongKey = pk(from.nom, from.prenom, from.dateNaissance)
  const oldShortKey = pk(from.nom, from.prenom)

  let id = pm.get(oldLongKey)
  if (!id) {
    const { data, error } = await findPatient(formatNom(from.nom), formatPrenom(from.prenom), from.dateNaissance, userId)
    if (error) throw new Error(`Rename patient: ${error.message}`)
    id = data?.[0]?.id as string | undefined
  }
  // Jamais envoyé : le prochain envoi le créera sous son nouveau nom.
  if (!id) return

  const { error } = await client().from('patients')
    .update({ nom, prenom, date_naissance: to.dateNaissance || null })
    .eq('id', id).eq('practitioner_id', userId)
  if (error) throw new Error(`Rename patient: ${error.message}`)

  pm.delete(oldLongKey)
  if (pm.get(oldShortKey) === id) pm.delete(oldShortKey)
  setPatientMap(pm, nom, prenom, to.dateNaissance, id)
}

/**
 * Efface un patient du cloud : sa ligne, donc par cascade tout ce qui s'y rattache.
 * Renvoie les fichiers à supprimer, que la base ne supprime pas elle-même.
 */
export async function erasePatientInCloud(userId: string, patientKey: string, pm: PatientMap): Promise<string[]> {
  const ids = (await fetchAll('patients', userId))
    .filter(p => pk(p.nom as string, repairCase(p.prenom as string)) === patientKey)
    .map(p => p.id as string)
  if (ids.length === 0) return []

  const rowsOf = async (table: string): Promise<Row[]> => {
    const { data, error } = await client().from(table).select('*').eq('practitioner_id', userId).in('patient_id', ids)
    if (error) throw new Error(`Erase patient: ${error.message}`)
    return data ?? []
  }
  const files = [
    ...(await rowsOf('patient_documents')).map(d => d.storage_path),
    ...(await rowsOf('bilans')).flatMap(b => ((b.documents as Array<{ storagePath?: string }> | null) ?? []).map(d => d.storagePath)),
    ...(await rowsOf('prescriptions')).map(p => (p.document as { storagePath?: string } | null)?.storagePath),
  ].filter((path): path is string => typeof path === 'string' && path !== '')

  const { error } = await client().from('patients').delete().eq('practitioner_id', userId).in('id', ids)
  if (error) throw new Error(`Erase patient: ${error.message}`)
  for (const [key, id] of [...pm]) if (ids.includes(id)) pm.delete(key)
  return files
}

export async function fixPatientNames(userId: string, misspelled: Array<{ id: string; prenom: string }>): Promise<void> {
  for (const { id, prenom } of misspelled) {
    const { error } = await client().from('patients').update({ prenom }).eq('id', id).eq('practitioner_id', userId)
    if (error) throw new Error(`Fix patient name: ${error.message}`)
  }
}

// ── Téléchargement ──────────────────────────────────────────────

async function fetchAll(table: string, userId: string): Promise<Row[]> {
  const results: Row[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    // Sans ordre explicite, la pagination peut sauter des lignes.
    const { data, error } = await client()
      .from(table).select('*')
      .eq('practitioner_id', userId)
      .order('id')
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw new Error(`Fetch ${table}: ${error.message}`)
    results.push(...(data ?? []))
    if (!data || data.length < PAGE_SIZE) return results
  }
}

export interface CloudSnapshot {
  data: LocalData
  patientMap: PatientMap
  /** Prénoms déformés par l'ancienne mise en majuscules, à corriger dans le cloud. */
  misspelled: Array<{ id: string; prenom: string }>
}

/** Télécharge tout. Lève à la première erreur : un cloud partiel ferait croire à des suppressions. */
export async function downloadAll(userId: string): Promise<CloudSnapshot> {
  const misspelled: CloudSnapshot['misspelled'] = []
  const pm: PatientMap = new Map()
  const idToPatient = new Map<string, { nom: string; prenom: string; dateNaissance: string; avatarBg?: string }>()

  // 1. Profile
  // Pas de ligne = session non reconnue par la base : tout le reste paraîtrait vide.
  const { data: prac, error: pracError } = await client().from('practitioners').select('*').eq('id', userId).single()
  if (pracError) throw new Error(`Fetch practitioners: ${pracError.message}`)
  const profile: ProfileData = {
    nom: prac?.nom || '', prenom: prac?.prenom || '',
    profession: prac?.profession || 'Kinésithérapeute',
    photo: prac?.photo || null,
    specialites: prac?.specialites || [], techniques: prac?.techniques || [],
    equipements: prac?.equipements || [],
    autresCompetences: prac?.autres_competences || undefined,
    rcc: prac?.rcc || undefined, adresse: prac?.adresse || undefined,
    adresseComplement: prac?.adresse_complement || undefined,
    codePostal: prac?.code_postal || undefined, ville: prac?.ville || undefined,
    telephone: prac?.telephone || undefined, email: prac?.email || undefined,
    signatureImage: prac?.signature_image || null,
    specialisationsLibelle: prac?.specialisations_libelle || undefined,
  }

  // 2. Patients (PatientMap : clé LONG canonique + alias SHORT pour rétro-compat
  // avec les patientKey stockés dans les records existants pré-migration)
  const patientsRows = await fetchAll('patients', userId)
  for (const p of patientsRows) {
    const n = p.nom as string, pr = repairCase(p.prenom as string)
    if (pr !== p.prenom) misspelled.push({ id: p.id as string, prenom: pr })
    const dob = (p.date_naissance as string) || ''
    setPatientMap(pm, n, pr, dob, p.id as string)
    idToPatient.set(p.id as string, {
      nom: n, prenom: pr,
      dateNaissance: dob,
      avatarBg: (p.avatar_bg as string) || undefined,
    })
  }

  const pi = (patientId: string) => idToPatient.get(patientId) || { nom: '', prenom: '', dateNaissance: '', avatarBg: undefined }
  // pkey() conserve le format SHORT (sans dateNaissance) pour rester compatible
  // avec les patientKey existants stockés localement (objectifs/docs/lettres
  // créés avant ce fix). Une migration séparée pourra réécrire en bulk plus tard.
  const pkey = (patientId: string) => { const p = pi(patientId); return pk(p.nom, p.prenom) }

  // 3. Bilans
  const bilansRows = await fetchAll('bilans', userId)
  const db: BilanRecord[] = bilansRows.map(b => {
    const p = pi(b.patient_id as string)
    const { data: fields, meta } = splitMeta(b.bilan_data)
    const { _patientSexe, ...rest } = fields
    const sexe = _patientSexe === 'masculin' || _patientSexe === 'feminin' ? _patientSexe : undefined
    const bilanData = Object.keys(rest).length > 0 ? rest : undefined
    return {
      id: b.id as number, nom: p.nom, prenom: p.prenom, dateNaissance: p.dateNaissance,
      dateBilan: (b.date_bilan as string) || '', zoneCount: (b.zone_count as number) || 0,
      evn: b.evn as number | undefined, zone: b.zone as string | undefined,
      pathologie: b.pathologie as string | undefined, avatarBg: p.avatarBg,
      status: (b.status as 'incomplet' | 'complet') || 'complet',
      customLabel: b.custom_label as string | undefined,
      bilanType: b.bilan_type as BilanType | undefined,
      bilanData,
      sexe,
      notes: b.notes as string | undefined,
      silhouetteData: b.silhouette_data as Record<string, unknown> | undefined,
      documents: (b.documents as BilanRecord['documents']) || undefined,
      ficheExercice: b.fiche_exercice as BilanRecord['ficheExercice'] | undefined,
      createdAt: meta.createdAt as string | undefined,
      diagnosticPhysio: meta.diagnosticPhysio as string | undefined,
      compteRendu: meta.compteRendu as BilanRecord['compteRendu'],
      archivedAt: meta.archivedAt as string | undefined,
      lecture: meta.lecture as BilanRecord['lecture'],
      raisonnement: meta.raisonnement as BilanRecord['raisonnement'],
    }
  })

  // 4. Intermédiaires
  const intRows = await fetchAll('bilans_intermediaires', userId)
  const dbIntermediaires: BilanIntermediaireRecord[] = intRows.map(b => {
    const p = pi(b.patient_id as string)
    const { data, meta } = splitMeta(b.data)
    return {
      id: b.id as number, patientKey: pk(p.nom, p.prenom),
      nom: p.nom, prenom: p.prenom, dateNaissance: p.dateNaissance,
      dateBilan: (b.date_bilan as string) || '', zone: b.zone as string | undefined,
      bilanType: b.bilan_type as BilanType | undefined, avatarBg: p.avatarBg,
      data: b.data ? data : undefined,
      status: b.status as 'incomplet' | 'complet' | undefined,
      notes: b.notes as string | undefined,
      analyseIA: b.analyse_ia as BilanIntermediaireRecord['analyseIA'] | undefined,
      ficheExercice: b.fiche_exercice as BilanIntermediaireRecord['ficheExercice'] | undefined,
      createdAt: meta.createdAt as string | undefined,
      type: meta.type as BilanIntermediaireRecord['type'],
      lecture: meta.lecture as BilanIntermediaireRecord['lecture'],
    }
  })

  // 5. Notes
  const notesRows = await fetchAll('notes_seance', userId)
  const dbNotes: NoteSeanceRecord[] = notesRows.map(n => {
    const p = pi(n.patient_id as string)
    const { data, meta } = splitMeta(n.data)
    return {
      id: n.id as number, patientKey: pk(p.nom, p.prenom),
      nom: p.nom, prenom: p.prenom, dateNaissance: p.dateNaissance,
      dateSeance: (n.date_seance as string) || '', numSeance: (n.num_seance as string) || '',
      zone: n.zone as string | undefined, bilanType: n.bilan_type as BilanType | undefined,
      avatarBg: p.avatarBg,
      data: Object.keys(data).length > 0 ? data as unknown as NoteSeanceRecord['data'] : {
        eva: '', observance: '', evolution: '', noteSubjective: '',
        interventions: [], detailDosage: '', tolerance: '', toleranceDetail: '',
        prochaineEtape: [], notePlan: '',
      },
      analyseIA: n.analyse_ia as NoteSeanceRecord['analyseIA'] | undefined,
      ficheExercice: n.fiche_exercice as NoteSeanceRecord['ficheExercice'] | undefined,
      createdAt: meta.createdAt as string | undefined,
      lecture: meta.lecture as NoteSeanceRecord['lecture'],
    }
  })

  // 6. Objectifs
  const objRows = await fetchAll('objectifs', userId)
  const dbObjectifs: SmartObjectif[] = objRows.map(o => ({
    id: o.id as number, patientKey: pkey(o.patient_id as string),
    zone: (o.zone as string) || 'Général', titre: o.titre as string,
    cible: o.cible as string, dateCible: (o.date_cible as string) || '',
    status: o.status as SmartObjectif['status'],
    createdAt: (o.created_at as string) || new Date().toISOString(),
  }))

  // 7. Prescriptions (reconstruct grouped by patient)
  const prescRows = await fetchAll('prescriptions', userId)
  const prescByPatient = new Map<string, { entries: PatientPrescription['prescriptions']; sa: number }>()
  for (const p of prescRows) {
    const k = pkey(p.patient_id as string)
    if (!prescByPatient.has(k)) prescByPatient.set(k, { entries: [], sa: (p.seances_anterieures as number) || 0 })
    prescByPatient.get(k)!.entries.push({
      id: p.id as number, nbSeances: p.nb_seances as number,
      datePrescription: (p.date_prescription as string) || '',
      prescripteur: (p.prescripteur as string) || '',
      document: p.document as PatientPrescription['prescriptions'][0]['document'],
      bilanType: p.bilan_type as BilanType | undefined,
      customLabel: p.custom_label as string | undefined,
    })
  }
  const dbPrescriptions: PatientPrescription[] = Array.from(prescByPatient.entries()).map(([k, v]) => ({
    patientKey: k, prescriptions: v.entries, seancesAnterieures: v.sa,
  }))

  // 8. Traitements clôturés
  const closedRows = await fetchAll('closed_treatments', userId)
  const dbClosedTreatments: ClosedTreatment[] = closedRows.map(t => ({
    id: t.id as number, patientKey: pkey(t.patient_id as string),
    bilanType: t.bilan_type as BilanType,
    zone: t.zone as string | undefined,
    closedAt: (t.closed_at as string) || new Date().toISOString(),
    note: t.note as string | undefined,
  }))

  // 9. Courriers
  const letterRows = await fetchAll('letters', userId)
  const dbLetters: LetterRecord[] = letterRows.map(l => ({
    id: l.id as number, patientKey: pkey(l.patient_id as string),
    type: l.type as LetterRecord['type'],
    createdAt: (l.created_at as string) || new Date().toISOString(),
    updatedAt: (l.updated_at as string) || new Date().toISOString(),
    formData: (l.form_data as LetterRecord['formData']) || ({} as LetterRecord['formData']),
    contenu: (l.contenu as string) || '', titreAffichage: (l.titre_affichage as string) || '',
    status: (l.status as LetterRecord['status']) || 'brouillon',
  }))

  // 10. Audit courriers
  const laRows = await fetchAll('letter_audit', userId)
  const dbLetterAudit: LetterAuditEntry[] = laRows.map(a => ({
    id: a.id as number, timestamp: (a.created_at as string) || new Date().toISOString(),
    letterId: (a.letter_id as number) || 0, patientKey: repairCase((a.patient_key as string) || ''),
    type: a.type as LetterAuditEntry['type'], pseudonymized: (a.pseudonymized as boolean) ?? true,
    piiWarningsCount: (a.pii_warnings_count as number) || 0,
    modelUsed: (a.model_used as string) || '', resultLength: (a.result_length as number) || 0,
  }))

  // 11. Audit IA
  const aiRows = await fetchAll('ai_call_audit', userId)
  const dbAICallAudit: AICallAuditEntry[] = aiRows.map(a => ({
    id: a.id as number, timestamp: (a.created_at as string) || new Date().toISOString(),
    category: a.category as AICallAuditEntry['category'],
    patientKey: repairCase((a.patient_key as string) || ''),
    pseudonymized: (a.pseudonymized as boolean) ?? true,
    scrubReplacements: (a.scrub_replacements as number) || 0,
    hasDocuments: (a.has_documents as boolean) || false,
    documentsCount: (a.documents_count as number) || 0,
    documentsUnmasked: (a.documents_unmasked as number) || 0,
    modelUsed: (a.model_used as string) || '',
    promptLength: (a.prompt_length as number) || 0,
    resultLength: (a.result_length as number) || 0,
    success: (a.success as boolean) ?? true,
  }))

  // 12. Banque d'exercices
  const exRows = await fetchAll('exercice_bank', userId)
  const dbExerciceBank: ExerciceBankEntry[] = exRows.map(e => ({
    id: e.id as string, nom: e.nom as string,
    zone: (e.zone as string) || '', bilanType: (e.bilan_type as string) || '',
    objectif: (e.objectif as string) || '', positionDepart: (e.position_depart as string) || '',
    mouvement: (e.mouvement as string) || '', dosage: (e.dosage as string) || '',
    limiteSecurite: (e.limite_securite as string) || '',
    firstSeenAt: (e.first_seen_at as string) || '', lastSeenAt: (e.last_seen_at as string) || '',
    occurrences: (e.occurrences as number) || 1,
  }))

  // 13. Documents patient (metadata — no base64, mais storage_path pour
  // permettre la récupération lazy du blob via Supabase Storage)
  const docRows = await fetchAll('patient_documents', userId)
  const dbPatientDocs: PatientDocument[] = docRows.map(d => ({
    id: d.id as string, patientKey: pkey(d.patient_id as string),
    name: d.name as string, mimeType: d.mime_type as string,
    data: '', addedAt: (d.added_at as string) || new Date().toISOString(),
    masked: (d.masked as boolean) || false,
    storagePath: (d.storage_path as string) || undefined,
  }))

  return {
    data: {
      db, dbIntermediaires, dbNotes, dbObjectifs, dbExerciceBank,
      dbPatientDocs, dbLetters, dbLetterAudit, dbAICallAudit,
      dbPrescriptions, dbClosedTreatments, profile,
    },
    patientMap: pm,
    misspelled,
  }
}

// ── Envoi des différences ───────────────────────────────────────

export async function pushProfile(userId: string, profile: ProfileData): Promise<void> {
  const row = profileToRow(profile)
  const { data, error } = await client().from('practitioners').update(row).eq('id', userId).select('id')
  if (error) throw new Error(`Update practitioners: ${error.message}`)
  if (!data?.length) throw new Error('Update practitioners: profil introuvable')
}

/** Ce qu'il reste à envoyer. Une fiche sans patient ne peut pas l'être : elle reste locale. */
function pendingDiff<I>(store: SyncStore<I>, data: LocalData, baseline: StoreBaseline) {
  const diff = diffItems(store.toItems(data), baseline, store)
  return { ...diff, inserts: diff.inserts.filter(({ item }) => !store.patient || store.patient(item) !== null) }
}

export function hasPendingChanges<I>(store: SyncStore<I>, data: LocalData, baseline: StoreBaseline): boolean {
  const { inserts, updates, deletes } = pendingDiff(store, data, baseline)
  return inserts.length + updates.length + deletes.length > 0
}

/**
 * Aligne une table sur le store local, sans toucher aux lignes inchangées.
 * Ajouts d'abord, suppressions en dernier : une coupure laisse au pire un
 * doublon, que la synchro suivante résorbe, jamais un trou.
 * Renvoie la nouvelle référence, ou `null` s'il n'y avait rien à envoyer.
 */
export async function pushStore<I>(
  userId: string, store: SyncStore<I>, data: LocalData, baseline: StoreBaseline, pm: PatientMap,
): Promise<StoreBaseline | null> {
  const { inserts, updates, deletes } = pendingDiff(store, data, baseline)
  if (inserts.length + updates.length + deletes.length === 0) return null

  const next = { ...baseline }
  const toCloudRow = async ({ item, row }: KeyedItem<I>): Promise<Row> => {
    const ref = store.patient?.(item)
    return {
      ...row, practitioner_id: userId,
      ...(ref ? { patient_id: await ensurePatient(userId, resolvePerson(ref, data), pm) } : {}),
    }
  }

  const insertRows = async (items: KeyedItem<I>[]) => {
    for (let i = 0; i < items.length; i += BATCH_SIZE) {
      const batch = items.slice(i, i + BATCH_SIZE)
      const rows: Row[] = []
      for (const keyed of batch) rows.push(await toCloudRow(keyed))
      const table = client().from(store.table)
      // defaultToNull: false → une colonne omise prend sa valeur par défaut.
      const { data: created, error } = await (store.upsertOn
        ? table.upsert(rows, { onConflict: store.upsertOn, defaultToNull: false })
        : table.insert(rows, { defaultToNull: false })).select('id')
      if (error) throw new Error(`Insert ${store.table}: ${error.message}`)
      if (created?.length !== batch.length) throw new Error(`Insert ${store.table}: réponse incomplète`)
      batch.forEach(({ key, hash }, n) => { next[key] = { h: hash, id: created[n].id as CloudId } })
    }
  }

  await insertRows(inserts)

  const vanished: KeyedItem<I>[] = []
  for (let i = 0; i < updates.length; i += PARALLEL_UPDATES) {
    const batch = updates.slice(i, i + PARALLEL_UPDATES)
    const rows: Row[] = []
    for (const keyed of batch) rows.push(await toCloudRow(keyed))
    await Promise.all(batch.map(async (keyed, n) => {
      const { data: touched, error } = await client().from(store.table).update(rows[n])
        .eq('id', keyed.id).eq('practitioner_id', userId).select('id')
      if (error) throw new Error(`Update ${store.table}: ${error.message}`)
      if (touched?.length) next[keyed.key] = { h: keyed.hash, id: keyed.id }
      else vanished.push(keyed) // supprimée ailleurs, mais modifiée ici : on la recrée
    }))
  }
  await insertRows(vanished)

  for (let i = 0; i < deletes.length; i += DELETE_BATCH_SIZE) {
    const batch = deletes.slice(i, i + DELETE_BATCH_SIZE)
    const { error } = await client().from(store.table).delete()
      .eq('practitioner_id', userId).in('id', batch.map(d => d.id))
    if (error) throw new Error(`Delete ${store.table}: ${error.message}`)
    for (const { key } of batch) delete next[key]
  }
  return next
}
