import { useState } from 'react'
import { IconCheckCircle, IconClose } from '../../design/icons'
import { ScreenHeader } from '../../design/ui'
import { PLANS } from '../../config/stripePlans'
import { authHeaders } from '../../utils/apiAuth'
import type { PlanId, BillingInterval } from '../../config/stripePlans'

interface PricingPageProps {
  currentPlan?: PlanId
  /** Compte développeur : tout est déjà ouvert, on ne propose rien à payer. */
  developer?: boolean
  onClose: () => void
}

export function PricingPage({ currentPlan = 'basique', developer = false, onClose }: PricingPageProps) {
  const [billings, setBillings] = useState<Record<PlanId, BillingInterval>>({
    basique: 'monthly',
    pro: 'monthly',
    cabinet: 'monthly',
  })
  const [loading, setLoading] = useState<PlanId | 'manage' | null>(null)
  const [paymentError, setPaymentError] = useState('')

  function toggleBilling(planId: PlanId) {
    setBillings(prev => ({ ...prev, [planId]: prev[planId] === 'monthly' ? 'annual' : 'monthly' }))
  }

  async function openStripe(target: PlanId | 'manage', request: { priceId: string } | { manage: true }) {
    setLoading(target)
    setPaymentError('')
    try {
      const auth = await authHeaders()
      const res = await fetch('/api/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...auth },
        body: JSON.stringify({
          ...request,
          successUrl: `${window.location.origin}/?payment=success`,
          cancelUrl: `${window.location.origin}/?payment=cancelled`,
        }),
      })
      const { url, error } = await res.json()
      if (error) throw new Error(error)
      window.location.href = url
    } catch (e) {
      setPaymentError((e as Error).message || 'Paiement indisponible. Réessayez dans un instant.')
      setLoading(null)
    }
  }

  if (developer) {
    return (
      <div className="general-info-screen fade-in">
        <ScreenHeader title="Abonnement" onBack={onClose} />
        <div className="scroll-area" style={{ paddingBottom: 32 }}>
          <section className="ui-card plan highlighted" aria-label="Accès développeur">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 28 }}>
              <h2>Accès développeur</h2>
              <span className="ui-badge tone-success">Actif</span>
            </div>
            <p style={{ margin: '6px 0 0' }}>Toutes les fonctions sont ouvertes sur ce compte, sans abonnement ni limite de formule.</p>
          </section>
        </div>
      </div>
    )
  }

  return (
    <div className="general-info-screen fade-in">
      <ScreenHeader title="Abonnement" onBack={onClose} />
      <div className="scroll-area" style={{ paddingBottom: 32 }}>
        {paymentError && <p role="alert" style={{ marginBottom: 14, color: 'var(--danger)', fontWeight: 600 }}>{paymentError}</p>}
        <div className="plans">
          {PLANS.map(plan => {
            const isCurrent = plan.id === currentPlan
            // Sans tarif annuel créé dans Stripe, l'afficher tromperait : c'est le mensuel qui serait débité.
            const isAnnual = billings[plan.id] === 'annual' && !!plan.priceIdAnnual
            return (
              <section key={plan.id} className={`ui-card plan${plan.highlighted ? ' highlighted' : ''}`} aria-label={plan.name}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 28 }}>
                  <h2>{plan.name}</h2>
                  {isCurrent ? <span className="ui-badge tone-success">Actuel</span> : plan.highlighted && <span className="ui-badge tone-primary">Recommandé</span>}
                </div>
                <div className="plan-price">
                  <b>{isAnnual ? Math.round(plan.priceAnnual / 12) : plan.priceMonthly} {plan.currency}</b> par mois
                  {isAnnual && <div>soit {plan.priceAnnual} {plan.currency} par an</div>}
                </div>
                {plan.priceIdAnnual && (
                  <div className="ui-tabs" style={{ margin: '0 0 6px' }}>
                    <button type="button" aria-selected={!isAnnual} onClick={() => { if (isAnnual) toggleBilling(plan.id) }}>Mensuel</button>
                    <button type="button" aria-selected={isAnnual} onClick={() => { if (!isAnnual) toggleBilling(plan.id) }}>Annuel</button>
                  </div>
                )}
                <ul>
                  {plan.features.map(f => <li key={f}><IconCheckCircle size={18} />{f}</li>)}
                  {plan.notIncluded?.map(f => <li key={f} className="off"><IconClose size={18} />{f}</li>)}
                </ul>
                <button type="button" className={`ui-btn${isCurrent ? '' : ' primary'}`} disabled={isCurrent || loading !== null} onClick={() => openStripe(plan.id, { priceId: plan.priceId })}>
                  {loading === plan.id ? 'Redirection…' : isCurrent ? 'Votre formule' : `Passer à ${plan.name}`}
                </button>
              </section>
            )
          })}
        </div>
        <button type="button" className="ui-btn" style={{ width: '100%', marginTop: 18 }} disabled={loading !== null} onClick={() => openStripe('manage', { manage: true })}>
          {loading === 'manage' ? 'Redirection…' : 'Gérer ou résilier mon abonnement'}
        </button>
        <p style={{ marginTop: 12, textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-muted)' }}>Paiement sécurisé par Stripe, résiliable à tout moment.</p>
      </div>
    </div>
  )
}
