/** Détail dans les journaux du serveur, message neutre au client. */
export function logError(scope: string, err: unknown): void {
  console.error(`[${scope}]`, err instanceof Error ? err.message : err)
}

export const GENERIC_ERROR = 'Une erreur est survenue. Réessayez dans un instant.'
