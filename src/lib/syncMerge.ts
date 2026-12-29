/**
 * Fusion et comparaison d'un store local avec le cloud, enregistrement par
 * enregistrement. Fonctions pures : aucun accès réseau ni stockage.
 *
 * La « référence » (baseline) est l'état du cloud tel que cet appareil l'a vu
 * pour la dernière fois. Elle permet de distinguer ce qui a changé ici, ce qui
 * a changé ailleurs, et une suppression d'un simple retard de synchronisation.
 */

export type Row = Record<string, unknown>
export type CloudId = string | number

/** clé d'enregistrement → empreinte du contenu + id de la ligne cloud */
export type StoreBaseline = Record<string, { h: string; id: CloudId }>

export interface ItemRules<I> {
  /** Identité métier stable, comparable entre appareils (jamais un id local). */
  identity: (item: I) => string
  /** Contenu envoyé au cloud, sans patient_id ni practitioner_id. */
  toRow: (item: I) => Row
  getId: (item: I) => CloudId
  withId: (item: I, id: CloudId) => I
  /**
   * Complète une version cloud avec ce que seul l'appareil possède (fichiers).
   * `legacy` : première synchro depuis que ces champs sont envoyés au cloud.
   */
  enrich?: (cloud: I, local: I, legacy: boolean) => I
}

function cyrb53(text: string, seed: number): string {
  let h1 = 0xdeadbeef ^ seed
  let h2 = 0x41c6ce57 ^ seed
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

const digest = (text: string) => cyrb53(text, 0) + cyrb53(text, 1)

/** Trie les clés (jsonb les réordonne) et ignore null/undefined. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') {
    const source = value as Row
    return Object.fromEntries(
      Object.keys(source).sort()
        .filter(k => source[k] !== null && source[k] !== undefined)
        .map(k => [k, canonical(source[k])]),
    )
  }
  return value
}

// Colonne réécrite par un trigger Postgres : jamais un changement utilisateur.
const VOLATILE_COLUMNS = new Set(['updated_at'])

export function hashRow(row: Row): string {
  const stable = Object.fromEntries(Object.entries(row).filter(([k]) => !VOLATILE_COLUMNS.has(k)))
  return digest(JSON.stringify(canonical(stable)))
}

export interface KeyedItem<I> { key: string; item: I; row: Row; hash: string }

/** Attribue une clé à chaque enregistrement ; les homonymes sont numérotés. */
export function keyItems<I>(items: I[], rules: ItemRules<I>): KeyedItem<I>[] {
  const seen = new Map<string, number>()
  return items.map(item => {
    const base = digest(rules.identity(item))
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    const row = rules.toRow(item)
    return { key: n === 0 ? base : `${base}#${n}`, item, row, hash: hashRow(row) }
  })
}

export function baselineOf<I>(cloudItems: I[], rules: ItemRules<I>): StoreBaseline {
  return Object.fromEntries(
    keyItems(cloudItems, rules).map(({ key, item, hash }) => [key, { h: hash, id: rules.getId(item) }]),
  )
}

/** Clés présentes dans un store, sans calculer les empreintes. */
export function keysOf<I>(items: I[], rules: Pick<ItemRules<I>, 'identity'>): Set<string> {
  const seen = new Map<string, number>()
  return new Set(items.map(item => {
    const base = digest(rules.identity(item))
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    return n === 0 ? base : `${base}#${n}`
  }))
}

/** Doublons stricts (même identité, même contenu) hérités des anciennes synchros. */
function withoutExactDuplicates<I>(items: I[], rules: ItemRules<I>): I[] {
  const seen = new Set<string>()
  return items.filter(item => {
    const id = `${rules.identity(item)}|${hashRow(rules.toRow(item))}`
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
}

/**
 * @param baseline absente à la toute première synchro de cet appareil.
 * @param deletedHere clés supprimées par l'utilisateur sur cet appareil. Une
 *   fiche simplement absente en local (stockage évincé, autre onglet) n'est
 *   jamais interprétée comme une suppression.
 */
export function mergeItems<I>(
  cloudItems: I[], localItems: I[], baseline: StoreBaseline | undefined,
  deletedHere: ReadonlySet<string>, rules: ItemRules<I>,
): I[] {
  const legacy = baseline === undefined
  // Un cloud soudain vide ne doit pas effacer l'appareil.
  const cloudLooksWiped = cloudItems.length === 0 && Object.keys(baseline ?? {}).length > 1
  if (legacy) {
    cloudItems = withoutExactDuplicates(cloudItems, rules)
    localItems = withoutExactDuplicates(localItems, rules)
  }

  const cloud = new Map(keyItems(cloudItems, rules).map(k => [k.key, k]))
  const matched = new Set<string>()
  const merged: I[] = []

  for (const local of keyItems(localItems, rules)) {
    const remote = cloud.get(local.key)
    const base = baseline?.[local.key]
    const takeCloud = (c: KeyedItem<I>) => {
      const enriched = rules.enrich ? rules.enrich(c.item, local.item, legacy) : c.item
      merged.push(rules.withId(enriched, rules.getId(local.item)))
    }

    if (!remote) {
      const deletedElsewhere = base !== undefined && base.h === local.hash && !cloudLooksWiped
      if (!deletedElsewhere) merged.push(local.item)
      continue
    }
    if (legacy || local.hash === remote.hash) {
      matched.add(local.key)
      takeCloud(remote)
    } else if (!base) {
      // Créés séparément sur deux appareils avec la même identité : on garde les deux.
      merged.push(local.item)
    } else {
      matched.add(local.key)
      if (base.h === local.hash) takeCloud(remote)
      else merged.push(local.item)
    }
  }

  for (const [key, remote] of cloud) {
    if (matched.has(key)) continue
    const base = baseline?.[key]
    // Modifiée ailleurs depuis : on la garde plutôt que de perdre ce travail.
    const deletionStands = deletedHere.has(key) && base?.h === remote.hash
    if (!deletionStands) merged.push(remote.item)
  }

  return withUniqueIds(merged, rules)
}

/** Un id cloud peut coïncider avec un id local : deux fiches seraient modifiées ensemble. */
function withUniqueIds<I>(items: I[], rules: ItemRules<I>): I[] {
  const used = new Set<CloudId>()
  let max = 0
  for (const item of items) {
    const id = rules.getId(item)
    if (typeof id === 'number' && id > max) max = id
  }
  return items.map(item => {
    const id = rules.getId(item)
    if (typeof id !== 'number' || !used.has(id)) { used.add(id); return item }
    max += 1
    used.add(max)
    return rules.withId(item, max)
  })
}

export interface StoreDiff<I> {
  inserts: KeyedItem<I>[]
  updates: Array<KeyedItem<I> & { id: CloudId }>
  deletes: Array<{ key: string; id: CloudId }>
}

export function diffItems<I>(items: I[], baseline: StoreBaseline, rules: ItemRules<I>): StoreDiff<I> {
  const inserts: StoreDiff<I>['inserts'] = []
  const updates: StoreDiff<I>['updates'] = []
  const present = new Set<string>()
  for (const keyed of keyItems(items, rules)) {
    present.add(keyed.key)
    const base = baseline[keyed.key]
    if (!base) inserts.push(keyed)
    else if (base.h !== keyed.hash) updates.push({ ...keyed, id: base.id })
  }
  const deletes = Object.entries(baseline)
    .filter(([key]) => !present.has(key))
    .map(([key, { id }]) => ({ key, id }))
  return { inserts, updates, deletes }
}
