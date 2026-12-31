/**
 * Supabase en mémoire, pour tester la synchro de bout en bout. Reproduit ce qui
 * a déjà causé des bugs : ids attribués par la base, jsonb aux clés réordonnées,
 * dates renvoyées en « +00:00 », colonnes obligatoires, erreurs renvoyées et non levées.
 */
type Row = Record<string, unknown>
type Result = { data: unknown; error: { message: string } | null }

const TIMESTAMPS = ['created_at', 'updated_at', 'closed_at', 'added_at', 'first_seen_at', 'last_seen_at']
const WITH_CREATED_AT = new Set(['objectifs', 'letters', 'letter_audit', 'ai_call_audit', 'prescriptions', 'bilans', 'notes_seance', 'bilans_intermediaires'])
const WITH_PATIENT = new Set(['bilans', 'bilans_intermediaires', 'notes_seance', 'objectifs', 'prescriptions', 'closed_treatments', 'letters', 'patient_documents'])
const UUID_TABLES = new Set(['patients', 'patient_documents'])

function reorder(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reorder)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).reverse().map(([k, v]) => [k, reorder(v)]))
  }
  return value
}

export class FakeSupabase {
  tables = new Map<string, Row[]>()
  offline = false
  /** Prochaines opérations à faire échouer, ex. « insert:bilans ». */
  failures: string[] = []
  /** Opérations d'écriture reçues, ex. « update:bilans ». */
  writes: string[] = []
  private nextId = 1000

  constructor(...userIds: string[]) {
    this.tables.set('practitioners', userIds.map(id => ({ id, nom: '', prenom: '', profession: 'Kinésithérapeute' })))
  }

  rows(table: string): Row[] {
    if (!this.tables.has(table)) this.tables.set(table, [])
    return this.tables.get(table)!
  }

  from(table: string) { return new Query(this, table) }

  /** Fichiers supprimés du stockage. */
  removedFiles: string[] = []
  storage = {
    from: () => ({
      remove: async (paths: string[]) => {
        if (this.offline || this.failures.includes('remove:files')) return { data: null, error: { message: 'Failed to fetch' } }
        this.removedFiles.push(...paths)
        return { data: [], error: null }
      },
    }),
  }

  store(table: string, row: Row): Row {
    const clean = reorder(JSON.parse(JSON.stringify(row))) as Row
    for (const col of TIMESTAMPS) {
      if (typeof clean[col] === 'string') clean[col] = (clean[col] as string).replace('Z', '+00:00')
    }
    if (clean.id === undefined) clean.id = UUID_TABLES.has(table) ? `uuid-${this.nextId++}` : this.nextId++
    if (WITH_CREATED_AT.has(table) && !('created_at' in clean)) clean.created_at = new Date().toISOString().replace('Z', '+00:00')
    return clean
  }

  invalid(table: string, row: Row): string | null {
    if (WITH_PATIENT.has(table) && !row.patient_id) return 'null value in column "patient_id"'
    if (WITH_CREATED_AT.has(table) && row.created_at === null) return 'null value in column "created_at"'
    return null
  }
}

class Query implements PromiseLike<Result> {
  private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select'
  private payload: Row[] = []
  private conflict: string[] = []
  private filters: Array<(r: Row) => boolean> = []
  private slice: [number, number] = [0, Infinity]
  private one = false
  private readonly db: FakeSupabase
  private readonly table: string

  constructor(db: FakeSupabase, table: string) {
    this.db = db
    this.table = table
  }

  select() { return this }
  insert(rows: Row | Row[]) { this.op = 'insert'; this.payload = [rows].flat(); return this }
  update(row: Row) { this.op = 'update'; this.payload = [row]; return this }
  upsert(rows: Row[], opts: { onConflict: string }) {
    this.op = 'upsert'; this.payload = rows; this.conflict = opts.onConflict.split(','); return this
  }
  delete() { this.op = 'delete'; return this }
  eq(col: string, v: unknown) { this.filters.push(r => r[col] === v); return this }
  is(col: string, v: unknown) { this.filters.push(r => (r[col] ?? null) === v); return this }
  in(col: string, vs: unknown[]) { this.filters.push(r => vs.includes(r[col])); return this }
  order() { return this }
  range(from: number, to: number) { this.slice = [from, to + 1]; return this }
  limit(n: number) { this.slice = [0, n]; return this }
  single() { this.one = true; return this }

  then<A, B>(ok?: ((r: Result) => A | PromiseLike<A>) | null, ko?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve().then(() => this.run()).then(ok, ko)
  }

  private run(): Result {
    const { db, table, op } = this
    const label = `${op}:${table}`
    const fail = (message: string): Result => ({ data: null, error: { message } })
    if (db.offline) return fail('Failed to fetch')
    if (db.failures.includes(label)) {
      db.failures.splice(db.failures.indexOf(label), 1)
      return fail(`échec simulé ${label}`)
    }
    if (op !== 'select') db.writes.push(label)

    const rows = db.rows(table)
    const matching = rows.filter(r => this.filters.every(f => f(r)))
    let result: Row[]
    if (op === 'insert' || op === 'upsert') {
      const invalid = this.payload.map(r => db.invalid(table, r)).find(Boolean)
      if (invalid) return fail(invalid)
      result = this.payload.map(row => {
        const next = db.store(table, row)
        const at = op === 'upsert' ? rows.findIndex(r => this.conflict.every(c => r[c] === next[c])) : -1
        if (at >= 0) rows[at] = { ...rows[at], ...next }
        else rows.push(next)
        return next
      })
    } else if (op === 'update') {
      result = matching.map(r => Object.assign(r, db.store(table, { ...this.payload[0], id: r.id })))
    } else if (op === 'delete') {
      db.tables.set(table, rows.filter(r => !matching.includes(r)))
      if (table === 'patients') {
        const gone = new Set(matching.map(r => r.id))
        for (const child of WITH_PATIENT) db.tables.set(child, db.rows(child).filter(r => !gone.has(r.patient_id)))
      }
      result = matching
    } else {
      result = matching.slice(...this.slice)
    }
    const data = JSON.parse(JSON.stringify(result)) as Row[]
    if (!this.one) return { data, error: null }
    return data.length === 1 ? { data: data[0], error: null } : fail('JSON object requested, multiple (or no) rows returned')
  }
}
