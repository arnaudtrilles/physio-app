import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeRequest, fakeResponse } from './http.js'

const { getUser, create, stream } = vi.hoisted(() => ({ getUser: vi.fn(), create: vi.fn(), stream: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { getUser } }) }))
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create, stream } } }))

vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
vi.stubEnv('SUPABASE_ANON_KEY', 'anon')
vi.stubEnv('ANTHROPIC_API_KEY', 'cle-de-test')
const { default: handler } = await import('../../api/claude.js')

let n = 0
const call = async (body: unknown, token: string | null = `jeton-${n++}`) => {
  const { out, lines, res } = fakeResponse()
  await handler(fakeRequest({ body, headers: token ? { authorization: `Bearer ${token}` } : {} }), res)
  return { ...out, lines }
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
    for (const p of [a, b]) for (const k of ['temperature', 'top_p', 'top_k']) expect(p).not.toHaveProperty(k)
    // Sonnet refuse qu'on coupe sa réflexion ; Haiku l'accepte, et la dictée arrive plus vite.
    expect(a).not.toHaveProperty('thinking')
    expect(b.thinking).toEqual({ type: 'disabled' })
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

  // Faux flux : rejoue des événements puis rend le message final (ou l'erreur).
  const fakeStream = (events: object[], end: object | Error) => {
    const on = { on: (_: string, cb: (e: object) => void) => { events.forEach(cb); return on }, finalMessage: () => (end instanceof Error ? Promise.reject(end) : Promise.resolve(end)) }
    return on
  }
  const START = { type: 'message_start' }
  const THINK = { type: 'content_block_start', content_block: { type: 'thinking' } }
  const text = (t: string) => ({ type: 'content_block_delta', delta: { type: 'text_delta', text: t } })
  const final = (over = {}) => ({ content: [{ type: 'text', text: 'Bonjour' }], usage: {}, model: 'claude-sonnet-5-6', stop_reason: 'end_turn', ...over })

  it('annonce les étapes réelles puis la réponse complète', async () => {
    stream.mockReset().mockReturnValue(fakeStream([START, THINK, text('Bon'), text('jour')], final()))
    const lines = (await call({ userPrompt: 'x', stream: true })).lines.map(l => JSON.parse(l))
    expect(lines.slice(0, 4)).toEqual([{ step: 'read' }, { step: 'prepare' }, { delta: 'Bon' }, { delta: 'jour' }])
    expect(lines[4]).toMatchObject({ status: 200, result: 'Bonjour', model: 'claude-sonnet-5-6' })
  })

  it('en direct, garde le vrai code d\'erreur avant le premier événement et le signale après', async () => {
    stream.mockReset().mockReturnValueOnce(fakeStream([], Object.assign(new Error('busy'), { status: 529 })))
    expect((await call({ userPrompt: 'x', stream: true })).statusCode).toBe(503)
    stream.mockReturnValueOnce(fakeStream([START, text('coup')], final({ stop_reason: 'max_tokens' })))
    const { lines } = await call({ userPrompt: 'x', stream: true })
    expect(JSON.parse(lines[lines.length - 1])).toMatchObject({ status: 422 })
  })
})
