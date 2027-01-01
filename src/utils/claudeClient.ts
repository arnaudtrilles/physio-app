import { authHeaders } from './apiAuth'
import type { BilanDocument } from '../types'
import { startActivity, STEP_PREPARE, STEP_READ, writingStep } from './aiActivity'

export class ClaudeAuthError extends Error {
  constructor() { super('auth') }
}

export class ClaudeTimeoutError extends Error {
  constructor() { super('timeout') }
}

// 290s — légèrement sous la limite Vercel Pro Node serverless de 300s.
// Couvre les transcriptions longues (ex: bilan vocal séance 45 min) sans
// abandonner avant que la fonction serverless n'ait eu le temps de répondre.
const CLIENT_TIMEOUT_MS = 290_000

export interface ClaudeUsage {
  input: number
  output: number
  cacheRead: number
  cacheCreated: number
}

export interface CallOptions {
  /** Modèle qui a réellement répondu, pour le journal d'audit. */
  onModel?: (model: string) => void
  /** Nom de la tâche montré à l'écran pendant la génération. Sans lui, rien ne s'affiche. */
  task?: string
}

/**
 * Appelle l'API Claude via le proxy serverless /api/claude.
 * La clé API reste côté serveur (env var ANTHROPIC_API_KEY).
 *
 * Le premier paramètre `_apiKey` est conservé dans la signature pour
 * rétro-compatibilité avec callClaudeSecure. Il n'est pas utilisé côté client.
 */
export async function callClaude(
  _apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  maxOutputTokens: number,
  jsonMode = false,
  preferredModel?: string,
  documents?: BilanDocument[],
  options: CallOptions = {},
): Promise<string> {
  const activity = options.task ? startActivity(options.task) : undefined
  try {
    return await request({ systemPrompt, userPrompt, maxOutputTokens, jsonMode, preferredModel, documents }, options, activity?.step)
  } finally {
    activity?.end()
  }
}

interface ClaudeReply { result?: string; model?: string; usage?: ClaudeUsage; error?: string; status?: number }

/** Suit le flux du serveur ligne par ligne ; la dernière porte la réponse complète ou l'erreur. */
async function readStream(res: Response, onStep?: (step: string) => void): Promise<ClaudeReply> {
  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = '', text = '', last: ClaudeReply = { status: 500, error: 'Connexion interrompue. Réessayez.' }
  for (;;) {
    const { done, value } = await reader.read()
    buffer += decoder.decode(value, { stream: !done })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (!line) continue
      const event = JSON.parse(line) as ClaudeReply & { step?: 'read' | 'prepare'; delta?: string }
      if (event.status) last = event
      else if (event.step) { text = ''; onStep?.(event.step === 'prepare' ? STEP_PREPARE : STEP_READ) }
      else if (event.delta) { text += event.delta; onStep?.(writingStep(text)) }
    }
    if (done) return last
  }
}

interface Payload {
  systemPrompt: string; userPrompt: string; maxOutputTokens: number; jsonMode: boolean; preferredModel?: string; documents?: BilanDocument[]
}

async function request({ documents, ...payload }: Payload, { onModel }: CallOptions, onStep?: (step: string) => void): Promise<string> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS)

  let status: number, data: ClaudeReply
  try {
    const auth = await authHeaders()
    const res = await fetch('/api/claude', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth },
      body: JSON.stringify({ ...payload, stream: true, documents: documents?.map(d => ({ mimeType: d.mimeType, data: d.data })) }),
      signal: controller.signal,
    })
    if (res.headers.get('content-type')?.includes('ndjson')) {
      data = await readStream(res, onStep)
      status = data.status ?? 200
    } else {
      status = res.status
      const body = await res.text()
      try { data = JSON.parse(body) } catch { data = { error: body || 'Réponse illisible.' }; if (res.ok) status = 502 }
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new ClaudeTimeoutError()
    throw new Error(`Erreur réseau : ${(e as Error).message}`)
  } finally {
    clearTimeout(timeoutId)
  }

  if (status === 401 || status === 403) throw new ClaudeAuthError()
  if (status >= 400) throw new Error(`API ${status} : ${(data.error ?? 'Erreur').slice(0, 500)}`)

  if (typeof data.result !== 'string' || data.result.length === 0) {
    throw new Error('Réponse vide reçue de l\'IA. Réessayez.')
  }

  if (data.usage) {
    const { input, output, cacheRead, cacheCreated } = data.usage
    console.log(
      `[Claude] ${data.model ?? '?'} | in: ${input} (cache hit: ${cacheRead}, created: ${cacheCreated}) | out: ${output}`,
    )
  } else {
    console.log(`[Claude] Modèle : ${data.model ?? 'inconnu'}`)
  }

  if (data.model) onModel?.(data.model)
  return data.result
}
