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
    expect(create.mock.calls[0][0].max_tokens).toBe(16_384 + 8_192)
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

  it('n\'envoie pas aux modèles actuels les réglages qu\'ils refusent', async () => {
    await call({ userPrompt: 'x', temperature: 0.2 })
    await call({ userPrompt: 'x', preferredModel: 'claude-haiku-4-5-20251001' })
    const [[a], [b]] = create.mock.calls
    expect([a.model, a.output_config.effort, b.model, b.output_config.effort]).toEqual(['claude-sonnet-5-6', 'medium', 'claude-haiku-5-5', 'low'])
    for (const p of [a, b]) for (const k of ['temperature', 'top_p', 'top_k', 'thinking']) expect(p).not.toHaveProperty(k)
  })

  it('n\'appelle jamais un ancien modèle, même si l\'app ou un vieil onglet le demande', async () => {
    create.mockRejectedValue(Object.assign(new Error('model'), { status: 404 }))
    for (const preferredModel of [undefined, 'claude-sonnet-4-6', 'claude-opus-4-5', 'claude-haiku-4-5-20251001', 'gemini-2.5-flash', 'gemini-3-flash']) await call({ userPrompt: 'x', preferredModel })
    for (const [p] of create.mock.calls) expect(p.model).toMatch(/^claude-(sonnet|haiku)-5-[56]$/)
  })

  it('reprend avec le modèle de secours si le nouveau est indisponible ou décline', async () => {
    create.mockRejectedValueOnce(Object.assign(new Error('model'), { status: 404 }))
    expect((await call({ userPrompt: 'x' })).statusCode).toBe(200)
    create.mockResolvedValueOnce({ content: [], usage: {}, model: 'm', stop_reason: 'refusal' })
    expect((await call({ userPrompt: 'x' })).statusCode).toBe(200)
    expect(create.mock.calls.map(c => c[0].model)).toEqual(['claude-sonnet-5-6', 'claude-sonnet-5-5', 'claude-sonnet-5-6', 'claude-sonnet-5-5'])
  })

  it('ne relance pas l\'autre modèle quand le service est saturé', async () => {
    create.mockRejectedValue(Object.assign(new Error('busy'), { status: 529 }))
    expect((await call({ userPrompt: 'x' })).statusCode).toBe(503)
    expect(create).toHaveBeenCalledTimes(1)
  })
})
