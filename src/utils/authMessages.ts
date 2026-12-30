/** Messages de Supabase Auth, en français. */
export function friendlyAuthError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('invalid login credentials'))
    return 'Adresse e-mail ou mot de passe incorrect.'
  if (lower.includes('email not confirmed'))
    return 'Veuillez confirmer votre adresse e-mail avant de vous connecter.'
  if (lower.includes('user already registered'))
    return 'Cette adresse e-mail est déjà utilisée.'
  if (lower.includes('signup is not allowed') || lower.includes('signups not allowed'))
    return 'Les inscriptions ne sont pas autorisées pour le moment.'
  if (lower.includes('rate limit') || lower.includes('too many requests') || lower.includes('for security purposes'))
    return 'Trop de tentatives. Veuillez réessayer dans quelques instants.'
  if (lower.includes('should be different'))
    return 'Choisissez un mot de passe différent de l\'ancien.'
  if (lower.includes('session missing') || lower.includes('session_not_found') || lower.includes('expired'))
    return 'Ce lien n\'est plus valable. Demandez-en un nouveau depuis « Mot de passe oublié ? ».'
  if (lower.includes('fetch') || lower.includes('load failed') || lower.includes('network'))
    return 'Connexion impossible. Vérifiez votre accès à Internet et réessayez.'
  if (lower.includes('password') && lower.includes('at least'))
    return 'Le mot de passe est trop court.'
  return message
}

/** Erreur que Supabase ajoute à l'adresse quand un lien reçu par email est refusé. */
export function emailLinkError(hash: string): string | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  if (!params.has('error') && !params.has('error_code')) return null
  return 'Ce lien a expiré ou a déjà été utilisé. Saisissez votre e-mail puis touchez « Mot de passe oublié ? » pour en recevoir un nouveau.'
}
