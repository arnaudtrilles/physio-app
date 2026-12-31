import { createContext, useContext } from 'react'
import type { Dispatch, ReactNode, SetStateAction } from 'react'
import type {
  AICallAuditEntry,
  BilanDocument,
  BilanIntermediaireRecord,
  BilanRecord,
  BilanType,
  ClosedTreatment,
  NoteSeanceRecord,
  PatientDocument,
  PatientPrescription,
  PrescriptionEntry,
  SmartObjectif,
  PrescriptionDocument,
} from '../../types'
import type { NoteSeanceData } from '../NoteSeance'
import type { PatientOverview } from '../../utils/patientOverview'

export type Step =
  | 'dashboard'
  | 'database'
  | 'profile'
  | 'settings'
  | 'pricing'
  | 'identity'
  | 'bilan_zone'
  | 'bilan_intermediaire'
  | 'note_intermediaire'
  | 'note_seance'
  | 'pdf_preview'
  | 'analyse_ia'
  | 'evolution_ia'
  | 'fiche_exercice'
  | 'letter'
  | 'bilan_sortie'

export type TreatmentEpisode = {
  idx: number
  startExclusive: number
  endInclusive: number
  isActive: boolean
  closure?: ClosedTreatment
}

export type RxDoc = PrescriptionDocument
export type MaskingItem = { dataUrl: string; name: string; mimeType: string }
export type RxEditPopupState = { mode: 'add' | 'edit'; entry?: PrescriptionEntry } | null
export type RxEditFormState = {
  nbSeances: string
  prescripteur: string
  datePrescription: string
  seancesAnterieures: string
  bilanType: BilanType | ''
  customLabel: string
}
export type FicheExerciceContext = {
  zone: string
}
export type FicheExerciceSource = { type: 'note' | 'intermediaire'; id: number }
export type FormDataValue = {
  nom: string
  prenom: string
  dateNaissance: string
  sexe: '' | 'masculin' | 'feminin'
  profession: string
  sport: string
  famille: string
  chirurgie: string
  notes: string
}
export type LetterZonePickerAction = {
  action: 'letter' | 'bilan_sortie' | 'seance' | 'intermediaire'
} | null
export type ResumeBilanState = { record: BilanRecord; bilanNum: number } | null

export interface DatabaseContextValue {
  // ── State (read-only values) ──────────────────────────────────────────────
  apiKey: string
  profession: string
  getPatientSexe: (patientKey: string) => 'masculin' | 'feminin' | undefined
  consultationChooserOpen: boolean
  db: BilanRecord[]
  patients: PatientOverview[]
  /** Clés des patients archivés. */
  archivedPatients: string[]
  restorePatient: (patientKey: string) => void
  startSession: (patientKey: string) => void
  dbIntermediaires: BilanIntermediaireRecord[]
  dbNotes: NoteSeanceRecord[]
  expandedClosedEpisodes: Set<string>
  exportingRecordId: number | null
  openTimelineKey: string | null
  orphanPopupOpen: boolean
  rxDocViewer: RxDoc | null
  rxEditDoc: RxDoc | null
  rxEditForm: RxEditFormState
  rxEditPopup: RxEditPopupState
  rxGroupPicker: (PrescriptionEntry & { done: number })[] | null
  searchQuery: string
  selectedPatient: string | null
  dbObjectifs: SmartObjectif[]
  dbPatientDocs: PatientDocument[]
  dbPrescriptions: PatientPrescription[]

  // ── Setters ──────────────────────────────────────────────────────────────
  setBilanDocuments: Dispatch<SetStateAction<BilanDocument[]>>
  setBilanIntermediaireZone: Dispatch<SetStateAction<string | null>>
  setBilanNotes: Dispatch<SetStateAction<string>>
  setDiagnosticPhysio: Dispatch<SetStateAction<string>>
  setBilanZoneBackStep: Dispatch<SetStateAction<'identity' | 'database'>>
  setConsultationChooserOpen: Dispatch<SetStateAction<boolean>>
  setCurrentBilanDataOverride: Dispatch<SetStateAction<Record<string, unknown> | null>>
  setCurrentBilanId: Dispatch<SetStateAction<number | null>>
  setCurrentBilanIntermediaireData: Dispatch<SetStateAction<Record<string, unknown> | null>>
  setCurrentBilanIntermediaireId: Dispatch<SetStateAction<number | null>>
  setCurrentNoteSeanceData: Dispatch<SetStateAction<NoteSeanceData | null>>
  setCurrentNoteSeanceId: Dispatch<SetStateAction<number | null>>
  setDb: Dispatch<SetStateAction<BilanRecord[]>>
  setDbNotes: Dispatch<SetStateAction<NoteSeanceRecord[]>>
  setDbObjectifs: Dispatch<SetStateAction<SmartObjectif[]>>
  setDbPatientDocs: Dispatch<SetStateAction<PatientDocument[]>>
  setDbPrescriptions: Dispatch<SetStateAction<PatientPrescription[]>>
  setDeletingBilanId: Dispatch<SetStateAction<number | null>>
  setDeletingIntermediaireId: Dispatch<SetStateAction<number | null>>
  setDeletingNoteSeanceId: Dispatch<SetStateAction<number | null>>
  setArchivingPatientKey: Dispatch<SetStateAction<string | null>>
  setDeletingPatientKey: Dispatch<SetStateAction<string | null>>
  setEvolutionZoneType: Dispatch<SetStateAction<BilanType | null>>
  setExpandedClosedEpisodes: Dispatch<SetStateAction<Set<string>>>
  setFicheBackStep: Dispatch<SetStateAction<'analyse_ia' | 'database'>>
  setFicheExerciceContextOverride: Dispatch<SetStateAction<FicheExerciceContext | null>>
  setFicheExerciceSource: Dispatch<SetStateAction<FicheExerciceSource | null>>
  setFormData: Dispatch<SetStateAction<FormDataValue>>
  setLetterZonePicker: Dispatch<SetStateAction<LetterZonePickerAction>>
  setNoteSeanceZone: Dispatch<SetStateAction<string | null>>
  setOrphanPopupOpen: Dispatch<SetStateAction<boolean>>
  setPatientDocMaskingQueue: Dispatch<SetStateAction<MaskingItem[]>>
  setPatientMode: Dispatch<SetStateAction<'new' | 'existing'>>
  setResumeBilan: Dispatch<SetStateAction<ResumeBilanState>>
  setRxDocViewer: Dispatch<SetStateAction<RxDoc | null>>
  setRxEditDoc: Dispatch<SetStateAction<RxDoc | null>>
  setRxEditForm: Dispatch<SetStateAction<RxEditFormState>>
  setRxEditPopup: Dispatch<SetStateAction<RxEditPopupState>>
  setRxGroupPicker: Dispatch<SetStateAction<(PrescriptionEntry & { done: number })[] | null>>
  setRxMaskingItem: Dispatch<SetStateAction<MaskingItem | null>>
  setSearchQuery: Dispatch<SetStateAction<string>>
  setSelectedBodyZone: Dispatch<SetStateAction<string | null>>
  setSelectedPatient: Dispatch<SetStateAction<string | null>>
  setEditingPatientKey: Dispatch<SetStateAction<string | null>>
  setShowAddPatientChoice: Dispatch<SetStateAction<boolean>>
  setSilhouetteData: Dispatch<SetStateAction<Record<string, unknown>>>
  setStep: (step: Step) => void

  // ── Helpers ──────────────────────────────────────────────────────────────
  closeTreatment: (patientKey: string, bilanType: BilanType, zone?: string) => void
  deleteClosedEpisode: (patientKey: string, bilanType: BilanType, ep: TreatmentEpisode) => void
  exportBilanFromRecord: (record: BilanRecord, mode?: 'initial' | 'intermediaire' | 'sortie') => Promise<void>
  getClosureTimes: (patientKey: string, bilanType: BilanType) => number[]
  getIntermediairePreFill: (patKey: string, zone: string) => Record<string, unknown>
  getPatientBilans: (key: string) => BilanRecord[]
  getPatientBilanTypes: (patientKey: string) => BilanType[]
  getPatientIntermediaires: (key: string) => BilanIntermediaireRecord[]
  getPatientNotes: (key: string) => NoteSeanceRecord[]
  getTreatmentEpisodes: (patientKey: string, bilanType: BilanType) => TreatmentEpisode[]
  isBirthday: (dateNaissance?: string) => boolean
  isPrescriptionCurrent: (patientKey: string, pr: PrescriptionEntry) => boolean
  isTreatmentClosed: (patientKey: string, bilanType: BilanType) => boolean
  isZoneCollapsed: (patientKey: string, bilanType: BilanType) => boolean
  openNoteIntermediaire: (rec: BilanIntermediaireRecord) => void
  parseFrDate: (raw: string | undefined) => number
  recordAIAudit: (entry: AICallAuditEntry) => void
  reopenTreatment: (_patientKey: string, _bilanType: BilanType, ep: TreatmentEpisode) => void
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void
  stripMd: (s: string) => string
  toggleTimeline: (key: string) => void
  toggleZoneCollapsed: (patientKey: string, bilanType: BilanType) => void

  // ── Touch handlers ───────────────────────────────────────────────────────
}

const DatabaseContext = createContext<DatabaseContextValue | null>(null)

export function DatabaseProvider({ value, children }: { value: DatabaseContextValue; children: ReactNode }) {
  return <DatabaseContext.Provider value={value}>{children}</DatabaseContext.Provider>
}

export function useDatabaseContext(): DatabaseContextValue {
  const ctx = useContext(DatabaseContext)
  if (!ctx) throw new Error('useDatabaseContext must be used within a DatabaseProvider')
  return ctx
}
