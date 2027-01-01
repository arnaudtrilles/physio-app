import { useState, type ReactNode } from 'react'
import { IconActivity, IconChevronRight, IconFlag, IconLock, IconPlayCircle, IconRefresh, IconUser, IconUsers } from '../../design/icons'
import { ConfirmDialog, ScreenHeader } from '../../design/ui'
import type { Theme } from '../../hooks/useTheme'
import type { SyncStatus } from '../../hooks/useSync'
import type { DocReconcileResult, LostDocRef } from '../../lib/documentStorage'

type SettingsPageProps = {
  theme: Theme
  onChangeTheme: (t: Theme) => void
  syncStatus: SyncStatus
  isOnline: boolean
  /** Nombre de documents présents en local mais pas encore confirmés dans le cloud. */
  cloudDocsPending: number
  /** Lance la réconciliation blob↔métadonnée (ré-upload des blobs manquants). */
  onRepairDocuments: () => Promise<DocReconcileResult>
  /** Supprime du dossier les documents définitivement perdus identifiés par la réconciliation. */
  onDeleteLostDocuments: (refs: LostDocRef[]) => void
  onProfile: () => void
  onPricing: () => void
  onRelaunchTutorial: () => void
  onSignOut: () => void
  analyticsEnabled: boolean
  onToggleAnalytics: (enabled: boolean) => void
  /** Verrou applicatif (D6) activé pour ce compte. */
  appLockEnabled: boolean
  /** Active le verrou : enrôle mot de passe (+ biométrie si dispo). */
  onEnableAppLock: (password: string) => Promise<{ biometricEnrolled: boolean }>
  /** Désactive le verrou : efface l'enrôlement local. */
  onDisableAppLock: () => Promise<void>
  patientCount: number
  /** Remplace tous les patients par des dossiers fictifs. Absent hors comptes développeurs. */
  onLoadDemo?: () => Promise<void>
}

const SYNC_LABELS: Record<SyncStatus, { tone: string; label: string }> = {
  idle: { tone: 'muted', label: 'En attente' },
  syncing: { tone: 'warning', label: 'En cours…' },
  done: { tone: 'success', label: 'À jour' },
  error: { tone: 'danger', label: 'Échec' },
}

const THEMES: Array<{ id: Theme; label: string; ring: string; fill: string }> = [
  { id: 'soft', label: 'Naturel', ring: '#1f6b55', fill: '#f5f4ef' },
  { id: 'medical', label: 'Clinique', ring: '#2355b8', fill: '#f3f5f9' },
]

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

export function SettingsPage({
  theme, onChangeTheme,
  syncStatus, isOnline,
  cloudDocsPending, onRepairDocuments, onDeleteLostDocuments,
  onProfile, onPricing, onRelaunchTutorial, onSignOut,
  analyticsEnabled, onToggleAnalytics,
  appLockEnabled, onEnableAppLock, onDisableAppLock,
  patientCount, onLoadDemo,
}: SettingsPageProps) {
  const [confirmingDemo, setConfirmingDemo] = useState(false)
  const [demoStep, setDemoStep] = useState<'loading' | 'failed' | null>(null)
  const handleLoadDemo = async () => {
    setConfirmingDemo(false)
    setDemoStep('loading')
    try {
      await onLoadDemo?.()
      setDemoStep(null)
    } catch {
      setDemoStep('failed')
    }
  }
  const sync = isOnline ? SYNC_LABELS[syncStatus] : { tone: 'muted', label: 'Hors ligne' }
  const [confirmingLost, setConfirmingLost] = useState(false)

  // ── Verrou de l'application (D6) ──
  const [lockEnrolling, setLockEnrolling] = useState(false)
  const [lockPwd, setLockPwd] = useState('')
  const [lockPwd2, setLockPwd2] = useState('')
  const [lockBusy, setLockBusy] = useState(false)
  const [lockError, setLockError] = useState<string | null>(null)
  const [lockInfo, setLockInfo] = useState<string | null>(null)
  const handleLockToggle = async () => {
    setLockError(null)
    if (appLockEnabled) {
      setLockBusy(true)
      try {
        await onDisableAppLock()
        setLockInfo(null)
      } catch {
        setLockError('Impossible de désactiver le verrou.')
      } finally {
        setLockBusy(false)
      }
      return
    }
    setLockEnrolling((v) => !v)
  }
  const submitLockEnroll = async () => {
    setLockError(null)
    if (lockPwd.length < 6) { setLockError('Le mot de passe doit contenir au moins 6 caractères.'); return }
    if (lockPwd !== lockPwd2) { setLockError('Les deux mots de passe ne correspondent pas.'); return }
    setLockBusy(true)
    try {
      const { biometricEnrolled } = await onEnableAppLock(lockPwd)
      setLockEnrolling(false)
      setLockPwd('')
      setLockPwd2('')
      setLockInfo(biometricEnrolled
        ? 'Verrou activé avec Face ID ou Touch ID.'
        : 'Verrou activé avec votre mot de passe : la biométrie n’est pas disponible sur cet appareil.')
    } catch {
      setLockError("Impossible d'activer le verrou sur cet appareil.")
    } finally {
      setLockBusy(false)
    }
  }

  const [repairing, setRepairing] = useState(false)
  const [repairResult, setRepairResult] = useState<DocReconcileResult | null>(null)
  const [repairFailed, setRepairFailed] = useState(false)
  const [deletedCount, setDeletedCount] = useState(0)
  const handleRepair = async () => {
    if (repairing) return
    setRepairing(true)
    setRepairResult(null)
    setRepairFailed(false)
    setDeletedCount(0)
    try {
      setRepairResult(await onRepairDocuments())
    } catch {
      setRepairFailed(true)
    } finally {
      setRepairing(false)
    }
  }
  const handleDeleteLost = () => {
    if (!repairResult || repairResult.lost.length === 0) return
    onDeleteLostDocuments(repairResult.lost)
    setDeletedCount(repairResult.lost.length)
    setRepairResult({ ...repairResult, lost: [] })
  }

  const nothingToRepair = repairResult && repairResult.uploaded + repairResult.failed + repairResult.unverified + repairResult.lost.length + deletedCount === 0

  return (
    <>
      <ScreenHeader title="Paramètres" />
      <div className="scroll-area fade-in" style={{ paddingBottom: 32 }}>
        <div className="ui-card">
          <LinkRow icon={<IconUser size={20} />} label="Profil" sub="Identité, cabinet, signature, compétences, sauvegardes" onClick={onProfile} />
          <LinkRow icon={<IconFlag size={20} />} label="Abonnement" sub="Formule actuelle et facturation" onClick={onPricing} />
        </div>

        <Group title="Apparence">
          <div className="theme-pick">
            {THEMES.map(t => (
              <button key={t.id} type="button" aria-pressed={theme === t.id} onClick={() => onChangeTheme(t.id)}>
                <i style={{ borderColor: t.ring, background: t.fill }} />{t.label}
              </button>
            ))}
          </div>
        </Group>

        <Group title="Sauvegarde en ligne">
          <div className="set-row">
            <span className="ui-avatar tone-primary"><IconRefresh size={20} /></span>
            <RowText label="Synchronisation" sub={cloudDocsPending > 0 ? `${plural(cloudDocsPending, 'document')} en attente d’envoi` : 'Vos dossiers sont copiés sur votre compte'} />
            <span className={`ui-badge tone-${sync.tone}`}>{sync.label}</span>
          </div>
          <div className="set-body">
            <span>Un document apparaît comme introuvable ? Cette vérification renvoie les copies qui manquent.</span>
            <button type="button" className="ui-btn small" style={{ alignSelf: 'flex-start' }} onClick={handleRepair} disabled={repairing || !isOnline}>
              {repairing ? 'Vérification…' : 'Vérifier les documents'}
            </button>
            {repairFailed && !repairing && <Result tone="danger">La vérification a échoué. Réessayez quand la connexion est stable.</Result>}
            {repairResult && !repairing && (
              <div role="status">
                <Result tone={nothingToRepair ? 'success' : 'text-main'}>{plural(repairResult.checked, 'document')} vérifié{repairResult.checked > 1 && 's'}{nothingToRepair && ', rien à réparer'}.</Result>
                {repairResult.uploaded > 0 && <Result tone="success">{plural(repairResult.uploaded, 'document')} renvoyé{repairResult.uploaded > 1 && 's'} sur votre compte.</Result>}
                {repairResult.failed > 0 && <Result tone="warning">{plural(repairResult.failed, 'document')} non réparé{repairResult.failed > 1 && 's'}. Réessayez plus tard.</Result>}
                {repairResult.unverified > 0 && <Result tone="warning">{plural(repairResult.unverified, 'document')} non vérifié{repairResult.unverified > 1 && 's'} à cause du réseau, conservé{repairResult.unverified > 1 && 's'} tel{repairResult.unverified > 1 && 's'} quel{repairResult.unverified > 1 && 's'}.</Result>}
                {deletedCount > 0 && <Result tone="success">{plural(deletedCount, 'document')} retiré{deletedCount > 1 && 's'} des dossiers.</Result>}
                {repairResult.lost.length > 0 && (
                  <>
                    <Result tone="danger">Plus aucune copie de : {repairResult.lost.map(r => r.name).join(', ')}.</Result>
                    <button type="button" className="ui-btn small" style={{ marginTop: 10, color: 'var(--danger)' }} onClick={() => setConfirmingLost(true)}>Retirer des dossiers</button>
                  </>
                )}
              </div>
            )}
          </div>
        </Group>

        <Group title="Sécurité et confidentialité">
          <div className="set-row">
            <span className="ui-avatar tone-primary"><IconLock size={20} /></span>
            <RowText label="Verrouiller l’application" sub="Face ID, Touch ID ou mot de passe à chaque démarrage" />
            <Switch label="Verrouiller l’application" on={appLockEnabled || lockEnrolling} disabled={lockBusy} onClick={() => { void handleLockToggle() }} />
          </div>
          {!appLockEnabled && lockEnrolling && (
            <form className="set-body" onSubmit={e => { e.preventDefault(); void submitLockEnroll() }}>
              <span>Choisissez un mot de passe de secours. Il reste sur cet appareil et s’ajoute à votre connexion.</span>
              <input type="password" className="input-luxe" value={lockPwd} onChange={e => setLockPwd(e.target.value)} placeholder="Mot de passe (6 caractères minimum)" autoComplete="new-password" />
              <input type="password" className="input-luxe" value={lockPwd2} onChange={e => setLockPwd2(e.target.value)} placeholder="Confirmer le mot de passe" autoComplete="new-password" />
              <button type="submit" className="ui-btn primary" disabled={lockBusy}>{lockBusy ? 'Activation…' : 'Activer le verrou'}</button>
            </form>
          )}
          {(lockError || (lockInfo && appLockEnabled)) && (
            <div className="set-body" role="status"><Result tone={lockError ? 'danger' : 'success'}>{lockError ?? lockInfo}</Result></div>
          )}
          <div className="set-row">
            <span className="ui-avatar tone-primary"><IconActivity size={20} /></span>
            <RowText label="Statistiques d’usage" sub="Écrans visités et actions, sans aucune donnée patient" />
            <Switch label="Statistiques d’usage" on={analyticsEnabled} onClick={() => onToggleAnalytics(!analyticsEnabled)} />
          </div>
          <div className="set-body">
            <span>Ces données anonymisées servent à améliorer PhysioScan. Elles sont hébergées dans l’Union européenne (PostHog Cloud Europe) et vous pouvez les couper à tout moment.</span>
          </div>
        </Group>

        <Group title="Aide">
          <LinkRow icon={<IconPlayCircle size={20} />} label="Revoir la visite guidée" sub="Les premiers pas, de l’accueil au bilan" onClick={onRelaunchTutorial} />
        </Group>

        {onLoadDemo && (
          <Group title="Développeurs">
            <LinkRow icon={<IconUsers size={20} />} label="Patients de démonstration" sub={demoStep === 'loading' ? 'Chargement…' : 'Remplace tous vos patients par 10 dossiers fictifs complets'} onClick={() => setConfirmingDemo(true)} />
            {demoStep === 'failed' && <div className="set-body" role="status"><Result tone="danger">Chargement impossible. Rien n’a été supprimé, réessayez.</Result></div>}
          </Group>
        )}

        <button type="button" className="ui-btn" style={{ width: '100%', marginTop: 24, color: 'var(--danger)' }} onClick={onSignOut}>Se déconnecter</button>
      </div>

      {confirmingDemo && (
        <ConfirmDialog danger title="Remplacer tous vos patients ?" confirmLabel="Tout remplacer" onCancel={() => setConfirmingDemo(false)} onConfirm={() => { void handleLoadDemo() }}>
          {patientCount > 0
            ? `${patientCount > 1 ? `Vos ${patientCount} patients actuels seront supprimés` : 'Votre patient actuel sera supprimé'} définitivement, avec les bilans, séances, documents et courriers, sur cet appareil et en ligne. `
            : 'Vous n’avez aucun patient pour le moment. '}
          Les 10 dossiers fictifs prendront la place.
        </ConfirmDialog>
      )}

      {confirmingLost && repairResult && (
        <ConfirmDialog danger title={`Retirer ${plural(repairResult.lost.length, 'document')} ?`} confirmLabel="Retirer" onCancel={() => setConfirmingLost(false)}
          onConfirm={() => { handleDeleteLost(); setConfirmingLost(false) }}>
          Leur contenu n’existe plus nulle part. Seule leur ligne disparaît du dossier.
        </ConfirmDialog>
      )}
    </>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <section className="set-group"><h2>{title}</h2><div className="ui-card">{children}</div></section>
}

function RowText({ label, sub }: { label: string; sub: string }) {
  return (
    <span className="ui-row-text">
      <span className="ui-row-title" style={{ display: 'block' }}>{label}</span>
      <span className="ui-row-sub" style={{ display: 'block', whiteSpace: 'normal' }}>{sub}</span>
    </span>
  )
}

function LinkRow({ icon, label, sub, onClick }: { icon: ReactNode; label: string; sub: string; onClick: () => void }) {
  return (
    <button type="button" className="set-row" onClick={onClick}>
      <span className="ui-avatar tone-primary">{icon}</span>
      <RowText label={label} sub={sub} />
      <IconChevronRight size={18} style={{ color: 'var(--text-faint)', flexShrink: 0 }} />
    </button>
  )
}

function Switch({ label, on, disabled, onClick }: { label: string; on: boolean; disabled?: boolean; onClick: () => void }) {
  return <button type="button" role="switch" className="ui-switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onClick} />
}

function Result({ tone, children }: { tone: string; children: ReactNode }) {
  return <p style={{ color: `var(--${tone})`, fontWeight: 600, overflowWrap: 'anywhere' }}>{children}</p>
}
