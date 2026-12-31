import { useState, useRef, type FormEvent } from 'react'
import { Avatar } from '../design/ui'
import { EntryScreen } from './EntryScreen'
import type { ProfileData } from '../types'

interface OnboardingScreenProps {
  initialProfile: ProfileData
  onComplete: (profile: ProfileData) => void
}

const SPECIALITES = ['Thérapie manuelle', 'McKenzie (MDT)', 'Sport', 'Pédiatrie', 'Neurologie', 'Vestibulaire', 'Périnéologie', 'Respiratoire', 'Rhumatologie', 'Gériatrie', 'Orthopédie']
const TECHNIQUES = ['Dry needling', 'Mulligan', 'Maitland', 'Cupping', 'Taping / K-Tape', 'PNF (Kabat)', 'Chaînes musculaires (GDS/Busquet)', 'Éducation neurosciences douleur', 'Crochetage / IASTM', 'Drainage lymphatique', 'Trigger points', 'Ventouses', 'Stretching global actif']
const EQUIPEMENTS = ['Ondes de choc', 'TENS', 'Tecarthérapie (Winback/Indiba)', 'Ultrasons', 'Laser', 'Isocinétisme', 'Plateforme proprioceptive', 'Huber / LPG', 'Pressothérapie', 'Électrostimulation', 'Cryothérapie', 'Traction cervicale/lombaire', 'Vélo / Elliptique', 'Presse']

type Step = 1 | 2 | 3

export function OnboardingScreen({ initialProfile, onComplete }: OnboardingScreenProps) {
  const [step, setStepRaw] = useState<Step>(1)
  const cardRef = useRef<HTMLFormElement>(null)
  const stepChangedAt = useRef(0)
  const setStep = (s: Step) => {
    setStepRaw(s)
    stepChangedAt.current = Date.now()
    setTimeout(() => cardRef.current?.closest('.gate-screen')?.scrollTo({ top: 0 }), 0)
  }
  const [draft, setDraft] = useState<ProfileData>({
    ...initialProfile,
    profession: initialProfile.profession || 'Kinésithérapeute',
  })
  const photoRef = useRef<HTMLInputElement>(null)

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => setDraft(p => ({ ...p, photo: reader.result as string }))
    reader.readAsDataURL(f)
  }

  const toggleList = (field: 'specialites' | 'techniques' | 'equipements', item: string) => {
    setDraft(p => {
      const list = p[field] ?? []
      return { ...p, [field]: list.includes(item) ? list.filter(x => x !== item) : [...list, item] }
    })
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    // Guard: ignore ghost clicks from step transition (Suivant → Commencer same position)
    if (Date.now() - stepChangedAt.current < 500) return
    onComplete(draft)
  }

  const canNext = step === 1 ? !!(draft.nom?.trim()) : true

  const set = (field: keyof ProfileData, value: string) => setDraft(p => ({ ...p, [field]: value }))
  const choices = (title: string, field: 'specialites' | 'techniques' | 'equipements', items: string[]) => (
    <div>
      <span className="ui-label">{title}</span>
      <div className="chip-wrap">
        {items.map(item => (
          <button key={item} type="button" className="ui-chip" aria-pressed={(draft[field] ?? []).includes(item)} onClick={() => toggleList(field, item)}>{item}</button>
        ))}
      </div>
    </div>
  )

  return (
    <EntryScreen wide
      title={step === 1 ? 'Bienvenue' : step === 2 ? 'Votre pratique' : 'Votre cabinet'}
      subtitle={step === 1 ? 'Deux minutes pour préparer vos bilans et vos courriers.' : step === 2 ? 'Ces choix sont proposés en premier dans vos séances.' : 'Ces informations figurent en en-tête de vos courriers.'}>
      <form ref={cardRef} className="ui-form" onSubmit={handleSubmit}>
        {step === 1 && <>
          <div className="gate-photo">
            <button type="button" onClick={() => photoRef.current?.click()} aria-label="Choisir une photo">
              <Avatar name={`${draft.nom || '?'} ${draft.prenom ?? ''}`} photo={draft.photo} large />
            </button>
            <button type="button" className="gate-link" onClick={() => photoRef.current?.click()}>{draft.photo ? 'Changer la photo' : 'Ajouter une photo'}</button>
            <input ref={photoRef} type="file" accept="image/*" hidden onChange={handlePhotoUpload} />
          </div>
          <div className="ui-form-pair">
          <label><span className="ui-label">Prénom</span>
            <input className="input-luxe" autoComplete="given-name" value={draft.prenom ?? ''} onChange={e => set('prenom', e.target.value)} />
          </label>
          <label><span className="ui-label">Nom</span>
            <input className="input-luxe" autoComplete="family-name" value={draft.nom ?? ''} onChange={e => set('nom', e.target.value)} />
          </label>
          </div>
          <div>
            <span className="ui-label">Profession</span>
            <div className="ui-form-pair">
              {(['Kinésithérapeute', 'Physiothérapeute'] as const).map(p => (
                <button key={p} type="button" className="ui-chip" aria-pressed={draft.profession === p} onClick={() => set('profession', p)}>{p}</button>
              ))}
            </div>
          </div>
          <label><span className="ui-label">Spécialisations <em>(affichées sur vos courriers)</em></span>
            <input className="input-luxe" placeholder="Thérapie manuelle, sport" value={draft.specialisationsLibelle ?? ''} onChange={e => set('specialisationsLibelle', e.target.value)} />
          </label>
        </>}

        {step === 2 && <>
          {choices('Spécialités', 'specialites', SPECIALITES)}
          {choices('Techniques', 'techniques', TECHNIQUES)}
          {choices('Équipements', 'equipements', EQUIPEMENTS)}
          <label><span className="ui-label">Autres</span>
            <input className="input-luxe" placeholder="Méthode Schroth, biofeedback" value={draft.autresCompetences ?? ''} onChange={e => set('autresCompetences', e.target.value)} />
          </label>
        </>}

        {step === 3 && <>
          <label><span className="ui-label">Adresse</span>
            <input className="input-luxe" autoComplete="street-address" value={draft.adresse ?? ''} onChange={e => set('adresse', e.target.value)} />
          </label>
          <label><span className="ui-label">Complément <em>(bâtiment, étage)</em></span>
            <input className="input-luxe" value={draft.adresseComplement ?? ''} onChange={e => set('adresseComplement', e.target.value)} />
          </label>
          <div className="ui-form-pair">
          <label><span className="ui-label">Code postal</span>
            <input className="input-luxe" inputMode="numeric" autoComplete="postal-code" value={draft.codePostal ?? ''} onChange={e => set('codePostal', e.target.value)} />
          </label>
          <label><span className="ui-label">Ville</span>
            <input className="input-luxe" value={draft.ville ?? ''} onChange={e => set('ville', e.target.value)} />
          </label>
          </div>
          <label><span className="ui-label">Téléphone</span>
            <input className="input-luxe" type="tel" autoComplete="tel" value={draft.telephone ?? ''} onChange={e => set('telephone', e.target.value)} />
          </label>
          <label><span className="ui-label">E-mail professionnel</span>
            <input className="input-luxe" type="email" autoComplete="email" value={draft.email ?? ''} onChange={e => set('email', e.target.value)} />
          </label>
        </>}

        <div className="gate-nav">
          {step > 1 && <button type="button" className="ui-btn" onClick={() => setStep((step - 1) as Step)}>Retour</button>}
          {/* Clés distinctes : sinon un double appui sur « Continuer » valide aussi l'étape suivante. */}
          {step < 3
            ? <button key="next" type="button" className="ui-btn primary grow" disabled={!canNext} onClick={() => setStep((step + 1) as Step)}>Continuer</button>
            : <button key="done" type="submit" className="ui-btn primary grow">Commencer</button>}
        </div>
        {step > 1 && <p className="gate-switch">Vous pourrez compléter plus tard dans votre profil.</p>}
      </form>
    </EntryScreen>
  )
}
