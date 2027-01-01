import type Anthropic from '@anthropic-ai/sdk'

/** Rédaction, bilans, extraction. */
export const DEFAULT_MODEL = 'claude-sonnet-5-6'
/** Reformulations courtes de dictée. */
export const FAST_MODEL = 'claude-haiku-5-5'
/** Même génération : prend le relais si l'un des deux autres refuse la demande. */
export const FALLBACK_MODEL = 'claude-sonnet-5-5'

/** Les modèles de rédaction réfléchissent avant de répondre, et cette réflexion compte dans max_tokens. */
const THINKING_ROOM = 8_192

/** Une app restée ouverte peut encore envoyer un ancien identifiant. */
export function pickModel(preferred?: string): string {
  return preferred && /haiku|flash/.test(preferred) && !preferred.startsWith('gemini-2.5') && preferred !== 'gemini-3-flash'
    ? FAST_MODEL : DEFAULT_MODEL
}

type Request = Pick<Anthropic.MessageCreateParamsNonStreaming, 'system' | 'messages'> & { outputTokens: number }

const params = (model: string, { outputTokens, ...request }: Request): Anthropic.MessageCreateParamsNonStreaming =>
  // Pas de température : ces modèles la refusent (erreur 400).
  // Mise au propre d'une dictée : le praticien attend, et il n'y a rien à raisonner.
  (model === FAST_MODEL
    ? { ...request, model, max_tokens: outputTokens, thinking: { type: 'disabled' }, output_config: { effort: 'low' } }
    : { ...request, model, max_tokens: outputTokens + THINKING_ROOM, output_config: { effort: 'medium' } })

/** Appelle le modèle, puis celui de secours s'il est indisponible pour ce compte ou décline la demande. */
export async function createMessage(
  client: Anthropic, model: string, request: Request, options: Anthropic.RequestOptions, onEvent?: (event: Anthropic.MessageStreamEvent) => void,
): Promise<Anthropic.Message> {
  const send = (m: string): Promise<Anthropic.Message> => (onEvent
    ? client.messages.stream(params(m, request), options).on('streamEvent', onEvent).finalMessage()
    : client.messages.create(params(m, request), options))
  try {
    const response = await send(model)
    if (response.stop_reason !== 'refusal') return response
    console.warn(`[claude] ${model} a décliné la demande, reprise avec ${FALLBACK_MODEL}`)
  } catch (e) {
    const status = (e as { status?: number })?.status
    if (status !== 400 && status !== 404) throw e
    console.warn(`[claude] ${model} indisponible (${status}), reprise avec ${FALLBACK_MODEL}`)
  }
  return send(FALLBACK_MODEL)
}
