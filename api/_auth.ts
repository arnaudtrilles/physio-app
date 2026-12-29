import type { VercelRequest } from '@vercel/node'
import { createClient } from '@supabase/supabase-js'

export type AuthResult =
  | { ok: true; userId: string; email: string | null }
  | { ok: false; status: 401 | 503; error: string }

const CACHE_MS = 60_000
const MAX_CACHED = 500
const verified = new Map<string, { userId: string; email: string | null; until: number }>()

/**
 * Vérifie le jeton auprès de Supabase : seul un praticien connecté peut utiliser
 * les endpoints. Le résultat est gardé une minute pour ne pas ralentir la dictée.
 */
export async function requireUser(req: VercelRequest): Promise<AuthResult> {
  const header = req.headers.authorization
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token) return { ok: false, status: 401, error: 'Authentification requise' }

  const now = Date.now()
  const cached = verified.get(token)
  if (cached && cached.until > now) return { ok: true, userId: cached.userId, email: cached.email }

  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
  const anonKey = process.env.SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !anonKey) {
    console.error('[auth] SUPABASE_URL / SUPABASE_ANON_KEY absents')
    return { ok: false, status: 503, error: 'Service momentanément indisponible' }
  }

  const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await client.auth.getUser(token)
  if (error || !data.user) {
    // Panne de Supabase ≠ jeton refusé : le client doit pouvoir réessayer.
    const outage = error !== null && (!error.status || error.status >= 500)
    return outage
      ? { ok: false, status: 503, error: 'Service momentanément indisponible' }
      : { ok: false, status: 401, error: 'Session expirée, reconnectez-vous' }
  }

  if (verified.size >= MAX_CACHED) verified.clear()
  const user = { userId: data.user.id, email: data.user.email ?? null }
  verified.set(token, { ...user, until: now + CACHE_MS })
  return { ok: true, ...user }
}
