import { describe, expect, it } from 'vitest'
import { applyCors } from '../../api/_cors.js'
import { getClientIp } from '../../api/_ratelimit.js'
import { fakeRequest, fakeResponse } from './http.js'

describe('getClientIp', () => {
  it('ignore une adresse forgée par le client', () => {
    expect(getClientIp({ 'x-vercel-forwarded-for': '9.9.9.9', 'x-forwarded-for': '1.1.1.1, 9.9.9.9' })).toBe('9.9.9.9')
    expect(getClientIp({ 'x-forwarded-for': '1.1.1.1, 9.9.9.9' })).toBe('9.9.9.9')
  })
})

describe('applyCors', () => {
  const allowed = (origin: string) => applyCors(fakeRequest({ headers: { origin } }), fakeResponse().res, 'POST')
  it('accepte l\'app et ses aperçus, refuse les autres sites Vercel', () => {
    expect(allowed('https://physio-app-version-finale.vercel.app')).toBe(true)
    expect(allowed('https://physio-app-version-finale-abc123-equipe.vercel.app')).toBe(true)
    expect(allowed('https://pirate.vercel.app')).toBe(false)
    expect(allowed('https://physio-app-version-finale.vercel.app.pirate.com')).toBe(false)
  })
})
