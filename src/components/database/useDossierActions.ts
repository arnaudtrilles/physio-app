import type { BilanIntermediaireRecord, BilanRecord, BilanType, NoteSeanceRecord } from '../../types'
import { pk } from '../../lib/syncEngine'
import { DEFAULT_ZONE_FOR_BILAN, getBilanType } from '../../utils/bilanRouter'
import { buildAnalyseSeancePrompt } from '../../utils/analyseSeancePrompt'
import { buildPatientDossier } from '../../utils/patientDossier'
import { parseFrDate } from '../../utils/parseFrDate'
import { callClaudeSecure } from '../../utils/claudeSecure'
import { ZONE_NAMES } from '../../utils/patientOverview'
import { analyseSeanceMiniSchema } from '../../utils/validation'
import { useDatabaseContext } from './DatabaseContext'

type Identity = { nom: string; prenom: string; dateNaissance: string }

/** Ce qu'on peut faire depuis le dossier : ouvrir, reprendre ou générer un document. */
export function useDossierActions() {
  const {
    apiKey, db, dbIntermediaires, dbNotes, getPatientSexe, profession,
    exportBilanFromRecord, recordAIAudit, showToast, stripMd,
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
    analyseNote: async (note: NoteSeanceRecord) => {
      const zt = note.bilanType ?? getBilanType(note.zone ?? '')
      if (!apiKey) { showToast('L’analyse n’est pas disponible pour le moment.', 'error'); return }
      showToast('Analyse en cours…', 'info')
      try {
        const patKey = note.patientKey
        const sameZone = (r: { bilanType?: BilanType; zone?: string }) => (r.bilanType ?? getBilanType(r.zone ?? '')) === zt
        const before = (date: string, id: number) => {
          const gap = parseFrDate(date) - parseFrDate(note.dateSeance)
          return gap < 0 || (gap === 0 && id < note.id)
        }
        const { system, user } = buildAnalyseSeancePrompt({
          note,
          dossier: buildPatientDossier({
            bilans: db.filter(r => pk(r.nom || '', r.prenom || '') === patKey && sameZone(r) && before(r.dateBilan, r.id)),
            intermediaires: dbIntermediaires.filter(r => r.patientKey === patKey && sameZone(r) && before(r.dateBilan, r.id)),
            notes: dbNotes.filter(n => n.patientKey === patKey && sameZone(n) && before(n.dateSeance, n.id)),
          }),
          zone: ZONE_NAMES[zt] ?? zt,
          sexe: getPatientSexe(patKey),
          profession,
        })
        const raw = await callClaudeSecure({
          apiKey,
          systemPrompt: system,
          userPrompt: user,
          maxOutputTokens: 2048,
          jsonMode: true,
          patient: { nom: note.nom, prenom: note.prenom, patientKey: note.patientKey },
          category: 'note_seance_mini',
          onAudit: recordAIAudit,
        })
        const parsed = analyseSeanceMiniSchema.parse(JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0] ?? raw))
        const mini = { generatedAt: new Date().toISOString(), resume: stripMd(parsed.resume), evolution: stripMd(parsed.evolution), vigilance: parsed.vigilance.map(stripMd), focus: stripMd(parsed.focus), conseil: stripMd(parsed.conseil ?? '') }
        setDbNotes(prev => prev.map(n => n.id === note.id ? { ...n, analyseIA: mini } : n))
        showToast('Analyse générée', 'success')
      } catch { showToast('L’analyse a échoué. Réessayez dans un instant.', 'error') }
    },
  }
}
