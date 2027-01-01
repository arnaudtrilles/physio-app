import { ScreenHeader } from '../design/ui'
import { useState, useRef, useEffect } from 'react'
import { DictableTextarea } from './VoiceMic'
import type { FicheExercice, AICallAuditEntry } from '../types'
import { buildFicheExercicePrompt, ficheExerciceSystemPrompt } from '../utils/clinicalPrompt'
import { PdfButtons } from './PdfButtons'
import { buildExerciseSheet, fromMarkdown } from '../lib/pdf/exercises'
import type { Praticien } from '../lib/pdf/layout'
import { AiProgress } from './ui/AiProgress'
import { callClaudeSecure } from '../utils/claudeSecure'

interface FicheExerciceIAProps {
  apiKey: string
  patient: { nom: string; prenom: string }
  zone: string
  patientKey: string
  profession?: string
  praticien: Praticien
  cached?: FicheExercice | null
  onAudit?: (entry: AICallAuditEntry) => void
  onResult: (fiche: FicheExercice) => void
  onBack: () => void
  onGoToProfile: () => void
}

function renderBold(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  return <>{parts.map((p, i) => i % 2 === 1 ? <strong key={i}>{p}</strong> : p)}</>
}

function MarkdownFiche({ markdown }: { markdown: string }) {
  const lines = markdown.split('\n')
  return (
    <div>
      {lines.map((line, i) => {
        if (/^\s*#{1,2}\s*$/.test(line)) return null
        if (line.startsWith('### ')) {
          return (
            <div key={i} style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--primary-dark)', marginTop: 20, marginBottom: 10 }}>
              {renderBold(line.slice(4))}
            </div>
          )
        }
        if (line.startsWith('#### ')) {
          return (
            <div key={i} style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--primary)', marginTop: 18, marginBottom: 8, padding: '7px 12px', background: 'var(--info-soft)', borderRadius: 8, borderLeft: '3px solid var(--primary)' }}>
              {renderBold(line.slice(5))}
            </div>
          )
        }
        if (line === '---') {
          return <hr key={i} style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '14px 0' }} />
        }
        if (line.startsWith('- **') || line.startsWith('- ** ')) {
          return (
            <div key={i} style={{ fontSize: '0.975rem', color: 'var(--text-main)', margin: '5px 0', lineHeight: 1.6, paddingLeft: 4 }}>
              {renderBold(line.slice(2))}
            </div>
          )
        }
        if (line.startsWith('- ')) {
          return (
            <div key={i} style={{ fontSize: '0.975rem', color: 'var(--text-main)', margin: '4px 0', lineHeight: 1.5, display: 'flex', gap: 7, paddingLeft: 4 }}>
              <span style={{ color: 'var(--primary)', fontWeight: 700, flexShrink: 0 }}>•</span>
              <span>{renderBold(line.slice(2))}</span>
            </div>
          )
        }
        if (/^\s*>\s/.test(line)) {
          return (
            <div key={i} style={{ fontSize: '0.975rem', color: 'var(--text-soft)', background: 'var(--surface-muted)', border: '1px solid var(--border-color)', borderRadius: 6, padding: '4px 10px', margin: '3px 0 3px 12px', lineHeight: 1.55 }}>
              {renderBold(line.replace(/^\s*>\s*/, ''))}
            </div>
          )
        }
        if (/^\s*\d+\.\s/.test(line)) {
          return (
            <div key={i} style={{ fontSize: '0.975rem', color: 'var(--text-soft)', padding: '2px 0 2px 4px', lineHeight: 1.55 }}>
              {renderBold(line.trim())}
            </div>
          )
        }
        if (line.trim() === '') {
          return <div key={i} style={{ height: 6 }} />
        }
        return (
          <p key={i} style={{ fontSize: '0.975rem', color: 'var(--text-main)', margin: '5px 0', lineHeight: 1.55 }}>
            {renderBold(line)}
          </p>
        )
      })}
    </div>
  )
}

export function FicheExerciceIA({ apiKey, patient, zone, patientKey, profession, praticien, cached, onAudit, onResult, onBack, onGoToProfile }: FicheExerciceIAProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fiche, setFiche] = useState<FicheExercice | null>(cached ?? null)
  const [notesSeance, setNotesSeance] = useState(cached?.notesSeance ?? '')

  const isMountedRef = useRef(true)
  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])


  const generate = async () => {
    if (!apiKey) return
    if (!notesSeance.trim()) return
    setLoading(true)
    setError(null)
    try {
      const markdown = await callClaudeSecure({
        apiKey,
        systemPrompt: ficheExerciceSystemPrompt(profession),
        userPrompt: buildFicheExercicePrompt(notesSeance),
        maxOutputTokens: 8192,
        jsonMode: false,
        patient: { nom: patient.nom, prenom: patient.prenom, patientKey },
        category: 'fiche_exercice',
        onAudit,
      })
      if (!markdown.trim()) throw new Error('Réponse vide reçue')

      const result: FicheExercice = {
        generatedAt: new Date().toISOString(),
        markdown,
        notesSeance,
      }
      if (!isMountedRef.current) return
      setFiche(result)
      onResult(result)
    } catch (err: unknown) {
      if (!isMountedRef.current) return
      const msg = err instanceof Error ? err.message : 'Erreur inconnue'
      if (msg.includes('quota') || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) setError('quota')
      else if (msg.includes('API_KEY_INVALID') || msg.includes('401') || msg.includes('403') || msg.includes('API key')) setError('auth')
      else setError(msg)
    } finally {
      if (isMountedRef.current) setLoading(false)
    }
  }

  return (
    <div className="general-info-screen slide-in-left">
      <ScreenHeader title="Fiche d’exercices" subtitle={`${patient.prenom} ${patient.nom}, ${zone}`} onBack={onBack} />

      <div className="scroll-area" style={{ paddingBottom: '5.5rem' }}>

        {/* Hero */}
        <div className="ai-hero">
          <div className="ai-hero-text">
            <p>Listez les exercices que vous prescrivez. Ils sont expliqués en mots simples pour le patient, sans en ajouter.</p>
          </div>
        </div>

        {/* No API key */}
        {!apiKey && (
          <div style={{ background: 'var(--warning-soft)', border: '1px solid var(--warning-border)', borderRadius: 14, padding: 20, marginBottom: 12 }}>
            <div style={{ fontWeight: 700, color: 'var(--warning)', fontSize: '0.95rem', marginBottom: 8 }}>Service IA indisponible</div>
            <p style={{ fontSize: '0.975rem', color: 'var(--warning)', margin: '0 0 14px', lineHeight: 1.5 }}>
              La fiche d'exercices n'est pas disponible actuellement. Vérifiez votre connexion.
            </p>
            <button onClick={onGoToProfile} style={{ width: '100%', padding: '0.75rem', borderRadius: 10, background: 'var(--success)', color: 'white', fontWeight: 700, fontSize: '1rem', border: 'none', cursor: 'pointer' }}>
              Configurer dans le Profil
            </button>
          </div>
        )}

        {/* Errors */}
        {error === 'quota' && (
          <div style={{ background: 'var(--danger-soft)', border: '1px solid var(--danger-border)', borderRadius: 12, padding: 16, marginBottom: 12 }}>
            <div style={{ fontWeight: 700, color: 'var(--danger)', marginBottom: 4 }}>Quota dépassé</div>
            <p style={{ fontSize: '0.975rem', color: 'var(--danger)', margin: 0 }}>Réessayez dans quelques minutes.</p>
          </div>
        )}
        {error === 'auth' && (
          <div style={{ background: 'var(--danger-soft)', border: '1px solid var(--danger-border)', borderRadius: 12, padding: 16, marginBottom: 12 }}>
            <div style={{ fontWeight: 700, color: 'var(--danger)', marginBottom: 4 }}>Authentification IA échouée</div>
            <p style={{ fontSize: '0.975rem', color: 'var(--danger)', margin: '0 0 10px' }}>Le service IA a refusé la requête. Réessayez plus tard.</p>
            <button onClick={onGoToProfile} style={{ fontSize: '0.975rem', color: 'var(--primary)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>Ouvrir le profil</button>
          </div>
        )}
        {error && error !== 'quota' && error !== 'auth' && (
          <div style={{ background: 'var(--danger-soft)', border: '1px solid var(--danger-border)', borderRadius: 12, padding: 16, marginBottom: 12 }}>
            <div style={{ fontWeight: 700, color: 'var(--danger)', marginBottom: 4 }}>Erreur</div>
            <p style={{ fontSize: '0.975rem', color: 'var(--danger)', margin: 0 }}>{error}</p>
            <button onClick={generate} style={{ marginTop: 8, fontSize: '0.975rem', color: 'var(--primary)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>Réessayer</button>
          </div>
        )}

        {/* Notes du thérapeute (saisie) */}
        {!fiche && apiKey && (
          <div className="ai-section-card">
            <div className="ai-section-header">
              <div className="ai-section-icon" style={{ background: 'var(--success-soft)' }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
              </div>
              <h4 style={{ color: 'var(--success)' }}>Liste des exercices à prescrire</h4>
            </div>
            <div className="ai-section-body">
              <DictableTextarea
                value={notesSeance}
                onChange={e => setNotesSeance(e.target.value)}
                rows={5}
                placeholder="Ex : Pendulaire de Codman, Rotation externe avec élastique léger, Étirement capsulaire postérieur en cross-body, Renforcement isométrique des abducteurs…"
                textareaStyle={{ width: '100%', padding: '0.65rem 0.9rem', fontSize: '0.975rem', color: 'var(--text-main)', background: 'var(--secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', resize: 'vertical', boxSizing: 'border-box', lineHeight: 1.5 }}
              />
            </div>
          </div>
        )}

        {/* Résultat */}
        {fiche && (
          <div className="fade-in-up">
            <div className="ai-section-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                  Générée le {new Date(fiche.generatedAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}
                </div>
              </div>
              <MarkdownFiche markdown={fiche.markdown} />
            </div>
          </div>
        )}

        {/* Boutons d'action */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {!fiche && !loading && apiKey && (
            <button
              className="btn-primary-luxe"
              style={{ marginBottom: 0, background: 'var(--success)', opacity: notesSeance.trim() ? 1 : 0.5, cursor: notesSeance.trim() ? 'pointer' : 'not-allowed' }}
              onClick={generate}
              disabled={!notesSeance.trim()}
              title={notesSeance.trim() ? '' : 'Listez au moins un exercice à prescrire avant de confectionner la fiche.'}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
                </svg>
                Confectionner la fiche d'exercices
              </div>
            </button>
          )}
          {loading && (
            <button className="btn-primary-luxe" disabled style={{ marginBottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, background: 'var(--success)' }}>
              <AiProgress task="Exercices à la maison" />
            </button>
          )}
          {fiche && !loading && (
            <>
              <PdfButtons shareLabel="Envoyer au patient"
                build={() => buildExerciseSheet({ patient, zone, praticien, date: new Date(fiche.generatedAt), exercises: fromMarkdown(fiche.markdown) })} />
              <button type="button" className="ui-btn" onClick={() => { setFiche(null); setNotesSeance(fiche.notesSeance) }}>Changer les exercices</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
