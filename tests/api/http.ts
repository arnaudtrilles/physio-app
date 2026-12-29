import type { VercelRequest, VercelResponse } from '@vercel/node'

export function fakeResponse() {
  const out = { statusCode: 0, body: undefined as unknown }
  const res = {
    setHeader: () => res,
    status: (code: number) => { out.statusCode = code; return res },
    json: (body: unknown) => { out.body = body; return res },
    end: () => res,
  }
  return { out, res: res as unknown as VercelResponse }
}

export const fakeRequest = (over: Record<string, unknown>): VercelRequest =>
  ({ method: 'POST', headers: {}, query: {}, body: {}, ...over }) as unknown as VercelRequest
