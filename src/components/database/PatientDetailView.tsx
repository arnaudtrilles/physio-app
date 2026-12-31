import { useState } from 'react'
import type { BilanType } from '../../types'
import { deleteDocBlob } from '../../lib/documentStorage'
import { DEFAULT_ZONE_FOR_BILAN, getBilanType } from '../../utils/bilanRouter'
import { computeAge } from '../../utils/clinicalPrompt'
import { isEmptyBilan } from '../../utils/patientOverview'
import { IconActivity, IconArchive, IconCake, IconClipboard, IconEdit, IconMoreH, IconPlus, IconTrash } from '../../design/icons'
import { ActionSheet } from '../../design/sheets'
import { Avatar, BackButton } from '../../design/ui'
import { DossierDocuments } from '../DossierDocuments'
import { ConsultationChooser } from '../patient/ConsultationChooser'
import { SmartObjectifs } from '../SmartObjectifs'
import { useDatabaseContext } from './DatabaseContext'
import { EpisodeCard } from './EpisodeCard'
import { PrescriptionTracking } from './PrescriptionTracking'
import { useDossierActions } from './useDossierActions'

// Suivi des prescriptions : prêt, mais masqué pour la première version.
const SHOW_PRESCRIPTION_TRACKING: boolean = false

const formatBirth = (raw: string) => (raw.includes('-') ? raw.split('-').reverse().join('/') : raw)

/** Dossier d'un patient : suivi par prise en charge, objectifs, documents. */
export function PatientDetailView() {
  const { selectedPatient } = useDatabaseContext()
  return selectedPatient ? <Dossier patientKey={selectedPatient} /> : null
}

function Dossier({ patientKey }: { patientKey: string }) {
  const {
    consultationChooserOpen, db, dbObjectifs, dbPatientDocs, dbPrescriptions,
    getIntermediairePreFill, getPatientBilans, getPatientBilanTypes, getPatientIntermediaires, getPatientNotes,
    getTreatmentEpisodes, isBirthday, isTreatmentClosed, startSession,
    setBilanIntermediaireZone, setConsultationChooserOpen, setCurrentBilanIntermediaireData, setCurrentBilanIntermediaireId,
    setDb, setDbObjectifs, setDbPatientDocs, setArchivingPatientKey, setDeletingPatientKey, setEditingPatientKey, setFormData, setLetterZonePicker,
    setPatientDocMaskingQueue, setSelectedBodyZone, setSelectedPatient, setStep,
  } = useDatabaseContext()
  const { newBilan } = useDossierActions()
  const [tab, setTab] = useState<'suivi' | 'objectifs' | 'documents'>('suivi')
  const [menuOpen, setMenuOpen] = useState(false)

  const records = getPatientBilans(patientKey)
  const patient = records[0]
  const bilans = records.filter(r => !isEmptyBilan(r))
  const typeOf = (r: { bilanType?: BilanType; zone?: string }) => r.bilanType ?? getBilanType(r.zone ?? '')
  const isOpen = (zone: BilanType) => !isTreatmentClosed(patientKey, zone)

  // Zones avec au moins un rendez-vous ou une ordonnance.
  const zonesWithBilan = new Set(bilans.map(typeOf))
  const zones = [...new Set([
    ...zonesWithBilan,
    ...getPatientIntermediaires(patientKey).map(typeOf),
    ...getPatientNotes(patientKey).map(typeOf),
    ...(dbPrescriptions.find(p => p.patientKey === patientKey)?.prescriptions ?? []).flatMap(pr => pr.bilanType ?? []),
  ])]
  const openZones = zones.filter(isOpen)
  const reviewable = openZones.filter(z => zonesWithBilan.has(z))
  const episodes = zones
    .flatMap(zone => {
      const list = getTreatmentEpisodes(patientKey, zone)
      return list.map(episode => ({ zone, episode, count: list.length }))
    })
    .sort((a, b) => Number(b.episode.isActive) - Number(a.episode.isActive))

  const standaloneDocs = dbPatientDocs.filter(d => d.patientKey === patientKey)
  const docCount = standaloneDocs.length + bilans.reduce((n, b) => n + (b.documents?.length ?? 0), 0)
  const goalCount = dbObjectifs.filter(o => o.patientKey === patientKey && o.status === 'en_cours').length
  const age = patient?.dateNaissance ? computeAge(patient.dateNaissance) : null
  const tabs = [
    { id: 'suivi', label: 'Suivi' },
    { id: 'objectifs', label: goalCount ? `Objectifs (${goalCount})` : 'Objectifs' },
    { id: 'documents', label: docCount ? `Documents (${docCount})` : 'Documents' },
  ] as const

  const identify = () => setFormData(prev => ({ ...prev, nom: patient?.nom ?? '', prenom: patient?.prenom ?? '', dateNaissance: patient?.dateNaissance ?? '' }))
  const zoneRecord = (zone: BilanType) => records.find(r => typeOf(r) === zone)?.zone ?? DEFAULT_ZONE_FOR_BILAN[zone] ?? ''

  return (
    <>
      <div className="scroll-area">
        <div className="patients-detail-inner fade-in">
          <header className="dossier-head">
            <BackButton onClick={() => setSelectedPatient(null)} label="Retour à la liste" />
            <Avatar name={patientKey} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <h1>{patientKey}</h1>
              {age !== null && (
                <div className="ui-subtitle" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {age} ans, {patient?.sexe === 'feminin' ? 'née' : patient?.sexe === 'masculin' ? 'né' : 'né(e)'} le {formatBirth(patient.dateNaissance)}
                  {isBirthday(patient?.dateNaissance) && <IconCake size={16} color="var(--warning)" />}
                </div>
              )}
            </div>
            <button type="button" className="ui-icon-btn" aria-label="Options du dossier" onClick={() => setMenuOpen(true)}><IconMoreH size={22} /></button>
          </header>

          <div className="ui-tabs" role="tablist">
            {tabs.map(t => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>)}
          </div>

          {tab === 'suivi' && (
            <>
              {SHOW_PRESCRIPTION_TRACKING && <PrescriptionTracking bilans={bilans} />}
              {episodes.map(({ zone, episode, count }) => (
                <EpisodeCard key={`${zone}-${episode.idx}`} patientKey={patientKey} zone={zone} episode={episode} episodeCount={count} />
              ))}
              {episodes.length === 0 && patient && (
                <div className="ui-card ui-empty" style={{ marginTop: 14 }}>
                  <span className="ui-avatar large tone-primary"><IconClipboard size={26} /></span>
                  <strong>Pas encore de bilan</strong>
                  Le bilan initial ouvre la prise en charge de ce patient.
                  <button type="button" className="ui-btn primary" onClick={() => newBilan(patient, null)}><IconPlus size={18} />Commencer un bilan</button>
                </div>
              )}
            </>
          )}

          {tab === 'objectifs' && (
            <div style={{ marginTop: 14 }}>
              <SmartObjectifs objectifs={dbObjectifs} patientKey={patientKey} onUpdate={setDbObjectifs} />
            </div>
          )}

          {tab === 'documents' && (
            <div style={{ marginTop: 14 }}>
              <DossierDocuments
                bilans={bilans}
                standaloneDocs={standaloneDocs}
                onRename={(target, newName) => {
                  if (target.kind === 'bilan') {
                    setDb(prev => prev.map(r => {
                      if (r.id !== target.bilanId || !r.documents) return r
                      const docs = r.documents.map((d, i) => i === target.docIndex ? { ...d, name: newName } : d)
                      return { ...r, documents: docs }
                    }))
                  } else {
                    setDbPatientDocs(prev => prev.map(d => d.id === target.docId ? { ...d, name: newName } : d))
                  }
                }}
                onDelete={(target) => {
                  if (target.kind === 'standalone') {
                    const doc = dbPatientDocs.find(d => d.id === target.docId)
                    if (doc?.storagePath) void deleteDocBlob(doc.storagePath)
                    setDbPatientDocs(prev => prev.filter(d => d.id !== target.docId))
                  } else {
                    const bilan = db.find(r => r.id === target.bilanId)
                    const removed = bilan?.documents?.[target.docIndex]
                    if (removed?.storagePath) void deleteDocBlob(removed.storagePath)
                    setDb(prev => prev.map(r => {
                      if (r.id !== target.bilanId || !r.documents) return r
                      const docs = r.documents.filter((_, i) => i !== target.docIndex)
                      return { ...r, documents: docs }
                    }))
                  }
                }}
                onHydrateBinary={(target, base64) => {
                  if (target.kind === 'standalone') {
                    setDbPatientDocs(prev => prev.map(d =>
                      d.id === target.docId ? { ...d, data: base64 } : d
                    ))
                  } else {
                    setDb(prev => prev.map(r => {
                      if (r.id !== target.bilanId || !r.documents) return r
                      const docs = r.documents.map((d, i) =>
                        i === target.docIndex ? { ...d, data: base64 } : d
                      )
                      return { ...r, documents: docs }
                    }))
                  }
                }}
                onAddRaw={async (dataUrl, name, mimeType) => {
                  if (mimeType.startsWith('image/')) {
                    setPatientDocMaskingQueue(prev => [...prev, { dataUrl, name, mimeType }])
                  } else if (mimeType === 'application/pdf') {
                    try {
                      const { pdfToImages } = await import('../../utils/pdfToImages')
                      const pages = await pdfToImages(dataUrl)
                      const baseName = name.replace(/\.pdf$/i, '')
                      for (let i = 0; i < pages.length; i++) {
                        setPatientDocMaskingQueue(prev => [...prev, {
                          dataUrl: pages[i],
                          name: pages.length === 1 ? `${baseName}.png` : `${baseName} (p${i + 1}).png`,
                          mimeType: 'image/png',
                        }])
                      }
                    } catch {
                      const base64 = dataUrl.split(',')[1] ?? dataUrl
                      const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
                      setDbPatientDocs(prev => [...prev, { id, patientKey: patientKey, name, mimeType, data: base64, addedAt: new Date().toISOString() }])
                    }
                  } else {
                    const base64 = dataUrl.split(',')[1] ?? dataUrl
                    const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
                    setDbPatientDocs(prev => [...prev, { id, patientKey: patientKey, name, mimeType, data: base64, addedAt: new Date().toISOString() }])
                  }
                }}
                onRemask={(docId) => {
                  const doc = dbPatientDocs.find(d => d.id === docId)
                  if (!doc || !doc.originalData) return
                  const dataUrl = `data:${doc.mimeType};base64,${doc.originalData}`
                  setPatientDocMaskingQueue(prev => [...prev, { dataUrl, name: doc.name, mimeType: doc.mimeType }])
                  setDbPatientDocs(prev => prev.filter(d => d.id !== docId))
                }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="ui-action-bar patients-detail-inner">
        {openZones.length > 0 ? (
          <>
            <button type="button" className="ui-btn primary grow" onClick={() => startSession(patientKey)}><IconActivity size={20} />Nouvelle séance</button>
            <button type="button" className="ui-btn" onClick={() => setConsultationChooserOpen(true)}><IconPlus size={20} />Bilan ou courrier</button>
          </>
        ) : (
          <button type="button" className="ui-btn primary grow" onClick={() => setConsultationChooserOpen(true)}><IconPlus size={20} />Bilan ou courrier</button>
        )}
      </div>

      <ActionSheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={patientKey}
        actions={[
          { label: 'Modifier l’identité', description: 'Nom, date de naissance, sexe', icon: <IconEdit size={18} />, onClick: () => setEditingPatientKey(patientKey) },
          { label: 'Archiver le patient', description: 'Il quitte la liste, son dossier est conservé', icon: <IconArchive size={18} />, onClick: () => setArchivingPatientKey(patientKey) },
          { label: 'Supprimer définitivement', description: 'Efface tout le dossier, sans retour possible', icon: <IconTrash size={18} />, tone: 'danger', onClick: () => setDeletingPatientKey(patientKey) },
        ]}
      />

      <ConsultationChooser
        open={consultationChooserOpen}
        onClose={() => setConsultationChooserOpen(false)}
        reviewableZones={reviewable.length}
        hasAnyBilan={bilans.length > 0}
        onPickIntermediaire={() => {
          if (reviewable.length > 1) { setLetterZonePicker({ action: 'intermediaire' }); return }
          const zone = zoneRecord(reviewable[0])
          identify()
          setBilanIntermediaireZone(zone)
          setCurrentBilanIntermediaireId(null)
          setCurrentBilanIntermediaireData(getIntermediairePreFill(patientKey, zone))
          setStep('bilan_intermediaire')
        }}
        onPickNouveauBilan={() => { if (patient) newBilan(patient, null) }}
        onPickBilanSortie={() => {
          identify()
          if (reviewable.length > 1) { setLetterZonePicker({ action: 'bilan_sortie' }); return }
          setSelectedBodyZone(reviewable[0] ? zoneRecord(reviewable[0]) : bilans[bilans.length - 1]?.zone ?? null)
          setStep('bilan_sortie')
        }}
        onPickCourrier={() => {
          identify()
          // Un courrier peut aussi porter sur une prise en charge terminée.
          const treated = getPatientBilanTypes(patientKey)
          if (treated.length > 1) { setLetterZonePicker({ action: 'letter' }); return }
          setSelectedBodyZone(treated[0] ? zoneRecord(treated[0]) : null)
          setStep('letter')
        }}
      />
    </>
  )
}
