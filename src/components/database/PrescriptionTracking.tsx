import type { BilanRecord, BilanType, PrescriptionEntry } from '../../types'
import { getBilanType } from '../../utils/bilanRouter'
import { ZONE_NAMES as ZONE_LABELS_SHORT } from '../../utils/patientOverview'
import { RxDocViewer } from './RxDocViewer'
import { useDatabaseContext } from './DatabaseContext'

/** Suivi des prescriptions : prêt, mais masqué pour la première version
 *  (cf. SHOW_PRESCRIPTION_TRACKING dans PatientDetailView). */
export function PrescriptionTracking({ bilans }: { bilans: BilanRecord[] }) {
  const { dbPrescriptions, selectedPatient, getPatientNotes, getPatientIntermediaires, isPrescriptionCurrent, getClosureTimes, setDbPrescriptions, setOrphanPopupOpen, orphanPopupOpen, setRxEditForm, setRxEditDoc, setRxEditPopup, setRxGroupPicker, setRxDocViewer, setRxMaskingItem, rxDocViewer, rxEditDoc, rxEditForm, rxEditPopup, rxGroupPicker, showToast } = useDatabaseContext()
  const rx = dbPrescriptions.find(p => p.patientKey === selectedPatient)
  const noteCount = getPatientNotes(selectedPatient ?? '').length
  const bilanCount = bilans.length
  const intermCount = getPatientIntermediaires(selectedPatient ?? '').length
  const anterieures = rx?.seancesAnterieures ?? 0
  const totalSeances = noteCount + bilanCount + intermCount + anterieures
  const rxListRaw: PrescriptionEntry[] = rx?.prescriptions ?? (rx?.nbSeancesPrescrites ? [{ id: 1, nbSeances: rx!.nbSeancesPrescrites!, datePrescription: rx!.datePrescription ?? '', prescripteur: rx!.prescripteur ?? '' }] : [])
  // Ne garder que les prescriptions de l'épisode courant (après la dernière clôture)
  const rxList = rxListRaw.filter(pr => isPrescriptionCurrent(selectedPatient ?? '', pr))
  const totalPrescribed = rxList.reduce((s, r) => s + r.nbSeances, 0)
  const overLimit = totalPrescribed > 0 && totalSeances > totalPrescribed

  // Pool of completed sessions per bilanType (for zone-scoped prescriptions)
  const poolFor = (bt: BilanType) => {
    // Ne compter que les records de l'épisode courant (après la dernière clôture)
    const closureTimes = getClosureTimes(selectedPatient ?? '', bt)
    const cutoff = closureTimes.length > 0 ? closureTimes[closureTimes.length - 1] : 0
    const zNotes = getPatientNotes(selectedPatient ?? '').filter(n => (n.bilanType ?? getBilanType(n.zone ?? '')) === bt && n.id > cutoff).length
    const zBilans = bilans.filter(b => (b.bilanType ?? getBilanType(b.zone ?? '')) === bt && b.id > cutoff).length
    const zInterms = getPatientIntermediaires(selectedPatient ?? '').filter(i => (i.bilanType ?? getBilanType(i.zone ?? '')) === bt && i.id > cutoff).length
    return zNotes + zBilans + zInterms
  }
  const consumedByBt = new Map<string, number>()
  const rxProgress = rxList.map(r => {
    const key = r.bilanType ?? '__global__'
    const pool = r.bilanType ? poolFor(r.bilanType) : totalSeances
    const consumed = consumedByBt.get(key) ?? 0
    const start = consumed
    const done = Math.min(r.nbSeances, Math.max(0, pool - consumed))
    consumedByBt.set(key, consumed + r.nbSeances)
    return { ...r, done, start }
  })

  // Sessions hors prescription (only relevant si aucune prescription globale)
  const hasGlobalRx = rxList.some(r => !r.bilanType)
  const coveredBts = new Set<string>(rxList.map(r => r.bilanType).filter((x): x is BilanType => !!x))
  const orphanSessions = hasGlobalRx
    ? []
    : (() => {
        const out: { kind: 'bilan' | 'note' | 'interm'; bilanType: BilanType; date: string }[] = []
        bilans.forEach(b => {
          const bt = b.bilanType ?? getBilanType(b.zone ?? '')
          if (!coveredBts.has(bt)) out.push({ kind: 'bilan', bilanType: bt, date: b.dateBilan ?? '' })
        })
        getPatientNotes(selectedPatient ?? '').forEach(n => {
          const bt = n.bilanType ?? getBilanType(n.zone ?? '')
          if (!coveredBts.has(bt)) out.push({ kind: 'note', bilanType: bt, date: n.dateSeance ?? '' })
        })
        getPatientIntermediaires(selectedPatient ?? '').forEach(i => {
          const bt = i.bilanType ?? getBilanType(i.zone ?? '')
          if (!coveredBts.has(bt)) out.push({ kind: 'interm', bilanType: bt, date: i.dateBilan ?? '' })
        })
        return out
      })()

  const saveRx = (activePrescriptions: PrescriptionEntry[], seancesAnt?: number) => {
    // Préserver les prescriptions des épisodes antérieurs (avant la dernière clôture) —
    // elles ne sont pas visibles dans rxList mais doivent rester en base pour l'historique.
    const archived = rxListRaw.filter(pr => !isPrescriptionCurrent(selectedPatient ?? '', pr))
    const prescriptions = [...archived, ...activePrescriptions]
    setDbPrescriptions(prev => {
      const idx = prev.findIndex(p => p.patientKey === selectedPatient)
      const base = idx >= 0 ? prev[idx] : { patientKey: selectedPatient ?? '', prescriptions: [] }
      const updated = { ...base, prescriptions, ...(seancesAnt !== undefined ? { seancesAnterieures: seancesAnt } : {}) }
      return idx >= 0 ? prev.map((p, i) => i === idx ? updated : p) : [...prev, updated]
    })
  }

  return (
    <div style={{ marginBottom: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
          {`${totalSeances} séance${totalSeances > 1 ? 's' : ''}`}
          {orphanSessions.length > 0 && (
            <span
              onClick={() => setOrphanPopupOpen(true)}
              title="Voir les séances hors prescription"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.75rem', fontWeight: 700, color: 'var(--warning)', background: 'var(--warning-bg)', border: '1px solid var(--warning-border)', borderRadius: 999, padding: '2px 7px', cursor: 'pointer' }}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              {orphanSessions.length} hors prescription
            </span>
          )}
          {overLimit && (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          )}
        </span>
        <button type="button" onClick={() => {
          setRxEditForm({ nbSeances: '', prescripteur: rxList[rxList.length - 1]?.prescripteur ?? '', datePrescription: new Date().toLocaleDateString('fr-FR'), seancesAnterieures: String(anterieures), bilanType: '', customLabel: '' })
          setRxEditDoc(null)
          setRxEditPopup({ mode: 'add' })
        }} style={{ fontSize: '0.75rem', color: 'var(--primary)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
          + Prescription
        </button>
      </div>

      {rxList.length > 0 && (() => {
        // Group by bilanType: 2 ordonnances for the same zone merge into one combined bar
        const groupOrder: string[] = []
        const groupsMap = new Map<string, typeof rxProgress>()
        rxProgress.forEach(r => {
          const key = r.bilanType ?? '__global__'
          if (!groupsMap.has(key)) { groupsMap.set(key, []); groupOrder.push(key) }
          groupsMap.get(key)!.push(r)
        })
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {groupOrder.map(key => {
              const entries = groupsMap.get(key)!
              const combinedDone = entries.reduce((s, e) => s + e.done, 0)
              const combinedTotal = entries.reduce((s, e) => s + e.nbSeances, 0)
              const pct = combinedTotal > 0 ? Math.min(100, Math.round((combinedDone / combinedTotal) * 100)) : 0
              const latest = entries[entries.length - 1]
              const defaultZoneLabel = key === '__global__' ? 'Prescription' : (ZONE_LABELS_SHORT[key] ?? key)
              const label = key === 'generique' && latest.customLabel ? latest.customLabel : defaultZoneLabel
              const hasMultiple = entries.length > 1
              const anyDoc = entries.find(e => e.document)
              return (
                <div key={key} style={{ cursor: 'pointer' }}
                  onClick={() => {
                    if (entries.length === 1) {
                      const r = entries[0]
                      setRxEditForm({ nbSeances: String(r.nbSeances), prescripteur: r.prescripteur, datePrescription: r.datePrescription, seancesAnterieures: String(anterieures), bilanType: r.bilanType ?? '', customLabel: r.customLabel ?? '' })
                      setRxEditDoc(r.document ?? null)
                      setRxEditPopup({ mode: 'edit', entry: r })
                    } else {
                      setRxGroupPicker(entries)
                    }
                  }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {label} — {combinedDone}/{combinedTotal}
                      {latest.prescripteur ? ` · Dr ${latest.prescripteur}` : ''}
                      {hasMultiple && <span style={{ marginLeft: 4, fontWeight: 700, color: 'var(--primary)' }}>· {entries.length} ord.</span>}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {latest.datePrescription}
                      {anyDoc && (
                        <button type="button" onClick={e => { e.stopPropagation(); setRxDocViewer(anyDoc.document!) }}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 1, display: 'flex', alignItems: 'center' }}
                          title="Voir l'ordonnance">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                        </button>
                      )}
                    </span>
                  </div>
                  <div style={{ height: 4, background: 'var(--secondary)', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: pct >= 100 ? 'var(--success)' : pct >= 67 ? 'var(--warning)' : 'var(--primary)', borderRadius: 2, transition: 'width 0.3s' }} />
                  </div>
                </div>
              )
            })}
          </div>
        )
      })()}

      {/* Popup prescription */}
      {rxEditPopup && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 5000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setRxEditPopup(null)}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--surface)', borderRadius: 'var(--radius-xl)', padding: '1.25rem', width: '100%', maxWidth: 340, boxShadow: 'var(--shadow-2xl)' }}>
            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--primary-dark)', marginBottom: 12 }}>
              {rxEditPopup!.mode === 'add' ? 'Nouvelle prescription' : 'Modifier la prescription'}
            </div>

            <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: 3 }}>Nombre de séances</label>
            <input type="number" min="1" value={rxEditForm.nbSeances} onChange={e => setRxEditForm(f => ({ ...f, nbSeances: e.target.value }))}
              placeholder="9" style={{ width: '100%', padding: '0.5rem 0.75rem', fontSize: '0.925rem', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)', marginBottom: 10, boxSizing: 'border-box', background: 'var(--secondary)' }} />

            <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: 3 }}>Traitement concerné</label>
            <select value={rxEditForm.bilanType} onChange={e => setRxEditForm(f => ({ ...f, bilanType: e.target.value as BilanType | '' }))}
              style={{ width: '100%', padding: '0.5rem 0.75rem', fontSize: '0.925rem', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)', marginBottom: 10, boxSizing: 'border-box', background: 'var(--secondary)' }}>
              <option value="">Toutes zones (global)</option>
              {(Object.keys(ZONE_LABELS_SHORT) as BilanType[]).map(bt => (
                <option key={bt} value={bt}>{ZONE_LABELS_SHORT[bt]}</option>
              ))}
            </select>

            {rxEditForm.bilanType === 'generique' && (
              <>
                <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: 3 }}>Nom du traitement</label>
                <input value={rxEditForm.customLabel} onChange={e => setRxEditForm(f => ({ ...f, customLabel: e.target.value }))}
                  placeholder="Ex : ATM, poignet, coude…" style={{ width: '100%', padding: '0.5rem 0.75rem', fontSize: '0.925rem', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)', marginBottom: 10, boxSizing: 'border-box', background: 'var(--secondary)' }} />
              </>
            )}

            <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: 3 }}>Prescripteur</label>
            <input value={rxEditForm.prescripteur} onChange={e => setRxEditForm(f => ({ ...f, prescripteur: e.target.value }))}
              placeholder="Dr Dupont" style={{ width: '100%', padding: '0.5rem 0.75rem', fontSize: '0.925rem', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)', marginBottom: 10, boxSizing: 'border-box', background: 'var(--secondary)' }} />

            <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: 3 }}>Date de prescription</label>
            <input value={rxEditForm.datePrescription} onChange={e => setRxEditForm(f => ({ ...f, datePrescription: e.target.value }))}
              placeholder="12/04/2026" style={{ width: '100%', padding: '0.5rem 0.75rem', fontSize: '0.925rem', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)', marginBottom: 10, boxSizing: 'border-box', background: 'var(--secondary)' }} />

            <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: 3 }}>Séances déjà effectuées</label>
            <input type="number" min="0" value={rxEditForm.seancesAnterieures} onChange={e => setRxEditForm(f => ({ ...f, seancesAnterieures: e.target.value }))}
              placeholder="0" style={{ width: '100%', padding: '0.5rem 0.75rem', fontSize: '0.925rem', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)', marginBottom: 10, boxSizing: 'border-box', background: 'var(--secondary)' }} />

            <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>Ordonnance</label>
            {rxEditDoc ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, padding: '8px 10px', background: 'var(--success-soft)', border: '1.5px solid var(--success-border)', borderRadius: 'var(--radius-md)' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                <span style={{ flex: 1, fontSize: '0.82rem', color: 'var(--success)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rxEditDoc!.name}</span>
                <button type="button" onClick={() => setRxDocViewer(rxEditDoc)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                </button>
                <button type="button" onClick={() => setRxEditDoc(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
                {[
                  { label: 'Photo', icon: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>, accept: 'image/*', capture: 'environment' as const },
                  { label: 'Galerie', icon: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>, accept: 'image/*', capture: undefined },
                  { label: 'Fichier', icon: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>, accept: 'image/*,application/pdf', capture: undefined },
                ].map(opt => (
                  <label key={opt.label} style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '8px 4px', fontSize: '0.78rem', fontWeight: 600, color: 'var(--primary)', background: 'var(--secondary)', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)', cursor: 'pointer' }}>
                    {opt.icon}
                    {opt.label}
                    <input type="file" accept={opt.accept} capture={opt.capture} hidden onChange={e => {
                      const file = e.target.files?.[0]
                      if (!file) return
                      const reader = new FileReader()
                      reader.onload = () => {
                        const dataUrl = reader.result as string
                        if (file.type.startsWith('image/')) {
                          setRxMaskingItem({ dataUrl, name: file.name, mimeType: file.type })
                        } else {
                          const base64 = dataUrl.split(',')[1]
                          setRxEditDoc({ data: base64, mimeType: file.type, name: file.name })
                        }
                      }
                      reader.readAsDataURL(file)
                      e.target.value = ''
                    }} />
                  </label>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => {
                const nb = parseInt(rxEditForm.nbSeances, 10)
                if (isNaN(nb) || nb <= 0) { showToast('Nombre de séances invalide', 'error'); return }
                const ant = parseInt(rxEditForm.seancesAnterieures, 10) || 0
                const bt = rxEditForm.bilanType || undefined
                const cl = bt === 'generique' ? (rxEditForm.customLabel.trim() || undefined) : undefined
                if (rxEditPopup!.mode === 'add') {
                  const newEntry: PrescriptionEntry = { id: Date.now(), createdAt: new Date().toISOString(), nbSeances: nb, prescripteur: rxEditForm.prescripteur.trim(), datePrescription: rxEditForm.datePrescription, ...(rxEditDoc ? { document: rxEditDoc } : {}), ...(bt ? { bilanType: bt } : {}), ...(cl ? { customLabel: cl } : {}) }
                  // Propager le customLabel à TOUTES les prescriptions générique du patient (un seul label par patient pour cette zone)
                  const nextList = cl
                    ? [...rxList.map(pr => pr.bilanType === 'generique' ? { ...pr, customLabel: cl } : pr), newEntry]
                    : [...rxList, newEntry]
                  saveRx(nextList, ant)
                } else if (rxEditPopup!.entry) {
                  saveRx(rxList.map(pr => {
                    if (pr.id === rxEditPopup!.entry!.id) {
                      return { ...pr, nbSeances: nb, prescripteur: rxEditForm.prescripteur.trim(), datePrescription: rxEditForm.datePrescription, document: rxEditDoc ?? undefined, bilanType: bt, customLabel: cl }
                    }
                    // Synchroniser le customLabel sur les autres prescriptions générique
                    if (bt === 'generique' && pr.bilanType === 'generique') {
                      return { ...pr, customLabel: cl }
                    }
                    return pr
                  }), ant)
                }
                setRxEditPopup(null)
              }} style={{ flex: 1, padding: '0.6rem', borderRadius: 'var(--radius-md)', background: 'var(--primary)', border: 'none', color: 'white', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer' }}>
                {rxEditPopup!.mode === 'add' ? 'Ajouter' : 'Enregistrer'}
              </button>
              {rxEditPopup!.mode === 'edit' && (
                <button onClick={() => {
                  const ant = parseInt(rxEditForm.seancesAnterieures, 10) || 0
                  saveRx(rxList.filter(pr => pr.id !== rxEditPopup!.entry!.id), ant)
                  setRxEditPopup(null)
                }} style={{ padding: '0.6rem 0.8rem', borderRadius: 'var(--radius-md)', background: 'var(--danger-soft)', border: '1.5px solid var(--danger-border)', color: 'var(--danger)', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer' }}>
                  Supprimer
                </button>
              )}
              <button onClick={() => setRxEditPopup(null)}
                style={{ padding: '0.6rem 0.8rem', borderRadius: 'var(--radius-md)', background: 'var(--secondary)', border: '1.5px solid var(--border-color)', color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer' }}>
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Popup séances hors prescription */}
      {orphanPopupOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 5000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setOrphanPopupOpen(false)}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--surface)', borderRadius: 'var(--radius-xl)', padding: '1.25rem', width: '100%', maxWidth: 360, boxShadow: 'var(--shadow-2xl)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--warning)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--primary-dark)' }}>Séances hors prescription</div>
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 12 }}>
              Ces séances ne sont rattachées à aucune prescription. Ajoute une prescription pour la zone concernée.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: '40vh', overflowY: 'auto', marginBottom: 12 }}>
              {orphanSessions.map((o, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0.55rem 0.7rem', background: 'var(--interm-soft)', border: '1px solid var(--interm-border)', borderRadius: 'var(--radius-md)' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--interm)', textTransform: 'uppercase', letterSpacing: '0.04em', minWidth: 56 }}>
                    {o.kind === 'bilan' ? 'Bilan' : o.kind === 'interm' ? 'Interm.' : 'Séance'}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)' }}>{o.bilanType === 'generique' && rxList.find(pr => pr.bilanType === 'generique')?.customLabel ? rxList.find(pr => pr.bilanType === 'generique')!.customLabel : (ZONE_LABELS_SHORT[o.bilanType] ?? o.bilanType)}</div>
                    {o.date && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{o.date.includes('-') ? o.date.split('-').reverse().join('/') : o.date}</div>}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => {
                const firstBt = orphanSessions[0]?.bilanType
                setOrphanPopupOpen(false)
                setRxEditForm({ nbSeances: '', prescripteur: rxList[rxList.length - 1]?.prescripteur ?? '', datePrescription: new Date().toLocaleDateString('fr-FR'), seancesAnterieures: String(anterieures), bilanType: firstBt ?? '', customLabel: '' })
                setRxEditDoc(null)
                setRxEditPopup({ mode: 'add' })
              }} style={{ flex: 1, padding: '0.6rem', borderRadius: 'var(--radius-md)', background: 'var(--primary)', border: 'none', color: 'white', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer' }}>
                Ajouter une prescription
              </button>
              <button onClick={() => setOrphanPopupOpen(false)}
                style={{ padding: '0.6rem 0.8rem', borderRadius: 'var(--radius-md)', background: 'var(--secondary)', border: '1.5px solid var(--border-color)', color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer' }}>
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Popup choix d'ordonnance dans un groupe */}
      {rxGroupPicker && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 5000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={() => setRxGroupPicker(null)}>
          <div onClick={e => e.stopPropagation()} style={{ background: 'var(--surface)', borderRadius: 'var(--radius-xl)', padding: '1.25rem', width: '100%', maxWidth: 340, boxShadow: 'var(--shadow-2xl)' }}>
            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--primary-dark)', marginBottom: 4 }}>
              {rxGroupPicker![0].bilanType === 'generique' && rxGroupPicker![0].customLabel ? rxGroupPicker![0].customLabel : (rxGroupPicker![0].bilanType ? (ZONE_LABELS_SHORT[rxGroupPicker![0].bilanType!] ?? rxGroupPicker![0].bilanType) : 'Prescription')}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 12 }}>
              {rxGroupPicker!.length} ordonnance{rxGroupPicker!.length > 1 ? 's' : ''} — sélectionne celle à modifier
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
              {rxGroupPicker!.map((r, i) => (
                <button key={r.id} type="button" onClick={() => {
                  setRxEditForm({ nbSeances: String(r.nbSeances), prescripteur: r.prescripteur, datePrescription: r.datePrescription, seancesAnterieures: String(anterieures), bilanType: r.bilanType ?? '', customLabel: r.customLabel ?? '' })
                  setRxEditDoc(r.document ?? null)
                  setRxGroupPicker(null)
                  setRxEditPopup({ mode: 'edit', entry: r })
                }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0.7rem 0.85rem', background: 'var(--secondary)', border: '1.5px solid var(--border-color)', borderRadius: 'var(--radius-md)', cursor: 'pointer', textAlign: 'left' }}>
                  <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.82rem', flexShrink: 0 }}>{i + 1}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-main)' }}>
                      {r.done}/{r.nbSeances} séances
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {r.datePrescription}{r.prescripteur ? ` · Dr ${r.prescripteur}` : ''}
                    </div>
                  </div>
                  {r.document && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                  )}
                </button>
              ))}
            </div>
            <button onClick={() => setRxGroupPicker(null)}
              style={{ width: '100%', padding: '0.6rem', borderRadius: 'var(--radius-md)', background: 'var(--secondary)', border: '1.5px solid var(--border-color)', color: 'var(--text-muted)', fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer' }}>
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* Viewer ordonnance */}
      {rxDocViewer && <RxDocViewer doc={rxDocViewer!} onClose={() => setRxDocViewer(null)} />}
    </div>
  )
}
