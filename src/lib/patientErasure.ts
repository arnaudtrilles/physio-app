/**
 * Suppression définitive d'un patient, côté appareil. Le cloud suit par
 * `SyncSession.erasePatient`, qui retient la demande tant qu'elle n'a pas abouti.
 */

import type { LocalData } from './syncStores'
import { pk } from './syncEngine'

/** Remplace le nom dans les registres d'usage : la trace reste, plus l'identité. */
export const ERASED_KEY = 'SUPPRIMÉ Patient'

export function withoutPatient<K extends keyof LocalData>(store: K, value: LocalData[K], patientKey: string): LocalData[K]
export function withoutPatient(store: keyof LocalData, value: unknown, patientKey: string): unknown {
  if (store === 'profile' || store === 'dbExerciceBank') return value
  const items = value as Array<{ nom?: string; prenom?: string; patientKey?: string }>
  if (store === 'dbLetterAudit' || store === 'dbAICallAudit') {
    return items.map(i => (i.patientKey === patientKey ? { ...i, patientKey: ERASED_KEY } : i))
  }
  const keyOf = (i: typeof items[number]) => (store === 'db' ? pk(i.nom || 'Anonyme', i.prenom || '') : i.patientKey)
  return items.filter(i => keyOf(i) !== patientKey)
}

export function patientFiles(data: Pick<LocalData, 'db' | 'dbPatientDocs' | 'dbPrescriptions'>, patientKey: string): string[] {
  const files = [
    ...data.db.filter(b => pk(b.nom || 'Anonyme', b.prenom || '') === patientKey).flatMap(b => b.documents ?? []),
    ...data.dbPatientDocs.filter(d => d.patientKey === patientKey),
    ...data.dbPrescriptions.filter(p => p.patientKey === patientKey).flatMap(p => (p.prescriptions ?? []).map(e => e.document)),
  ]
  return files.flatMap(f => f?.storagePath ?? [])
}
