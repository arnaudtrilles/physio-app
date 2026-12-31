import type { BilanIntermediaireRecord, BilanRecord, BilanType, NoteSeanceRecord } from '../../types'
import { pk } from '../../lib/syncEngine'
import { DEFAULT_ZONE_FOR_BILAN, getBilanType } from '../../utils/bilanRouter'
import { LECTURE_VERSION, lectureSystemPrompt, lectureUserPrompt, parseLecture } from '../../utils/lecture'
import { hashInputs } from '../../utils/pdfCache'
import { buildPatientDossier } from '../../utils/patientDossier'
import { parseFrDate } from '../../utils/parseFrDate'
import { callClaudeSecure } from '../../utils/claudeSecure'
import { ZONE_NAMES } from '../../utils/patientOverview'
import { useDatabaseContext } from './DatabaseContext'

export type LectureDoc =
  | { kind: 'bilan'; record: BilanRecord }
  | { kind: 'suivi' | 'sortie'; record: BilanIntermediaireRecord }
  | { kind: 'seance'; record: NoteSeanceRecord }

type Identity = { nom: string; prenom: string; dateNaissance: string }

/** Ce qu'on peut faire depuis le dossier : ouvrir, reprendre ou générer un document. */
export function useDossierActions() {
  const {
    apiKey, db, dbIntermediaires, dbNotes, getPatientSexe, profession,
    exportBilanFromRecord, recordAIAudit, showToast, setDb, setDbIntermediaires,
    setBilanDocuments, setBilanIntermediaireZone, setBilanNotes, setBilanZoneBackStep, setCurrentBilanDataOverride,
    setCurrentBilanId, setCurrentBilanIntermediaireData, setCurrentBilanIntermediaireId, setCurrentNoteSeanceData,
    setCurrentNoteSeanceId, setDbNotes, setDiagnosticPhysio, setEvolutionZoneType, setFicheBackStep,
    setFicheExerciceContextOverride, setFicheExerciceSource, setFormData, setNoteSeanceZone, setPatientMode,
    setSelectedBodyZone, setSilhouetteData, setStep,
  } = useDatabaseContext()

  const identify = (r: Identity) =>
    setFormData(prev => ({ ...prev, nom: r.nom, prenom: r.prenom, dateNaissance: r.dateNaissance }))

  const selectBilan = (record: BilanRecord) => {
    identify(record)
    setSelectedBodyZone(record.zone ?? null)
    setCurrentBilanId(record.id)
    setCurrentBilanDataOverride(record.bilanData ?? null)
  }

  const lectureSource = (doc: LectureDoc) => {
    const { record } = doc
    const zone = record.bilanType ?? getBilanType(record.zone ?? '')
    const key = pk(record.nom || 'Anonyme', record.prenom || '')
    const day = parseFrDate(doc.kind === 'seance' ? doc.record.dateSeance : doc.record.dateBilan)
    const read = (r: { id: number; nom: string; prenom: string; bilanType?: BilanType; zone?: string }, date: string) => {
      const gap = parseFrDate(date) - day
      return pk(r.nom || 'Anonyme', r.prenom || '') === key && (r.bilanType ?? getBilanType(r.zone ?? '')) === zone
        && (gap < 0 || (gap === 0 && r.id <= record.id))
    }
    const bilans = db.filter(r => read(r, r.dateBilan))
    const user = lectureUserPrompt({
      target: doc.kind === 'seance' ? `séance n°${doc.record.numSeance} du ${doc.record.dateSeance}`
        : `${doc.kind === 'bilan' ? 'bilan initial' : doc.kind === 'sortie' ? 'bilan de sortie' : 'bilan intermédiaire'} du ${doc.record.dateBilan}`,
      dossier: buildPatientDossier({
        bilans, intermediaires: dbIntermediaires.filter(r => read(r, r.dateBilan)), notes: dbNotes.filter(n => read(n, n.dateSeance)),
      }),
      zone: ZONE_NAMES[zone] ?? zone,
      sexe: getPatientSexe(key),
    })
    const baseline = [...bilans].sort((a, b) => parseFrDate(a.dateBilan) - parseFrDate(b.dateBilan) || a.id - b.id)[0]?.bilanData
    return { user, hash: hashInputs([LECTURE_VERSION, user]), baseline }
  }

  return {
    editBilan: (record: BilanRecord) => {
      selectBilan(record)
      setBilanNotes(record.notes ?? '')
      setDiagnosticPhysio(record.diagnosticPhysio ?? '')
      setSilhouetteData(record.silhouetteData ?? {})
      setBilanDocuments(record.documents ?? [])
      setBilanZoneBackStep('database')
      setStep('bilan_zone')
    },
    openReport: (record: BilanRecord) => {
      selectBilan(record)
      setBilanDocuments(record.documents ?? [])
      setStep('analyse_ia')
    },
    bilanExercises: (record: BilanRecord) => {
      selectBilan(record)
      setFicheBackStep('database')
      setStep('fiche_exercice')
    },
    newBilan: (patient: Identity, zone: BilanType | null) => {
      identify(patient)
      setPatientMode('existing')
      setSelectedBodyZone(zone && DEFAULT_ZONE_FOR_BILAN[zone])
      setBilanZoneBackStep('identity')
      setStep('identity')
    },
    evolutionReport: (patient: Identity, zone: BilanType) => {
      identify(patient)
      setEvolutionZoneType(zone)
      setStep('evolution_ia')
    },
    editInterm: (rec: BilanIntermediaireRecord) => {
      identify(rec)
      setCurrentBilanIntermediaireId(rec.id)
      setCurrentBilanIntermediaireData(rec.data ?? null)
      if (rec.type === 'sortie') {
        setSelectedBodyZone(rec.zone ?? null)
        setStep('bilan_sortie')
      } else {
        setBilanIntermediaireZone(rec.zone ?? null)
        setStep('bilan_intermediaire')
      }
    },
    /** Même mise en page que le bilan initial, d'où la conversion en BilanRecord. */
    exportInterm: (rec: BilanIntermediaireRecord) => exportBilanFromRecord({
      id: rec.id, nom: rec.nom, prenom: rec.prenom,
      dateNaissance: rec.dateNaissance, dateBilan: rec.dateBilan,
      zoneCount: 1, zone: rec.zone, bilanType: rec.bilanType,
      bilanData: rec.data, notes: rec.notes, status: rec.status,
      avatarBg: rec.avatarBg,
    } as BilanRecord, rec.type === 'sortie' ? 'sortie' : 'intermediaire'),
    intermExercises: (rec: BilanIntermediaireRecord) => {
      setFormData(prev => ({ ...prev, nom: rec.nom, prenom: rec.prenom, dateNaissance: rec.dateNaissance }))
      setFicheExerciceContextOverride({ zone: rec.zone ?? '' })
      setFicheExerciceSource({ type: 'intermediaire', id: rec.id })
      setSelectedBodyZone(rec.zone ?? null)
      setFicheBackStep('database')
      setStep('fiche_exercice')
    },
    editNote: (note: NoteSeanceRecord) => {
      identify(note)
      setNoteSeanceZone(note.zone ?? null)
      setCurrentNoteSeanceId(note.id)
      setCurrentNoteSeanceData(note.data)
      setStep('note_seance')
    },
    noteExercises: (note: NoteSeanceRecord) => {
      setFormData(prev => ({ ...prev, nom: note.nom, prenom: note.prenom, dateNaissance: note.dateNaissance }))
      setFicheExerciceContextOverride({ zone: note.zone ?? '' })
      setFicheExerciceSource({ type: 'note', id: note.id })
      setSelectedBodyZone(note.zone ?? null)
      setFicheBackStep('database')
      setStep('fiche_exercice')
    },
    /** Ce que la lecture reçoit : le dossier de la zone jusqu'au document lu, inclus. */
    lectureSource,
    readDossier: async (doc: LectureDoc) => {
      if (!apiKey) { showToast('La lecture n’est pas disponible pour le moment.', 'error'); return }
      showToast('Lecture du dossier en cours…', 'info')
      const { record } = doc
      try {
        const { user, hash } = lectureSource(doc)
        const raw = await callClaudeSecure({
          apiKey, systemPrompt: lectureSystemPrompt(doc.kind, profession), userPrompt: user,
          maxOutputTokens: 4096, jsonMode: true,
          patient: { nom: record.nom, prenom: record.prenom, patientKey: pk(record.nom, record.prenom) },
          category: 'lecture', onAudit: recordAIAudit,
        })
        const lecture = parseLecture(raw, user, hash)
        if (!lecture) throw new Error('lecture vide')
        // Le nom a été masqué avant l'envoi : le prénom ne revient qu'ici, sur l'appareil.
        const named = JSON.parse(JSON.stringify(lecture).replaceAll('[PATIENT]', JSON.stringify(record.prenom || 'le patient').slice(1, -1))) as typeof lecture
        const save = <T extends { id: number }>(prev: T[]) => prev.map(r => (r.id === record.id ? { ...r, lecture: named } : r))
        if (doc.kind === 'bilan') setDb(save)
        else if (doc.kind === 'seance') setDbNotes(save)
        else setDbIntermediaires(save)
        showToast('Lecture prête', 'success')
      } catch { showToast('La lecture a échoué. Réessayez dans un instant.', 'error') }
    },
  }
}
