import type { VercelRequest, VercelResponse } from '@vercel/node'

export function fakeResponse() {
  const out = { statusCode: 0, body: undefined as unknown }
  const lines: string[] = []
  const res = {
    headersSent: false,
    setHeader: () => res,
    writeHead: (code: number) => { out.statusCode = code; res.headersSent = true; return res },
    write: (line: string) => { lines.push(line); return true },
    status: (code: number) => { out.statusCode = code; return res },
    json: (body: unknown) => { out.body = body; return res },
    end: () => res,
  }
  return { out, lines, res: res as unknown as VercelResponse }
}

export const fakeRequest = (over: Record<string, unknown>): VercelRequest =>
  ({ method: 'POST', headers: {}, query: {}, body: {}, ...over }) as unknown as VercelRequest
