import { useRef, useState, type ReactNode } from 'react'
import type { ProfileData } from '../../types'
import type { ToastType } from '../../hooks/useToast'
import { IconChevronDown } from '../../design/icons'
import { Avatar, ConfirmDialog, ScreenHeader } from '../../design/ui'

type ProfilePageProps = {
  profile: ProfileData
  onSave: (next: ProfileData) => void
  onBack: () => void
  onExportData: () => void
  onImportFile: (file: File) => void
  bilanArchive: ReactNode
  letterAuditCount: number
  aiAuditCount: number
  aiAuditWithDocsCount: number
  aiAuditSuspiciousCount: number
  onExportRegister: () => void
  onShowToast: (message: string, type?: ToastType) => void
}

const SPECIALITES = ['Thérapie manuelle', 'McKenzie (MDT)', 'Sport', 'Pédiatrie', 'Neurologie', 'Vestibulaire', 'Périnéologie', 'Respiratoire', 'Rhumatologie', 'Gériatrie', 'Orthopédie']
const TECHNIQUES = ['Dry needling', 'Mulligan', 'Maitland', 'Cupping', 'Taping / K-Tape', 'PNF (Kabat)', 'Chaînes musculaires (GDS/Busquet)', 'Éducation neurosciences douleur', 'Crochetage / IASTM', 'Drainage lymphatique', 'Trigger points', 'Ventouses', 'Stretching global actif']
const EQUIPEMENTS = ['Ondes de choc', 'TENS', 'Tecarthérapie (Winback/Indiba)', 'Ultrasons', 'Laser', 'Isocinétisme', 'Plateforme proprioceptive', 'Huber / LPG', 'Pressothérapie', 'Électrostimulation', 'Cryothérapie', 'Traction cervicale/lombaire', 'Vélo / Elliptique', 'Presse']

const RGPD_NOTICE = `Dans le cadre de votre prise en charge, des outils informatiques incluant des modèles d'intelligence artificielle peuvent être utilisés pour assister la rédaction de vos documents médicaux (courriers aux médecins, synthèses, comptes rendus).

Aucune donnée personnelle identifiante vous concernant (nom, prénom, date de naissance, coordonnées) n'est transmise à ces outils. Seules des informations médicales anonymisées (âge, pathologie, données cliniques) le sont, et uniquement à des fins d'aide à la rédaction. Le contenu final est systématiquement relu et validé par votre thérapeute avant tout envoi.

Vos données médicales sont stockées exclusivement sur l'équipement informatique du praticien, ne sont jamais partagées avec des tiers en dehors du strict cadre du parcours de soins, et restent sous le contrôle du thérapeute qui en est le responsable du traitement au sens du RGPD.

Pour toute question, exercer vos droits (accès, rectification, effacement) ou signaler une préoccupation, adressez-vous directement à votre thérapeute.`

function toggleInList<T>(list: T[] | undefined, value: T): T[] {
  const arr = list ?? []
  return arr.includes(value) ? arr.filter(x => x !== value) : [...arr, value]
}

export function ProfilePage({
  profile,
  onSave,
  onBack,
  onExportData,
  onImportFile,
  bilanArchive,
  letterAuditCount,
  aiAuditCount,
  aiAuditWithDocsCount,
  aiAuditSuspiciousCount,
  onExportRegister,
  onShowToast,
}: ProfilePageProps) {
  const [draft, setDraft] = useState<ProfileData>(profile)
  const [leaving, setLeaving] = useState(false)
  const dirty = JSON.stringify(draft) !== JSON.stringify(profile)
  const photoInputRef = useRef<HTMLInputElement>(null)
  const importInputRef = useRef<HTMLInputElement>(null)

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => setDraft(p => ({ ...p, photo: ev.target?.result as string }))
    reader.readAsDataURL(file)
  }

  const handleSignatureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => setDraft(p => ({ ...p, signatureImage: reader.result as string }))
    reader.readAsDataURL(f)
  }

  const handleImportPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) onImportFile(file)
    e.target.value = ''
  }

  const handleCopyNotice = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(RGPD_NOTICE).then(() => onShowToast('Mention copiée', 'success'))
    }
  }

  const totalAuditCount = letterAuditCount + aiAuditCount

  type TextField = 'nom' | 'prenom' | 'specialisationsLibelle' | 'rcc' | 'adresse' | 'adresseComplement' | 'codePostal' | 'ville' | 'telephone' | 'email'
  const field = (key: TextField, label: string, placeholder: string, type: 'text' | 'email' | 'tel' = 'text') => (
    <label>
      <span className="ui-label">{label}</span>
      <input type={type} className="input-luxe" placeholder={placeholder} value={draft[key] ?? ''} onChange={e => setDraft(p => ({ ...p, [key]: e.target.value }))} />
    </label>
  )
  const picker = (key: 'specialites' | 'techniques' | 'equipements', label: string, options: string[]) => (
    <div>
      <span className="ui-label">{label}</span>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {options.map(o => (
          <button key={o} type="button" className="ui-chip" aria-pressed={(draft[key] ?? []).includes(o)} onClick={() => setDraft(p => ({ ...p, [key]: toggleInList(p[key], o) }))}>{o}</button>
        ))}
      </div>
    </div>
  )

  return (
    <div className="general-info-screen fade-in">
      <ScreenHeader title="Profil" onBack={() => (dirty ? setLeaving(true) : onBack())} />

      <div className="scroll-area" style={{ paddingBottom: 32 }}>
        <Section title="Vous">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <Avatar name={`${draft.prenom ?? ''} ${draft.nom}`} photo={draft.photo} large />
            <button type="button" className="ui-btn small" onClick={() => photoInputRef.current?.click()}>{draft.photo ? 'Changer la photo' : 'Ajouter une photo'}</button>
            <input ref={photoInputRef} type="file" accept="image/*" hidden onChange={handlePhotoChange} />
          </div>
          <div className="ui-form-pair">
            {field('prenom', 'Prénom', 'Ex : Marie')}
            {field('nom', 'Nom', 'Ex : Dupont')}
          </div>
          <div>
            <span className="ui-label">Profession</span>
            <div className="ui-tabs" style={{ margin: 0 }}>
              {(['Kinésithérapeute', 'Physiothérapeute'] as const).map(opt => (
                <button key={opt} type="button" aria-selected={draft.profession === opt} onClick={() => setDraft(p => ({ ...p, profession: opt }))}>{opt}</button>
              ))}
            </div>
          </div>
        </Section>

        <Section title="En-tête des courriers" hint="Repris en haut de vos courriers et comptes rendus PDF.">
          {field('specialisationsLibelle', 'Spécialisations', 'Ex : Thérapie manuelle, rééducation du sportif')}
          {field('rcc', 'Numéro RCC ou ADELI', 'Ex : 123456789')}
          {field('adresse', 'Adresse', 'Ex : 12 rue des Lilas')}
          {field('adresseComplement', 'Complément', 'Ex : Bâtiment B, 2e étage')}
          <div className="ui-form-pair" style={{ gridTemplateColumns: '120px 1fr' }}>
            {field('codePostal', 'Code postal', '75001')}
            {field('ville', 'Ville', 'Paris')}
          </div>
          {field('telephone', 'Téléphone', '01 23 45 67 89', 'tel')}
          {field('email', 'E-mail', 'contact@cabinet.fr', 'email')}
          <div>
            <span className="ui-label">Signature</span>
            {draft.signatureImage && <img src={draft.signatureImage} alt="Votre signature" style={{ display: 'block', maxHeight: 64, maxWidth: 220, marginBottom: 10 }} />}
            <div className="ui-row-actions">
              <label className="ui-btn small" style={{ cursor: 'pointer' }}>
                {draft.signatureImage ? 'Remplacer l’image' : 'Ajouter une image'}
                <input type="file" accept="image/png,image/jpeg" hidden onChange={handleSignatureChange} />
              </label>
              {draft.signatureImage && <button type="button" className="ui-btn small" style={{ color: 'var(--danger)' }} onClick={() => setDraft(p => ({ ...p, signatureImage: null }))}>Retirer</button>}
            </div>
          </div>
        </Section>

        <Section title="Compétences et équipements" hint="Les fiches d’exercices et les propositions s’adaptent à ce que vous pratiquez.">
          {picker('specialites', 'Spécialités', SPECIALITES)}
          {picker('techniques', 'Techniques', TECHNIQUES)}
          {picker('equipements', 'Équipements au cabinet', EQUIPEMENTS)}
          <label>
            <span className="ui-label">Autres</span>
            <textarea className="input-luxe" rows={2} placeholder="Ex : méthode Schroth, posturologie, biofeedback" value={draft.autresCompetences ?? ''} onChange={e => setDraft(p => ({ ...p, autresCompetences: e.target.value }))} />
          </label>
        </Section>

        {bilanArchive}

        <Section title="Transférer vers un autre appareil" hint="Exportez toutes vos données dans un fichier, puis importez-le sur l’autre appareil. L’import remplace les données présentes.">
          <div className="ui-row-actions">
            <button type="button" className="ui-btn small" onClick={onExportData}>Exporter mes données (.json)</button>
            <button type="button" className="ui-btn small" onClick={() => importInputRef.current?.click()}>Importer un fichier</button>
          </div>
          <input ref={importInputRef} type="file" accept=".json" hidden onChange={handleImportPick} />
        </Section>

        <Section title="Protection des données (RGPD)">
          <details className="ui-details" style={{ borderTop: 0 }}>
            <summary>Mention d’information à afficher au cabinet<IconChevronDown size={18} /></summary>
            <p style={{ whiteSpace: 'pre-line' }}>{RGPD_NOTICE}</p>
            <button type="button" className="ui-btn small" style={{ marginBottom: 16 }} onClick={handleCopyNotice}>Copier le texte</button>
          </details>
          <div>
            <span className="ui-label">Registre des traitements</span>
            <p style={{ color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: 12 }}>
              {totalAuditCount === 0
                ? 'Aucun traitement enregistré pour le moment.'
                : `${letterAuditCount} courrier${letterAuditCount > 1 ? 's' : ''} et ${aiAuditCount} autre${aiAuditCount > 1 ? 's' : ''} appel${aiAuditCount > 1 ? 's' : ''} à l’IA.`}
            </p>
            {aiAuditWithDocsCount > 0 && <p style={{ color: 'var(--warning)', marginBottom: 12 }}>{aiAuditWithDocsCount} avec des documents joints, dont le contenu n’est pas pseudonymisé automatiquement.</p>}
            {aiAuditSuspiciousCount > 0 && <p style={{ color: 'var(--warning)', marginBottom: 12 }}>{aiAuditSuspiciousCount} où une donnée identifiante a été retirée avant l’envoi.</p>}
            <button type="button" className="ui-btn small" disabled={totalAuditCount === 0} onClick={onExportRegister}>Exporter le registre (PDF)</button>
          </div>
        </Section>
      </div>

      <div className="ui-action-bar">
        <button type="button" className="ui-btn primary grow" disabled={!dirty} onClick={() => onSave(draft)}>Enregistrer</button>
      </div>

      {leaving && (
        <ConfirmDialog danger title="Quitter sans enregistrer ?" confirmLabel="Quitter" onCancel={() => setLeaving(false)} onConfirm={onBack}>
          Les changements de votre profil seront perdus.
        </ConfirmDialog>
      )}
    </div>
  )
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="set-group">
      <h2>{title}</h2>
      <div className="ui-card pad ui-form">
        {hint && <p style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>{hint}</p>}
        {children}
      </div>
    </section>
  )
}
