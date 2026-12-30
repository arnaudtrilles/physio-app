import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeRequest, fakeResponse } from './http.js'

const PRO = 'price_1TRt27D0F8LY2YWQic53UwNU'
const CABINET = 'price_1TRt28D0F8LY2YWQ1irmWUBU'
const h = vi.hoisted(() => ({
  subs: [] as unknown[],
  checkout: vi.fn<(params: unknown) => Promise<{ url: string }>>(async () => ({ url: 'checkout' })),
  portal: vi.fn<(params: unknown) => Promise<{ url: string }>>(async () => ({ url: 'portail' })),
}))

vi.mock('stripe', () => ({
  default: class {
    customers = { list: async () => ({ data: [{ id: 'cus' }] }) }
    subscriptions = { list: async () => ({ data: h.subs }) }
    checkout = { sessions: { create: h.checkout } }
    billingPortal = { sessions: { create: h.portal } }
  },
}))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) }),
}))
vi.mock('../../api/_auth.js', () => ({ requireUser: async () => ({ ok: true, userId: 'u1', email: 'a@b.ch' }) }))
vi.mock('../../api/_ratelimit.js', () => ({ rateLimit: async () => ({ allowed: true }), getClientIp: () => 'ip' }))

vi.stubEnv('STRIPE_SECRET_KEY', 'sk')
const { default: handler } = await import('../../api/create-checkout-session.js')

const sub = (over: Record<string, unknown> = {}) => ({
  id: 'sub', customer: 'cus', status: 'active', metadata: { userId: 'u1' }, items: { data: [{ id: 'si', price: { id: PRO } }] }, ...over,
})
const call = async (body: Record<string, unknown>) => {
  const { out, res } = fakeResponse()
  const site = 'https://physio-app-version-finale.vercel.app'
  await handler(fakeRequest({ body: { successUrl: `${site}/?payment=success`, cancelUrl: site, ...body } }), res)
  return out
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  h.subs = []; h.checkout.mockClear(); h.portal.mockReset().mockResolvedValue({ url: 'portail' })
})

describe('souscription', () => {
  it('ouvre un paiement pour un premier abonnement', async () => {
    expect(await call({ priceId: PRO })).toEqual({ statusCode: 200, body: { url: 'checkout' } })
  })

  it.each(['active', 'trialing', 'past_due', 'unpaid'])('ne crée jamais un second abonnement (%s)', async status => {
    h.subs = [sub({ status })]
    expect((await call({ priceId: CABINET })).body).toEqual({ url: 'portail' })
    expect(h.checkout).not.toHaveBeenCalled()
    expect(h.portal.mock.calls[0][0]).toMatchObject({ flow_data: { subscription_update_confirm: { items: [{ id: 'si', price: CABINET }] } } })
  })

  it('ouvre l\'espace client simple si le changement de forfait n\'est pas activé', async () => {
    h.subs = [sub()]
    h.portal.mockRejectedValueOnce(new Error('non configuré'))
    expect((await call({ priceId: CABINET })).body).toEqual({ url: 'portail' })
  })

  it('refuse plutôt que de facturer deux fois si le portail est indisponible', async () => {
    h.subs = [sub()]
    h.portal.mockRejectedValue(new Error('non configuré'))
    expect((await call({ priceId: CABINET })).statusCode).toBe(409)
    expect(h.checkout).not.toHaveBeenCalled()
  })

  it('ignore un abonnement terminé ou celui d\'un autre compte', async () => {
    h.subs = [sub({ status: 'canceled' }), sub({ metadata: { userId: 'autre' } })]
    expect((await call({ priceId: PRO })).body).toEqual({ url: 'checkout' })
    expect((await call({ manage: true })).statusCode).toBe(404)
  })
})
