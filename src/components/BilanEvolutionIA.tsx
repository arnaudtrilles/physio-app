import { ScreenHeader } from '../design/ui'
import { useState, useRef, useEffect } from 'react'
import type { EvolutionIA, AICallAuditEntry } from '../types'
import { buildEvolutionPrompt, parseEvolutionIA, roleTitle } from '../utils/clinicalPrompt'
import type { EvolutionContext } from '../utils/clinicalPrompt'
import { ClaudeAuthError } from '../utils/claudeClient'
import { callClaudeSecure } from '../utils/claudeSecure'

interface BilanEvolutionIAProps {
  apiKey: string
  context: EvolutionContext
  patientKey: string
  profession?: string
  onAudit?: (entry: AICallAuditEntry) => void
  onBack: () => void
  onGoToProfile: () => void
  /** Export PDF du rapport d'évolution courant. Parent reçoit l'objet EvolutionIA prêt à rendre. */
  onExportPDF?: (evolution: EvolutionIA) => void
}

function SkeletonBlock({ h, w = '100%' }: { h: number; w?: string }) {
  return <div className="skeleton" style={{ height: h, width: w, borderRadius: 6, marginBottom: 8 }} />
}

const TENDANCE_CONFIG = {
  amelioration: { label: 'Amélioration', color: 'var(--success)', bg: 'var(--success-soft)', border: 'var(--success-border)', icon: '▲' },
  stationnaire:  { label: 'Stationnaire', color: 'var(--warning)', bg: 'var(--warning-soft)', border: 'var(--warning-border)', icon: '=' },
  regression:    { label: 'Régression',   color: 'var(--danger)', bg: 'var(--danger-soft)', border: 'var(--danger-border)', icon: '▼' },
  mixte:         { label: 'Évolution mixte', color: 'var(--seance)', bg: 'var(--seance-soft)', border: 'var(--seance-border)', icon: '~' },
}

export function BilanEvolutionIA({ apiKey, context, patientKey, profession, onAudit, onBack, onGoToProfile, onExportPDF }: BilanEvolutionIAProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [evolution, setEvolution] = useState<EvolutionIA | null>(null)
  const [retryCount, setRetryCount] = useState(0)
  const [therapistNote, setTherapistNote] = useState('')

  // Cleanup : annule le retry timeout et bloque les setState après unmount
  const isMountedRef = useRef(true)
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current)
        retryTimerRef.current = null
      }
    }
  }, [])

  const totalEvents = context.bilans.length + (context.intermediaires?.length ?? 0) + (context.seances?.length ?? 0)
  const zoneLabel = context.bilans[0]?.zone ?? context.intermediaires?.[0]?.zone ?? context.seances?.[0]?.zone ?? ''
  const parts: string[] = []
  if (context.bilans.length) parts.push(`${context.bilans.length} bilan(s)`)
  if (context.intermediaires?.length) parts.push(`${context.intermediaires.length} interm.`)
  if (context.seances?.length) parts.push(`${context.seances.length} séance(s)`)
  const patientLabel = `${zoneLabel}${zoneLabel ? ' · ' : ''}${parts.join(' · ') || `${totalEvents} étape(s)`}`

  const runAnalysis = async (attempt = 0) => {
    if (!isMountedRef.current) return
    setLoading(true)
    setError(null)
    let willRetry = false
    try {
      const isPhysio = /physio/i.test(profession ?? '')
      const role = roleTitle(profession)
      const titreInterdit = isPhysio ? 'kinésithérapeute' : 'physiothérapeute'
      const metierInterdit = isPhysio ? 'kinésithérapie' : 'physiothérapie'
      const adjInterdit = isPhysio ? 'kinésithérapique' : 'physiothérapique'
      const raw = await callClaudeSecure({
        apiKey,
        systemPrompt: `Tu es un ${role} expert en rédaction de rapports cliniques, chargé de produire un rapport d'évolution adressé à un médecin prescripteur.

Ton rapport est factuellement ancré sur les données transmises : aucune invention, aucune extrapolation, aucun mécanisme lésionnel non explicité. Quand une donnée manque, tu LAISSES LE CHAMP VIDE (chaîne vide "" ou tableau vide []) sans jamais imprimer de phrase indiquant l'absence de la donnée. INTERDICTION ABSOLUE d'écrire "Non documenté dans le suivi", "Non documenté", "Non renseigné", "Aucune donnée", "Absence de données" ou toute formulation équivalente — ces mentions disqualifient le rapport.

Tu n'écris JAMAIS de phrase qui souligne une lacune méthodologique du clinicien : aucune mention d'absence de tests objectifs, d'absence de scores fonctionnels, d'absence de mesures d'amplitude, d'absence d'information sur l'observance, ou de manque de documentation. Si l'information n'est pas dans les données, le champ correspondant reste vide — le médecin destinataire le constatera lui-même.

Tu rédiges en français médical professionnel, en prose articulée (phrases complètes, sujet + verbe + complément), jamais en style télégraphique dans les blocs narratifs. L'accord grammatical suit strictement la valeur SEXE_PATIENT transmise en tête de prompt : jamais de formulation inclusive ou neutre (pas de "(e)", "·e", "/" inclusive, "le/la patient·e", "cette personne"). Tu n'infères jamais le sexe depuis le prénom.

Tu respectes la terminologie clinique verbatim (noms de tests, articulations, acronymes du référentiel Knode). Aucune hypothèse diagnostique n'est chiffrée en pourcentage. Ton ton est concis, factuel, sans pathos, sans qualificatifs subjectifs : le rapport doit pouvoir être lu en 2 minutes par un médecin et donner une image fidèle de la prise en charge.

VOCABULAIRE PROFESSION — Tu rédiges en tant que ${role}. Tu emploies EXCLUSIVEMENT « ${role} » et ses dérivés. INTERDICTION ABSOLUE des termes « ${titreInterdit} », « ${metierInterdit} », « ${adjInterdit} », ainsi que des abréviations « kiné » et « physio ». Aucune exception, même dans une citation, un exemple ou un titre de section.

Tu réponds UNIQUEMENT par un objet JSON valide conforme au schéma fourni en section 5 du prompt utilisateur. Aucun markdown, aucun texte en dehors du JSON.`,
        userPrompt: buildEvolutionPrompt({ ...context, therapistNote: therapistNote.trim() || undefined }),
        maxOutputTokens: 8192,
        patient: { nom: context.patient.nom, prenom: context.patient.prenom, patientKey },
        category: 'bilan_evolution',
        onAudit,
      })
      const parsed = parseEvolutionIA(raw)
      if (!parsed) throw new Error('Réponse invalide — format JSON inattendu')
      if (!isMountedRef.current) return
      setEvolution(parsed)
    } catch (err: unknown) {
      if (!isMountedRef.current) return
      if (attempt < 2) {
        willRetry = true
        setRetryCount(attempt + 1)
        retryTimerRef.current = setTimeout(() => {
          retryTimerRef.current = null
          if (isMountedRef.current) runAnalysis(attempt + 1)
        }, 1200)
        return
      }
      if (err instanceof ClaudeAuthError) {
        setError('auth')
      } else {
        const msg = err instanceof Error ? err.message : 'Erreur inconnue'
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
          setError('quota')
        } else {
          setError(msg)
        }
      }
    } finally {
      // Ne désactive le loader que si on ne va pas retry
      if (!willRetry && isMountedRef.current) setLoading(false)
    }
  }

  const isLoading = loading && !evolution
  const tendanceCfg = evolution ? (TENDANCE_CONFIG[evolution.tendance] ?? TENDANCE_CONFIG.mixte) : null

  return (
    <div className="general-info-screen slide-in-left">
      <ScreenHeader title="Rapport d’évolution" subtitle={patientLabel} onBack={onBack} />

      <div className="scroll-area" style={{ paddingBottom: '5.5rem' }}>

        {/* Hero */}
        <div className="ai-hero">
          <div className="ai-hero-text">
            <p>Analyse chronologique de la progression : bilans initiaux, bilans intermédiaires et notes de séance. À titre indicatif uniquement.</p>
          </div>
        </div>

        {/* No API key */}
        {!apiKey && (
          <div style={{ background: 'var(--warning-soft)', border: '1px solid var(--warning-border)', borderRadius: 14, padding: 20, marginBottom: 12 }}>
            <div style={{ fontWeight: 700, color: 'var(--warning)', marginBottom: 6 }}>Service IA indisponible</div>
            <p style={{ fontSize: '0.975rem', color: 'var(--warning)', margin: '0 0 14px' }}>Le rapport d'évolution n'est pas disponible actuellement. Vérifiez votre connexion.</p>
            <button onClick={onGoToProfile}
              style={{ width: '100%', padding: '0.75rem', borderRadius: 10, background: 'var(--primary)', color: 'white', fontWeight: 700, fontSize: '1rem', border: 'none', cursor: 'pointer' }}>
              Configurer dans le Profil
            </button>
          </div>
        )}

        {/* Error states */}
        {error === 'quota' && (
          <div style={{ background: 'var(--danger-soft)', border: '1px solid var(--danger-border)', borderRadius: 12, padding: 16, marginBottom: 12 }}>
            <div style={{ fontWeight: 700, color: 'var(--danger)', marginBottom: 4 }}>Quota dépassé</div>
            <p style={{ fontSize: '0.975rem', color: 'var(--danger)', margin: 0 }}>Réessayez dans quelques minutes.</p>
          </div>
        )}
        {error === 'auth' && (
          <div style={{ background: 'var(--danger-soft)', border: '1px solid var(--danger-border)', borderRadius: 14, padding: 20, marginBottom: 12 }}>
            <div style={{ fontWeight: 700, color: 'var(--danger)', marginBottom: 8 }}>Authentification IA échouée</div>
            <p style={{ fontSize: '0.975rem', color: 'var(--danger)', margin: '0 0 14px' }}>Le service IA a refusé la requête. Réessayez dans quelques minutes.</p>
            <button onClick={onGoToProfile}
              style={{ width: '100%', padding: '0.75rem', borderRadius: 10, background: 'var(--primary)', color: 'white', fontWeight: 700, fontSize: '1rem', border: 'none', cursor: 'pointer' }}>
              Ouvrir le profil
            </button>
          </div>
        )}
        {error && error !== 'quota' && error !== 'auth' && (
          <div style={{ background: 'var(--danger-soft)', border: '1px solid var(--danger-border)', borderRadius: 12, padding: 16, marginBottom: 12 }}>
            <div style={{ fontWeight: 700, color: 'var(--danger)', marginBottom: 4 }}>Erreur de connexion</div>
            <p style={{ fontSize: '0.975rem', color: 'var(--danger)', margin: 0 }}>{retryCount > 0 ? `Tentative ${retryCount}/2 échouée. ` : ''}{error}</p>
            <button onClick={() => { setRetryCount(0); runAnalysis(0) }} style={{ marginTop: 8, fontSize: '0.975rem', color: 'var(--primary)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>Réessayer</button>
          </div>
        )}

        {/* Skeleton */}
        {isLoading && (
          <div>
            <div className="ai-section-card">
              <div className="ai-section-header"><SkeletonBlock h={30} w="30px" /><SkeletonBlock h={14} w="55%" /></div>
              <div className="ai-section-body"><SkeletonBlock h={70} /><SkeletonBlock h={14} w="75%" /></div>
            </div>
            <div className="ai-section-card">
              <div className="ai-section-header"><SkeletonBlock h={30} w="30px" /><SkeletonBlock h={14} w="45%" /></div>
              <div className="ai-section-body">
                {[1, 2, 3].map(i => <div key={i} style={{ marginBottom: 10 }}><SkeletonBlock h={12} w="60%" /><SkeletonBlock h={8} w="40%" /></div>)}
              </div>
            </div>
          </div>
        )}

        {/* Results */}
        {evolution && tendanceCfg && (
          <div className="fade-in-up">

            {/* Tendance globale */}
            <div style={{ background: tendanceCfg.bg, border: `1px solid ${tendanceCfg.border}`, borderRadius: 14, padding: '1rem 1.25rem', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 48, height: 48, borderRadius: 12, background: tendanceCfg.color, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 900, fontSize: '1.4rem', flexShrink: 0 }}>
                {tendanceCfg.icon}
              </div>
              <div>
                <div style={{ fontWeight: 700, color: tendanceCfg.color, fontSize: '1rem' }}>{tendanceCfg.label}</div>
                <div style={{ fontSize: '0.925rem', color: 'var(--text-muted)', marginTop: 2 }}>Tendance générale sur {evolution.progression.length} étape(s)</div>
              </div>
            </div>

            {/* Résumé */}
            <div className="ai-section-card">
              <div className="ai-section-header">
                <div className="ai-section-icon" style={{ background: 'var(--info-soft)' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>
                    <line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
                  </svg>
                </div>
                <h4 style={{ color: 'var(--primary)' }}>Résumé clinique</h4>
              </div>
              <div className="ai-section-body">
                <p style={{ fontSize: '1rem', color: 'var(--text-main)', lineHeight: 1.6, margin: 0 }}>{evolution.resume}</p>
              </div>
            </div>

            {/* Tableau clinique initial */}
            {evolution.tableauInitial && (
              <div className="ai-section-card">
                <div className="ai-section-header">
                  <div className="ai-section-icon" style={{ background: 'var(--info-soft)' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                    </svg>
                  </div>
                  <h4 style={{ color: 'var(--primary)' }}>Tableau clinique initial</h4>
                </div>
                <div className="ai-section-body">
                  <p style={{ fontSize: '1rem', color: 'var(--text-main)', lineHeight: 1.6, margin: 0 }}>{evolution.tableauInitial}</p>
                </div>
              </div>
            )}

            {/* Évolution clinique — 4 sous-blocs */}
            {evolution.evolutionClinique && (
              <div className="ai-section-card">
                <div className="ai-section-header">
                  <div className="ai-section-icon" style={{ background: 'var(--success-soft)' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
                    </svg>
                  </div>
                  <h4 style={{ color: 'var(--success)' }}>Évolution clinique</h4>
                </div>
                <div className="ai-section-body">
                  {([
                    ['Synthèse globale', evolution.evolutionClinique.syntheseGlobale],
                    ['Évolution symptomatique', evolution.evolutionClinique.evolutionSymptomatique],
                    ['Évolution fonctionnelle', evolution.evolutionClinique.evolutionFonctionnelle],
                    ['Évolution objective', evolution.evolutionClinique.evolutionObjective],
                  ] as const).filter(([, v]) => v && v.trim()).map(([label, v], i) => (
                    <div key={i} style={{ marginBottom: 10 }}>
                      <div style={{ fontSize: '0.925rem', fontWeight: 700, color: 'var(--success)', letterSpacing: '0.03em', marginBottom: 4 }}>{label}</div>
                      <p style={{ fontSize: '1rem', color: 'var(--text-main)', lineHeight: 1.55, margin: 0 }}>{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Progression bilan par bilan */}
            <div className="ai-section-card">
              <div className="ai-section-header">
                <div className="ai-section-icon" style={{ background: 'var(--success-soft)' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
                  </svg>
                </div>
                <h4 style={{ color: 'var(--success)' }}>Progression séance par séance</h4>
              </div>
              <div className="ai-section-body">
                {evolution.progression.map((p, i) => {
                  const prev = i > 0 ? evolution.progression[i - 1].evn : null
                  const curr = p.evn
                  const delta = prev != null && curr != null ? Math.round(((prev - curr) / prev) * 100) : null
                  const dColor = delta === null ? 'var(--text-faint)' : delta > 0 ? 'var(--success)' : delta < 0 ? 'var(--danger)' : 'var(--text-faint)'
                  return (
                    <div key={i} style={{ display: 'flex', gap: 12, marginBottom: 14, alignItems: 'flex-start' }}>
                      <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--surface-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '0.975rem', color: 'var(--primary-dark)', flexShrink: 0 }}>
                        {p.bilanNum}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            {p.etape && <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--seance)', letterSpacing: '0.03em' }}>{p.etape}</span>}
                            <span style={{ fontSize: '0.975rem', color: 'var(--text-muted)' }}>{p.date}</span>
                          </div>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            {curr != null && <span style={{ fontSize: '0.975rem', fontWeight: 600, color: 'var(--primary-dark)' }}>EVN {curr}/10</span>}
                            {delta !== null && <span style={{ fontSize: '0.9rem', fontWeight: 700, color: dColor }}>({delta > 0 ? '+' : ''}{delta}%)</span>}
                          </div>
                        </div>
                        <p style={{ margin: 0, fontSize: '0.975rem', color: 'var(--text-main)', lineHeight: 1.5 }}>{p.commentaire}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Interventions réalisées — 3 sous-blocs */}
            {evolution.interventionsRealisees && (
              <div className="ai-section-card">
                <div className="ai-section-header">
                  <div className="ai-section-icon" style={{ background: 'var(--warning-bg)' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--warning)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
                    </svg>
                  </div>
                  <h4 style={{ color: 'var(--warning)' }}>Interventions réalisées</h4>
                </div>
                <div className="ai-section-body">
                  {([
                    ['Techniques manuelles', evolution.interventionsRealisees.techniquesManuelles],
                    ['Exercices programmés', evolution.interventionsRealisees.exercicesProgrammes],
                    ['Éducation & conseils', evolution.interventionsRealisees.educationConseils],
                  ] as const).filter(([, v]) => v && v.trim()).map(([label, v], i) => (
                    <div key={i} style={{ marginBottom: 10 }}>
                      <div style={{ fontSize: '0.925rem', fontWeight: 700, color: 'var(--warning)', letterSpacing: '0.03em', marginBottom: 4 }}>{label}</div>
                      <p style={{ fontSize: '1rem', color: 'var(--text-main)', lineHeight: 1.55, margin: 0 }}>{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* État actuel — 3 sous-blocs */}
            {evolution.etatActuel && (
              <div className="ai-section-card">
                <div className="ai-section-header">
                  <div className="ai-section-icon" style={{ background: 'var(--seance-bg)' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--seance)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
                    </svg>
                  </div>
                  <h4 style={{ color: 'var(--seance)' }}>État clinique actuel</h4>
                </div>
                <div className="ai-section-body">
                  {([
                    ['Symptômes', evolution.etatActuel.symptomes],
                    ['Fonctionnel', evolution.etatActuel.fonctionnel],
                    ['Objectif', evolution.etatActuel.objectif],
                  ] as const).filter(([, v]) => v && v.trim()).map(([label, v], i) => (
                    <div key={i} style={{ marginBottom: 10 }}>
                      <div style={{ fontSize: '0.925rem', fontWeight: 700, color: 'var(--seance)', letterSpacing: '0.03em', marginBottom: 4 }}>{label}</div>
                      <p style={{ fontSize: '1rem', color: 'var(--text-main)', lineHeight: 1.55, margin: 0 }}>{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Points forts */}
            {evolution.pointsForts.length > 0 && (
              <div className="ai-section-card">
                <div className="ai-section-header">
                  <div className="ai-section-icon" style={{ background: 'var(--success-soft)' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  </div>
                  <h4 style={{ color: 'var(--success)' }}>Points forts</h4>
                </div>
                <div className="ai-section-body">
                  {evolution.pointsForts.map((p, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 8 }}>
                      <span style={{ color: 'var(--success)', fontWeight: 700, flexShrink: 0 }}>✓</span>
                      <span style={{ fontSize: '1rem', color: 'var(--text-main)', lineHeight: 1.5 }}>{p}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Points de vigilance */}
            {evolution.pointsVigilance.length > 0 && (
              <div className="ai-section-card">
                <div className="ai-section-header">
                  <div className="ai-section-icon" style={{ background: 'var(--interm-soft)' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--interm)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                      <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                    </svg>
                  </div>
                  <h4 style={{ color: 'var(--interm)' }}>Points de vigilance</h4>
                </div>
                <div className="ai-section-body">
                  {evolution.pointsVigilance.map((p, i) => (
                    <div key={i} className="ai-alerte-item" style={{ marginBottom: 8 }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--interm)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 1 }}>
                        <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                      </svg>
                      {p}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="ai-footer">
              <div className="ai-dot" />
              <p>Ce rapport est fourni à titre indicatif et ne remplace pas le jugement clinique du professionnel de santé.</p>
            </div>
          </div>
        )}

        {/* Note libre du thérapeute — visible avant génération uniquement */}
        {!evolution && !loading && apiKey && !error && (
          <div style={{ marginBottom: 12, background: 'var(--surface)', border: '1px solid var(--border-color)', borderRadius: 14, padding: 14 }}>
            <label htmlFor="therapist-note" style={{ display: 'block', fontSize: '0.975rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: 4 }}>
              Vos observations cliniques (optionnel)
            </label>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', margin: '0 0 8px', lineHeight: 1.45 }}>
              Notes libres intégrées prioritairement au rapport — précisions cliniques, nuances, observations non capturées dans les bilans/séances. Vous avez vu le patient, l'IA non.
            </p>
            <textarea
              id="therapist-note"
              value={therapistNote}
              onChange={e => setTherapistNote(e.target.value)}
              placeholder="Ex : la patiente rapporte une nette amélioration depuis la dernière séance après reprise du sport. Tolérance excellente. Plan : poursuite en autonomie."
              rows={4}
              style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', background: 'var(--surface)', fontSize: '1rem', color: 'var(--text-main)', fontFamily: 'inherit', resize: 'vertical', minHeight: 80, lineHeight: 1.5, boxSizing: 'border-box' }}
            />
          </div>
        )}

        {/* CTA */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {!evolution && !loading && apiKey && !error && (
            <button className="btn-primary-luxe" style={{ marginBottom: 0, background: 'var(--primary)' }} onClick={() => runAnalysis(0)}>
              Générer le rapport d'évolution
            </button>
          )}
          {loading && (
            <button className="btn-primary-luxe" disabled style={{ marginBottom: 0, opacity: 0.7, background: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
              <div className="spinner" />
              Analyse en cours…
            </button>
          )}
          {evolution && !loading && onExportPDF && (
            <button
              onClick={() => onExportPDF(evolution)}
              style={{ width: '100%', padding: '0.85rem', borderRadius: 'var(--radius-lg)', background: 'var(--primary)', border: 'none', color: 'white', fontWeight: 700, fontSize: '0.95rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
              </svg>
              Exporter le rapport en PDF
            </button>
          )}
          {evolution && !loading && (
            <button
              onClick={() => { setEvolution(null); runAnalysis(0) }}
              style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-lg)', border: '1.5px solid var(--border-color)', background: 'var(--surface)', color: 'var(--text-muted)', fontSize: '1rem', fontWeight: 600, cursor: 'pointer' }}>
              Regénérer le rapport
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
