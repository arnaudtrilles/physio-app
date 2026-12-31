export type Plan = 'basique' | 'pro' | 'cabinet'

// Les deux développeurs : tout est ouvert, sans abonnement. Le serveur garde sa
// propre liste (api/admin-stats.ts), à tenir à jour en même temps.
const DEVELOPER_EMAILS = new Set(['elkamelelyes@gmail.com', 'arnaud.trilles@gmail.com'])

export const isDeveloper = (email: string | null | undefined): boolean =>
  !!email && DEVELOPER_EMAILS.has(email.toLowerCase().trim())

// Fonctionnalités réservées aux plans supérieurs
const PRO_FEATURES = new Set([
  'bilans_intermediaires',
  'objectifs_smart',
  'lettres_medecins',
  'evolution_ia',
  'fiche_exercices',
  'bilan_sortie',
])

export function canAccess(feature: string, plan: Plan | undefined, email?: string): boolean {
  if (isDeveloper(email)) return true
  if (!PRO_FEATURES.has(feature)) return true // basique par défaut
  return plan === 'pro' || plan === 'cabinet'
}

export function requiresPro(feature: string): boolean {
  return PRO_FEATURES.has(feature)
}
