import type { VercelRequest, VercelResponse } from '@vercel/node'
import Anthropic from '@anthropic-ai/sdk'
import fs from 'node:fs'
import path from 'node:path'
import { rateLimit, getClientIp } from './_ratelimit.js'
import { requireUser } from './_auth.js'
import { GENERIC_ERROR, logError } from './_errors.js'
import { applyCors } from './_cors.js'
import { createMessage, pickModel } from './_models.js'

// 60/min par praticien. Per-user → pas de faux positif sur cabinet partagé / 4G CGNAT.
const RATE_LIMIT_CONFIG = {
  name: 'claude',
  perUser: { max: 60, windowMs: 60_000 },
  perIp: { max: 10, windowMs: 60_000 },
}
// Deux essais doivent tenir sous la limite Vercel de 300 s.
const CLAUDE_TIMEOUT_MS = 135_000

// Au-delà de tout usage réel de l'app : bornes contre un client détourné.
const MAX_PROMPT_CHARS = 400_000
const MAX_DOCUMENTS = 20
const DEFAULT_OUTPUT_TOKENS = 8192
const MAX_OUTPUT_TOKENS = 16_384

// Plan Vercel Pro : maxDuration jusqu'à 300s (transcriptions longues = beaucoup de tokens)
export const config = { maxDuration: 300 }

// ── Dev fallback : lire .env.local directement ───────────────────────────
// `vercel dev` ne propage PAS les variables locales (seulement celles sur Vercel cloud).
// En dev, on lit `.env.local` au premier appel. En prod, ce fichier n'existe pas.
let localEnvFallbackCache: string | null | undefined = undefined
function loadApiKeyFromLocalEnv(): string | null {
  if (localEnvFallbackCache !== undefined) return localEnvFallbackCache
  try {
    const envPath = path.join(process.cwd(), '.env.local')
    if (!fs.existsSync(envPath)) return (localEnvFallbackCache = null)
    const content = fs.readFileSync(envPath, 'utf8')
    const match = content.match(/^ANTHROPIC_API_KEY=(.+)$/m)
    if (!match) return (localEnvFallbackCache = null)
    const raw = match[1].trim()
    // Retire guillemets éventuels
    const cleaned = raw.replace(/^["']|["']$/g, '').trim()
    return (localEnvFallbackCache = cleaned || null)
  } catch (e) {
    console.error('[claude] .env.local read failed:', (e as Error).message)
    return (localEnvFallbackCache = null)
  }
}

// ── Client singleton ─────────────────────────────────────────────────────
let anthropicClient: Anthropic | null = null
function getClient(): Anthropic {
  if (anthropicClient) return anthropicClient
  let apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    const fromFile = loadApiKeyFromLocalEnv()
    if (fromFile) apiKey = fromFile
  }
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY not configured')
  anthropicClient = new Anthropic({ apiKey })
  return anthropicClient
}

// ── Types document côté wire ─────────────────────────────────────────────
interface WireDoc {
  mimeType: string
  data: string // base64 pure (sans préfixe data:)
}

type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'
const IMAGE_MIMES: ReadonlySet<SupportedImageMime> = new Set<SupportedImageMime>([
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
])

// ── Handler ──────────────────────────────────────────────────────────────
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!applyCors(req, res, 'POST, OPTIONS')) return
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const auth = await requireUser(req)
  if (!auth.ok) return res.status(auth.status).json({ error: auth.error })

  const ip = getClientIp(req.headers as Record<string, string | string[] | undefined>)
  const rl = await rateLimit({ config: RATE_LIMIT_CONFIG, userId: auth.userId, ip })
  if (!rl.allowed) {
    const retrySec = Math.max(1, Math.ceil((rl.retryAfterMs ?? 60_000) / 1000))
    res.setHeader('Retry-After', String(retrySec))
    return res.status(429).json({ error: `Trop de requêtes. Réessaie dans ${retrySec}s.` })
  }

  // ── Avancement en direct (une ligne JSON par événement) ─────────────
  // Les en-têtes ne partent qu'au premier événement : une erreur survenue avant
  // garde son vrai code HTTP.
  const push = (line: object) => {
    if (!res.headersSent) {
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' })
    }
    res.write(`${JSON.stringify(line)}\n`)
  }
  const onEvent = (e: Anthropic.MessageStreamEvent) => {
    if (e.type === 'message_start') push({ step: 'read' })
    else if (e.type === 'content_block_start' && e.content_block.type === 'thinking') push({ step: 'prepare' })
    else if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') push({ delta: e.delta.text })
  }
  const reply = (status: number, body: object) => {
    if (!res.headersSent) return res.status(status).json(body)
    push({ ...body, status })
    return res.end()
  }

  try {
    const { systemPrompt, userPrompt, maxOutputTokens, jsonMode, preferredModel, documents, stream } = (req.body ?? {}) as {
      systemPrompt?: string
      userPrompt?: string
      maxOutputTokens?: number
      jsonMode?: boolean
      preferredModel?: string
      documents?: WireDoc[]
      stream?: boolean
    }

    if (typeof userPrompt !== 'string' || !userPrompt || (systemPrompt !== undefined && typeof systemPrompt !== 'string')) {
      return res.status(400).json({ error: 'Requête invalide' })
    }
    if (userPrompt.length + (systemPrompt?.length ?? 0) > MAX_PROMPT_CHARS) {
      return res.status(413).json({ error: 'Texte trop long pour l\'IA' })
    }
    if (Array.isArray(documents) && documents.length > MAX_DOCUMENTS) {
      return res.status(413).json({ error: `Trop de documents (maximum ${MAX_DOCUMENTS})` })
    }
    const outputTokens = typeof maxOutputTokens === 'number' && maxOutputTokens > 0
      ? Math.min(Math.floor(maxOutputTokens) || 1, MAX_OUTPUT_TOKENS)
      : DEFAULT_OUTPUT_TOKENS

    const model = pickModel(preferredModel)

    // ── Construction des content blocks utilisateur ────────────────────
    const userContent: Anthropic.ContentBlockParam[] = []

    if (documents && Array.isArray(documents) && documents.length > 0) {
      for (const doc of documents) {
        if (!doc?.mimeType || !doc?.data) continue
        if (IMAGE_MIMES.has(doc.mimeType as SupportedImageMime)) {
          userContent.push({
            type: 'image',
            source: {
              type: 'base64',
              media_type: doc.mimeType as SupportedImageMime,
              data: doc.data,
            },
          })
        } else if (doc.mimeType === 'application/pdf') {
          userContent.push({
            type: 'document',
            source: {
              type: 'base64',
              media_type: 'application/pdf',
              data: doc.data,
            },
          })
        }
        // autres types ignorés silencieusement (texte, docx, etc.)
      }
      if (userContent.length > 0) {
        userContent.push({
          type: 'text',
          text: 'Les documents ci-dessus sont les pièces jointes du patient (radios, comptes rendus médicaux). Tiens-en compte dans ton analyse.',
        })
      }
    }

    // Texte principal — en JSON mode, on ajoute une consigne stricte
    let finalUserText = userPrompt
    if (jsonMode) {
      finalUserText += '\n\nRéponds UNIQUEMENT avec du JSON valide, sans markdown, sans préambule, sans commentaires.'
    }
    userContent.push({ type: 'text', text: finalUserText })

    // ── System prompt avec prompt caching ─────────────────────────────
    // cache_control: ephemeral → mis en cache 5 min, -90% sur les tokens
    // d'input répétés. Les system prompts de cette app font souvent >1000 tokens
    // (ex: EPAULE_SCHEMA) donc largement au-dessus du seuil de caching.
    const systemBlocks: Anthropic.TextBlockParam[] | undefined = systemPrompt
      ? [{ type: 'text', text: systemPrompt, cache_control: { type: 'ephemeral' } }]
      : undefined

    // ── Messages ──────────────────────────────────────────────────────
    // Note : pas de prefill assistant — certains modèles Claude 4.6+ le refusent
    // ("This model does not support assistant message prefill"). La consigne JSON
    // est déjà injectée dans finalUserText ci-dessus ; les parseurs côté client
    // utilisent /\{[\s\S]*\}/ donc tolèrent un éventuel fencing markdown.
    const messages: Anthropic.MessageParam[] = [
      { role: 'user', content: userContent },
    ]

    const client = getClient()

    let response: Anthropic.Message
    try {
      response = await createMessage(client, model, { outputTokens, system: systemBlocks, messages }, { timeout: CLAUDE_TIMEOUT_MS, maxRetries: 1 }, stream === true ? onEvent : undefined)
    } catch (e: unknown) {
      logError('claude', e)
      const status = (e as { status?: number })?.status
      // Clé serveur refusée : ce n'est pas la session du praticien qui est en cause.
      if (status === 401 || status === 403) return reply(502, { error: 'Service IA mal configuré' })
      if (status === 429) return reply(429, { error: 'Service IA très sollicité. Réessayez dans une minute.' })
      if (status === 529 || status === 503) return reply(503, { error: 'Service IA surchargé. Réessayez dans un instant.' })
      if (status === 400 || status === 413) return reply(400, { error: 'Demande refusée par le service IA (document illisible ou trop volumineux ?)' })
      throw e
    }

    // Récupère le premier bloc texte
    const textBlock = response.content.find(b => b.type === 'text')
    const result = textBlock && textBlock.type === 'text' ? textBlock.text : ''

    // Un document coupé en pleine phrase passerait pour complet.
    if (response.stop_reason === 'max_tokens') {
      return reply(422, { error: 'La réponse était trop longue et a été coupée. Réessayez avec un texte plus court.' })
    }

    if (response.stop_reason === 'refusal') {
      return reply(422, { error: 'L\'IA n\'a pas pu traiter ce texte. Reformulez-le ou rédigez cette partie à la main.' })
    }

    if (!result) {
      return reply(503, { error: 'Réponse vide de l\'IA. Réessayez.' })
    }

    return reply(200, {
      result,
      model: response.model,
      endpoint: 'anthropic',
      usage: {
        input: response.usage.input_tokens,
        output: response.usage.output_tokens,
        cacheRead: response.usage.cache_read_input_tokens ?? 0,
        cacheCreated: response.usage.cache_creation_input_tokens ?? 0,
      },
    })
  } catch (err: unknown) {
    logError('claude', err)
    return reply(500, { error: GENERIC_ERROR })
  }
}
