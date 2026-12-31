import { formatMeasures } from '../session/sessionModel'
import type { BilanIntermediaireRecord, BilanRecord, BilanType, NoteSeanceRecord } from '../../types'
import { pk } from '../../lib/syncEngine'
import { DEFAULT_ZONE_FOR_BILAN, getBilanType } from '../../utils/bilanRouter'
import { callClaudeSecure } from '../../utils/claudeSecure'
import { ZONE_NAMES } from '../../utils/patientOverview'
import { analyseSeanceMiniSchema } from '../../utils/validation'
import { useDatabaseContext } from './DatabaseContext'

type Identity = { nom: string; prenom: string; dateNaissance: string }

/** Ce qu'on peut faire depuis le dossier : ouvrir, reprendre ou générer un document. */
export function useDossierActions() {
  const {
    apiKey, db, dbIntermediaires, dbNotes,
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
      // Build context from intermediaire + historique
      const patKey = rec.patientKey
      const bt = rec.bilanType ?? getBilanType(rec.zone ?? '')
      const allNotes = dbNotes.filter(n => n.patientKey === patKey && (n.bilanType ?? getBilanType(n.zone ?? '')) === bt)
      const allBilans = db.filter(r => pk(r.nom || '', r.prenom || '') === patKey && (r.bilanType ?? getBilanType(r.zone ?? '')) === bt)
      const historiqueStr = [
        ...allBilans.map(b => `Bilan initial ${b.dateBilan} — EVN ${b.evn ?? '?'}/10`),
        ...allNotes.map(n => `Séance n°${n.numSeance} — EVA ${n.data.eva}/10 — ${n.data.evolution} — ${[n.data.interventions.join(', '), formatMeasures(n.data.mesures)].filter(Boolean).join(' — ')}`),
      ].join('\n')
      const tc = (rec.data?.troncCommun as Record<string, unknown>) ?? {}
      const evnData = (tc.evn as Record<string, unknown>) ?? {}
      setFicheExerciceContextOverride({
        zone: rec.zone ?? '',
        bilanData: rec.data ?? {},
        notesLibres: `BILAN INTERMÉDIAIRE — EVN actuelle: ${evnData.pireActuel ?? '?'}/10 (initiale: ${evnData.pireInitial ?? '?'}/10)\nHistorique du patient:\n${historiqueStr}`,
      })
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
      const patKey = note.patientKey
      const bt = note.bilanType ?? getBilanType(note.zone ?? '')
      const allNotesForZone = dbNotes.filter(n => n.patientKey === patKey && (n.bilanType ?? getBilanType(n.zone ?? '')) === bt).sort((a, b) => a.id - b.id)
      const allBilansForZone = db.filter(r => pk(r.nom || '', r.prenom || '') === patKey && (r.bilanType ?? getBilanType(r.zone ?? '')) === bt)
      const allIntersForZone = dbIntermediaires.filter(r => r.patientKey === patKey && (r.bilanType ?? getBilanType(r.zone ?? '')) === bt)
      const historiqueStr = [
        ...allBilansForZone.map(b => `Bilan initial ${b.dateBilan} — EVN ${b.evn ?? '?'}/10`),
        ...allIntersForZone.map(r => { const tc = (r.data?.troncCommun as Record<string, unknown>)?.evn as Record<string, unknown> ?? {}; return `Bilan intermédiaire ${r.dateBilan} — EVN ${tc.pireActuel ?? '?'}/10` }),
        ...allNotesForZone.map(n => `Séance n°${n.numSeance} ${n.dateSeance} — EVA ${n.data.eva}/10 — ${n.data.evolution} — ${[n.data.interventions.join(', '), formatMeasures(n.data.mesures)].filter(Boolean).join(' — ')}`),
      ].join('\n')
      setFicheExerciceContextOverride({
        zone: note.zone ?? '',
        bilanData: {},
        notesLibres: `SÉANCE n°${note.numSeance} du ${note.dateSeance}\nEVA: ${note.data.eva}/10 — ${note.data.evolution}\nInterventions: ${note.data.interventions.join(', ')}\nDosage: ${note.data.detailDosage}\nTolérance: ${note.data.tolerance} ${note.data.toleranceDetail}\nRessenti: ${note.data.noteSubjective}\n\nHistorique complet du patient:\n${historiqueStr}`,
      })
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
        const allNotes = dbNotes.filter(n => n.patientKey === patKey && (n.bilanType ?? getBilanType(n.zone ?? '')) === zt).sort((a, b) => a.id - b.id)
        const allBilans = db.filter(r => pk(r.nom || '', r.prenom || '') === patKey && (r.bilanType ?? getBilanType(r.zone ?? '')) === zt)
        const allInters = dbIntermediaires.filter(r => r.patientKey === patKey && (r.bilanType ?? getBilanType(r.zone ?? '')) === zt)
        const bilansStr = allBilans.map(b => {
          const d = b.bilanData?.douleur as Record<string, unknown> | undefined
          const sc = b.bilanData?.scores as Record<string, unknown> | undefined
          const lines = [`--- Bilan initial ${b.dateBilan} ---`, `EVN : ${b.evn ?? '?'}/10`]
          if (d?.douleurType) lines.push(`Type douleur : ${d.douleurType} | Évolution : ${d.situation ?? 'N/R'} | Nocturne : ${d.douleurNocturne ?? 'N/R'}`)
          if (sc && Object.keys(sc).length > 0) lines.push(`Scores : ${JSON.stringify(sc)}`)
          if (b.ficheExercice?.markdown) { const md = b.ficheExercice.markdown; lines.push(`Exercices prescrits : ${md.length > 300 ? md.slice(0, 300) + '...' : md}`) }
          return lines.join('\n')
        }).join('\n\n')
        const intersStr = allInters.map(r => {
          const tc2 = (r.data?.troncCommun as Record<string, unknown>) ?? {}
          const evn2 = (tc2.evn as Record<string, unknown>) ?? {}
          const lines = [`--- Bilan intermédiaire ${r.dateBilan} ---`, `EVN pire : ${evn2.pireActuel ?? '?'}/10 (initial: ${evn2.pireInitial ?? '?'}) | Évolution globale : ${tc2.evolutionGlobale ?? 'N/R'}`]
          if (r.analyseIA) lines.push(`Diagnostic IA : ${r.analyseIA.noteDiagnostique.titre} — ${r.analyseIA.noteDiagnostique.evolution}`)
          if (r.ficheExercice?.markdown) { const md = r.ficheExercice.markdown; lines.push(`Exercices prescrits : ${md.length > 300 ? md.slice(0, 300) + '...' : md}`) }
          return lines.join('\n')
        }).join('\n\n')
        const notesStr = allNotes.map(n => {
          const lines = [`--- Séance n°${n.numSeance} (${n.dateSeance}) ---`,
            `EVA : ${n.data.eva}/10 | Observance : ${n.data.observance} | Tolérance : ${n.data.tolerance}${n.data.toleranceDetail ? ` (${n.data.toleranceDetail})` : ''}`,
            `Évolution : ${n.data.evolution}`,
            `Interventions : ${n.data.interventions.join(', ')}`]
          if (n.data.prochaineEtape?.length) lines.push(`Prochaines étapes : ${n.data.prochaineEtape.join(', ')}`)
          if (formatMeasures(n.data.mesures)) lines.push(`Tests et mesures : ${formatMeasures(n.data.mesures)}`)
          if (n.data.noteSubjective) lines.push(`Ressenti patient : ${n.data.noteSubjective}`)
          if (n.analyseIA) {
            if (n.analyseIA.resume) lines.push(`Analyse : ${n.analyseIA.resume}`)
            if (n.analyseIA.focus) lines.push(`Focus : ${n.analyseIA.focus}`)
            if (n.analyseIA.conseil) lines.push(`Conseil : ${n.analyseIA.conseil}`)
          }
          if (n.ficheExercice?.markdown) { const md = n.ficheExercice.markdown; lines.push(`Exercices prescrits : ${md.length > 300 ? md.slice(0, 300) + '...' : md}`) }
          return lines.join('\n')
        }).join('\n\n')
        const historiqueStr = [bilansStr, intersStr, notesStr].filter(Boolean).join('\n\n')
        const raw = await callClaudeSecure({
          apiKey,
          systemPrompt: 'Tu es un kinésithérapeute expert. Analyse la séance actuelle dans le contexte de tout l\'historique COMPLET du patient (bilans, bilans intermédiaires, séances précédentes, analyses IA, exercices prescrits). Sois concis. Réponds UNIQUEMENT en JSON valide.',
          userPrompt: `HISTORIQUE COMPLET DU PATIENT (${ZONE_NAMES[zt] ?? zt}) :\n${historiqueStr}\n\nSÉANCE ACTUELLE (n°${note.numSeance}) :\nEVA : ${note.data.eva}/10\nÉvolution : ${note.data.evolution}\nObservance : ${note.data.observance}\nInterventions : ${note.data.interventions.join(', ')}\nDosage : ${note.data.detailDosage}\nTolérance : ${note.data.tolerance} ${note.data.toleranceDetail}\nRessenti : ${note.data.noteSubjective}\nProchaine étape : ${note.data.prochaineEtape.join(', ')}\nNote : ${note.data.notePlan}\n\nRéponds en JSON :\n{"resume":"1-2 phrases résumant la séance","evolution":"1 phrase sur la tendance globale de l'évolution","vigilance":["point de vigilance 1","point 2 si pertinent"],"focus":"1 phrase sur quoi se focaliser à la prochaine séance","conseil":"1-2 phrases de conseil IA basé sur la direction de la symptomatologie et l'historique — concret et actionnable"}`,
          maxOutputTokens: 2048,
          jsonMode: true,
          patient: { nom: note.nom, prenom: note.prenom, patientKey: note.patientKey },
          category: 'note_seance_mini',
          onAudit: recordAIAudit,
        })
        const parsed = analyseSeanceMiniSchema.parse(JSON.parse(raw))
        const mini = { generatedAt: new Date().toISOString(), resume: stripMd(parsed.resume), evolution: stripMd(parsed.evolution), vigilance: parsed.vigilance.map(stripMd), focus: stripMd(parsed.focus), conseil: stripMd(parsed.conseil ?? '') }
        setDbNotes(prev => prev.map(n => n.id === note.id ? { ...n, analyseIA: mini } : n))
        showToast('Analyse générée', 'success')
      } catch { showToast('L’analyse a échoué. Réessayez dans un instant.', 'error') }
    },
  }
}
