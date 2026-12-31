import { useMemo, useState } from 'react'
import { IconChevronDown } from '../../design/icons'
import { ScreenHeader } from '../../design/ui'

/**
 * Étape de consentement verbal — remplace l'ancienne signature PDF.
 *
 * Modèle aligné sur Heidi Health / Nabla / Abridge :
 * le praticien reste responsable de traitement (RGPD art. 4.7), Canode est
 * sous-traitant (art. 28). Le consentement patient est recueilli oralement
 * par le praticien à partir d'un script standardisé, puis confirmé via un
 * toggle dans l'app. Un marqueur horodaté est persisté en preuve.
 */

interface VerbalConsentStepProps {
  patient: {
    nom: string
    prenom: string
    dateNaissance: string
  }
  onConfirm: (result: { consentedAt: string; scriptVersion: string }) => void
  onCancel: () => void
}

export const VERBAL_CONSENT_SCRIPT_VERSION = 'v1.0'

export function VerbalConsentStep({ patient, onConfirm, onCancel }: VerbalConsentStepProps) {
  const [informed, setInformed] = useState(false)
  const [consentGiven, setConsentGiven] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const dateNaissanceFr = useMemo(() => {
    if (!patient.dateNaissance) return ''
    try {
      return new Date(patient.dateNaissance).toLocaleDateString('fr-FR', {
        day: '2-digit', month: 'long', year: 'numeric',
      })
    } catch {
      return patient.dateNaissance
    }
  }, [patient.dateNaissance])

  const canConfirm = informed && consentGiven && !submitting

  const handleConfirm = () => {
    if (!canConfirm) return
    setSubmitting(true)
    try {
      onConfirm({
        consentedAt: new Date().toISOString(),
        scriptVersion: VERBAL_CONSENT_SCRIPT_VERSION,
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="identity-screen fade-in">
      <ScreenHeader
        title="Consentement du patient"
        subtitle={`${patient.nom.toUpperCase()} ${patient.prenom}${dateNaissanceFr && `, né(e) le ${dateNaissanceFr}`}`}
        onBack={onCancel}
      />
      <div className="scroll-area" style={{ paddingBottom: 24 }}>
        <div className="consent-script">
          <h3>À dire au patient</h3>
          <p>
            « Pour gagner du temps administratif et me concentrer sur vous, j’utilise un assistant numérique qui transcrit
            notre échange et m’aide à rédiger votre dossier. La voix n’est pas conservée, seul le texte sert à votre suivi,
            et vous pouvez refuser à tout moment. <strong>Êtes-vous d’accord ?</strong> »
          </p>
        </div>

        <div className="ui-card ui-card-checks">
          <CheckRow checked={informed} onChange={setInformed} label="J'ai informé le patient du fonctionnement et de la finalité de l'assistant numérique." />
          <CheckRow checked={consentGiven} onChange={setConsentGiven} label="J'ai recueilli son consentement libre, éclairé et oral à l'usage de l'assistant pour sa prise en charge." />
        </div>

        <details className="ui-details">
          <summary>Si le patient pose des questions<IconChevronDown size={18} /></summary>
          <ul>
            <li>L’assistant <strong>transcrit ce qui est dit</strong> pour aider à rédiger le dossier.</li>
            <li>La <strong>voix n’est jamais conservée</strong> : elle est transformée en texte puis effacée aussitôt.</li>
            <li>Les données sont traitées <strong>en France sur Microsoft Azure (HDS)</strong> et ne servent à <strong>aucune publicité ni revente</strong>.</li>
            <li><strong>Vous seul</strong> avez accès au dossier. Le patient peut à tout moment <strong>consulter, rectifier, supprimer</strong> ses données ou <strong>retirer son accord</strong>.</li>
          </ul>
        </details>
        <details className="ui-details">
          <summary>Si le patient refuse<IconChevronDown size={18} /></summary>
          <p>Revenez en arrière. Vous pourrez le suivre sans l’assistant numérique, avec les fonctions de l’application qui n’utilisent pas l’IA.</p>
        </details>
      </div>
      <div className="ui-action-bar">
        <button type="button" className="ui-btn primary grow" onClick={handleConfirm} disabled={!canConfirm}>{submitting ? 'Enregistrement…' : 'Confirmer et commencer le bilan'}</button>
      </div>
    </div>
  )
}

function CheckRow({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="check-row">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  )
}
