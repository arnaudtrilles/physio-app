import type Anthropic from '@anthropic-ai/sdk'

/** Rédaction, bilans, extraction. */
export const DEFAULT_MODEL = 'claude-sonnet-5-6'
/** Reformulations courtes de dictée. */
export const FAST_MODEL = 'claude-haiku-5-5'
/** Modèle précédent : prend le relais si l'un des deux autres refuse la demande. */
export const FALLBACK_MODEL = 'claude-sonnet-4-6'

/** Ces modèles réfléchissent avant de répondre, et cette réflexion compte dans max_tokens. */
const THINKING_ROOM = 8_192

/** Une app restée ouverte peut encore envoyer un ancien identifiant. */
export function pickModel(preferred?: string): string {
  return preferred && /haiku|flash/.test(preferred) && !preferred.startsWith('gemini-2.5') && preferred !== 'gemini-3-flash'
    ? FAST_MODEL : DEFAULT_MODEL
}

type Request = Pick<Anthropic.MessageCreateParamsNonStreaming, 'system' | 'messages'> & { outputTokens: number }

const params = (model: string, { outputTokens, ...request }: Request): Anthropic.MessageCreateParamsNonStreaming =>
  model === FALLBACK_MODEL
    ? { ...request, model, max_tokens: outputTokens, temperature: 0 }
    // Pas de température : ces modèles la refusent (erreur 400).
    : { ...request, model, max_tokens: outputTokens + THINKING_ROOM, output_config: { effort: model === FAST_MODEL ? 'low' : 'medium' } }

/** Appelle le modèle, puis le précédent s'il est indisponible pour ce compte ou décline la demande. */
export async function createMessage(client: Anthropic, model: string, request: Request, options: Anthropic.RequestOptions): Promise<Anthropic.Message> {
  try {
    const response = await client.messages.create(params(model, request), options)
    if (response.stop_reason !== 'refusal') return response
    console.warn(`[claude] ${model} a décliné la demande, reprise avec ${FALLBACK_MODEL}`)
  } catch (e) {
    const status = (e as { status?: number })?.status
    if (status !== 400 && status !== 404) throw e
    console.warn(`[claude] ${model} indisponible (${status}), reprise avec ${FALLBACK_MODEL}`)
  }
  return client.messages.create(params(FALLBACK_MODEL, request), options)
}
