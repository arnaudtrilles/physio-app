/** Identifiants envoyés à /api/claude et inscrits au journal d'audit. À garder identiques à api/_models.ts. */
export const CLAUDE_MODELS = {
  /** Bilans, documents, courriers, extraction de dictée. */
  DEFAULT: 'claude-sonnet-5-6',
  /** Reformulation courte de dictée. */
  VOICE_REFORMULATION: 'claude-haiku-5-5',
} as const
