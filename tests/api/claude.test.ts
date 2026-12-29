import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeRequest, fakeResponse } from './http.js'

const { getUser, create } = vi.hoisted(() => ({ getUser: vi.fn(), create: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { getUser } }) }))
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create } } }))

vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
vi.stubEnv('SUPABASE_ANON_KEY', 'anon')
vi.stubEnv('ANTHROPIC_API_KEY', 'cle-de-test')
const { default: handler } = await import('../../api/claude.js')

let n = 0
const call = async (body: unknown, token: string | null = `jeton-${n++}`) => {
  const { out, res } = fakeResponse()
  await handler(fakeRequest({ body, headers: token ? { authorization: `Bearer ${token}` } : {} }), res)
  return out
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  getUser.mockReset().mockResolvedValue({ data: { user: { id: 'u1', email: 'a@b.c' } }, error: null })
  create.mockReset().mockResolvedValue({ content: [{ type: 'text', text: 'ok' }], usage: {}, model: 'm', stop_reason: 'end_turn' })
})

describe('/api/claude', () => {
  it('refuse un visiteur non connecté sans appeler l\'IA', async () => {
    expect((await call({ userPrompt: 'x' }, null)).statusCode).toBe(401)
    expect(create).not.toHaveBeenCalled()
  })

  it('refuse un jeton forgé', async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { status: 403 } })
    expect((await call({ userPrompt: 'x' })).statusCode).toBe(401)
    expect(create).not.toHaveBeenCalled()
  })

  it('ne déconnecte pas le praticien quand Supabase est en panne', async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: { status: 500 } })
    expect((await call({ userPrompt: 'x' })).statusCode).toBe(503)
  })

  it('répond au praticien connecté et plafonne la longueur demandée', async () => {
    const out = await call({ userPrompt: 'x', maxOutputTokens: 999_999 })
    expect(out.statusCode).toBe(200)
    expect(create.mock.calls[0][0].max_tokens).toBe(16_384)
  })

  it('refuse un texte démesuré', async () => {
    expect((await call({ userPrompt: 'x'.repeat(400_001) })).statusCode).toBe(413)
  })

  it('ne renvoie pas le détail technique ni un 401 quand la clé du serveur est refusée', async () => {
    create.mockRejectedValue(Object.assign(new Error('invalid x-api-key sk-secret'), { status: 401 }))
    const out = await call({ userPrompt: 'x' })
    expect(out.statusCode).toBe(502)
    expect(JSON.stringify(out.body)).not.toContain('secret')
  })
})
