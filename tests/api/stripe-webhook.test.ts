import { Readable } from 'node:stream'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeResponse } from './http.js'
import type { VercelRequest } from '@vercel/node'

const h = vi.hoisted(() => ({
  event: {} as unknown,
  seen: new Set<string>(),
  plans: {} as Record<string, string>,
  currentSub: 'sub',
  fail: { read: false, update: false, noTable: false },
}))

vi.mock('stripe', () => ({
  default: class {
    webhooks = { constructEvent: () => h.event }
    subscriptions = { retrieve: vi.fn() }
  },
}))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: (table: string) => table === 'stripe_events'
      ? {
          select: () => ({ eq: (_: string, id: string) => ({ maybeSingle: async () => h.fail.noTable
            ? { data: null, error: { code: 'PGRST205', message: 'table absente' } }
            : h.fail.read
            ? { data: null, error: { message: 'panne' } }
            : { data: h.seen.has(id) ? { id } : null, error: null } }) }),
          insert: async ({ id }: { id: string }) => {
            if (h.fail.noTable) return { error: { code: 'PGRST205', message: 'table absente' } }
            h.seen.add(id)
            return { error: null }
          },
        }
      : {
          update: (u: { plan: string }) => ({ eq: (_: string, id: string) => {
            const apply = (matches: boolean) => async () => {
              if (h.fail.update) return { data: null, error: { message: 'panne' } }
              if (!matches || !(id in h.plans)) return { data: [], error: null }
              h.plans[id] = u.plan
              return { data: [{ id }], error: null }
            }
            return { select: apply(true), eq: (_c: string, sub: string) => ({ select: apply(sub === h.currentSub) }) }
          } }),
        },
  }),
}))

vi.stubEnv('STRIPE_SECRET_KEY', 'sk')
vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co')
vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'role')
const { default: handler, PLAN_BY_PRICE } = await import('../../api/stripe-webhook.js')
const [knownPrice, knownPlan] = Object.entries(PLAN_BY_PRICE).find(([, p]) => p !== 'basique')!

const updated = (id: string, price: string, status = 'active') => ({
  id, type: 'customer.subscription.updated',
  data: { object: { id: 'sub', status, metadata: { userId: 'u1' }, items: { data: [{ price: { id: price } }] } } },
})
const deliver = async (event: unknown) => {
  h.event = event
  const { out, res } = fakeResponse()
  await handler(Object.assign(Readable.from([Buffer.from('{}')]), { method: 'POST', headers: {} }) as unknown as VercelRequest, res)
  return out.statusCode
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  h.seen.clear(); h.plans = { u1: 'basique' }; h.currentSub = 'sub'; h.fail = { read: false, update: false, noTable: false }
})

describe('webhook Stripe', () => {
  it('active le forfait payé, une seule fois', async () => {
    expect(await deliver(updated('e1', knownPrice))).toBe(200)
    expect(h.plans.u1).toBe(knownPlan)
    h.plans.u1 = 'inchangé'
    expect(await deliver(updated('e1', knownPrice))).toBe(200)
    expect(h.plans.u1).toBe('inchangé')
  })

  it('laisse Stripe réessayer après une panne, puis applique le forfait', async () => {
    h.fail.update = true
    expect(await deliver(updated('e1', knownPrice))).toBe(500)
    h.fail.update = false
    expect(await deliver(updated('e1', knownPrice))).toBe(200)
    expect(h.plans.u1).toBe(knownPlan)
  })

  it('active le forfait même si la table stripe_events n\'existe pas', async () => {
    h.fail.noTable = true
    expect(await deliver(updated('e1', knownPrice))).toBe(200)
    expect(h.plans.u1).toBe(knownPlan)
  })

  it('laisse Stripe réessayer si la lecture de stripe_events tombe en panne', async () => {
    h.fail.read = true
    expect(await deliver(updated('e1', knownPrice))).toBe(500)
    expect(h.plans.u1).toBe('basique')
  })

  it('ne rétrograde pas un client sur un tarif inconnu', async () => {
    h.plans.u1 = 'pro'
    expect(await deliver(updated('e1', 'price_inconnu'))).toBe(500)
    expect(h.plans.u1).toBe('pro')
  })

  it('repasse en basique quand l\'abonnement n\'est plus payé', async () => {
    h.plans.u1 = 'pro'
    expect(await deliver(updated('e1', knownPrice, 'canceled'))).toBe(200)
    expect(h.plans.u1).toBe('basique')
  })

  it('garde le forfait quand c\'est un ancien abonnement qui se termine', async () => {
    h.plans.u1 = 'cabinet'; h.currentSub = 'nouveau'
    expect(await deliver(updated('e1', knownPrice, 'canceled'))).toBe(200)
    expect(h.plans.u1).toBe('cabinet')
  })
})
