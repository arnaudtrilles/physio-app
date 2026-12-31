import type { VercelRequest, VercelResponse } from '@vercel/node'
import Anthropic from '@anthropic-ai/sdk'
import fs from 'node:fs'
import path from 'node:path'
import { rateLimit, getClientIp } from './_ratelimit.js'
import { requireUser } from './_auth.js'
import { GENERIC_ERROR, logError } from './_errors.js'
import { applyCors } from './_cors.js'

// 60/min par praticien. Per-user → pas de faux positif sur cabinet partagé / 4G CGNAT.
const RATE_LIMIT_CONFIG = {
  name: 'claude',
  perUser: { max: 60, windowMs: 60_000 },
  perIp: { max: 10, windowMs: 60_000 },
}
// Timeout global : 120s (modèles lents comme Opus peuvent prendre du temps)
const CLAUDE_TIMEOUT_MS = 120_000

// Au-delà de tout usage réel de l'app : bornes contre un client détourné.
const MAX_PROMPT_CHARS = 400_000
const MAX_DOCUMENTS = 20
const DEFAULT_OUTPUT_TOKENS = 8192
const MAX_OUTPUT_TOKENS = 16_384

// Plan Vercel Pro : maxDuration jusqu'à 300s (transcriptions longues = beaucoup de tokens)
export const config = { maxDuration: 300 }

// ── Modèles ───────────────────────────────────────────────────────────────
const DEFAULT_MODEL = 'claude-sonnet-4-6'
const HAIKU_MODEL = 'claude-haiku-4-5-20251001'
const OPUS_MODEL = 'claude-opus-4-7'

// Remap des anciens IDs Gemini vers Claude (pour compat rétro pendant la migration)
const LEGACY_REMAP: Record<string, string> = {
  'gemini-3.1-pro-preview': DEFAULT_MODEL,
  'gemini-3-flash': DEFAULT_MODEL,
  'gemini-2.5-pro': DEFAULT_MODEL,
  'gemini-2.5-flash': DEFAULT_MODEL,
  'gemini-2.5-flash-preview-04-17': DEFAULT_MODEL,
  'gemini-2.0-flash': HAIKU_MODEL, // flash → haiku (rapide/léger)
  'gemini-1.5-pro': DEFAULT_MODEL,
  'gemini-1.5-flash': HAIKU_MODEL,
}

const ALLOWED_MODELS = new Set([DEFAULT_MODEL, HAIKU_MODEL, OPUS_MODEL])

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

  try {
    const { systemPrompt, userPrompt, maxOutputTokens, jsonMode, preferredModel, documents, temperature } = (req.body ?? {}) as {
      systemPrompt?: string
      userPrompt?: string
      maxOutputTokens?: number
      jsonMode?: boolean
      preferredModel?: string
      documents?: WireDoc[]
      temperature?: number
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

    // Température : défaut 0 (déterminisme — bilans cliniques, pas de créativité).
    // Le client peut passer une autre valeur si besoin (ex: brainstorm). On clampe
    // dans [0, 1] (Anthropic accepte aussi >1 mais on protège du non-sens).
    const sanitizedTemperature = (() => {
      if (typeof temperature !== 'number' || !Number.isFinite(temperature)) return 0
      return Math.max(0, Math.min(1, temperature))
    })()

    // Sélection du modèle
    let model = DEFAULT_MODEL
    if (preferredModel) {
      const remapped = LEGACY_REMAP[preferredModel] ?? preferredModel
      model = ALLOWED_MODELS.has(remapped) ? remapped : DEFAULT_MODEL
    }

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
      response = await client.messages.create({
        model,
        max_tokens: outputTokens,
        temperature: sanitizedTemperature,
        system: systemBlocks,
        messages,
      }, { timeout: CLAUDE_TIMEOUT_MS, maxRetries: 1 })
    } catch (e: unknown) {
      logError('claude', e)
      const status = (e as { status?: number })?.status
      // Clé serveur refusée : ce n'est pas la session du praticien qui est en cause.
      if (status === 401 || status === 403) return res.status(502).json({ error: 'Service IA mal configuré' })
      if (status === 429) return res.status(429).json({ error: 'Service IA très sollicité. Réessayez dans une minute.' })
      if (status === 529 || status === 503) return res.status(503).json({ error: 'Service IA surchargé. Réessayez dans un instant.' })
      if (status === 400 || status === 413) return res.status(400).json({ error: 'Demande refusée par le service IA (document illisible ou trop volumineux ?)' })
      throw e
    }

    // Récupère le premier bloc texte
    const textBlock = response.content.find(b => b.type === 'text')
    const result = textBlock && textBlock.type === 'text' ? textBlock.text : ''

    // Un document coupé en pleine phrase passerait pour complet.
    if (response.stop_reason === 'max_tokens') {
      return res.status(422).json({ error: 'La réponse était trop longue et a été coupée. Réessayez avec un texte plus court.' })
    }

    if (!result) {
      return res.status(503).json({ error: 'Réponse vide de l\'IA. Réessayez.' })
    }

    return res.status(200).json({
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
    return res.status(500).json({ error: GENERIC_ERROR })
  }
}
