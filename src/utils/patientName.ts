/**
 * Mise en forme des noms de patients.
 *
 * L'ancienne règle (`/\b\w/`) ignorait les lettres accentuées : « Hélène »
 * devenait « HéLèNe ». Les noms déjà déformés (en local comme dans le cloud)
 * sont réparés à la lecture, d'où `repairCase`.
 */

const LETTER_THEN_CAPITAL = /(?<accented>[À-ÖØ-öø-ɏ])(?<capital>[A-Z])/g

/** « HéLèNe » → « Hélène ». Les mots tout en capitales (NOM) sont laissés intacts. */
export function repairCase(text: string): string {
  return text.replace(/[^\s\-'’|]+/g, word =>
    /\p{Ll}/u.test(word)
      ? word.replace(LETTER_THEN_CAPITAL, (_m, accented: string, capital: string) => accented + capital.toLowerCase())
      : word)
}

/** Majuscule à chaque mot, accents compris. Sans trim : utilisable pendant la saisie. */
export function capitalizeWords(text: string): string {
  return repairCase(text)
    .replace(/(^|[^\p{L}\p{M}\p{N}_])(\p{Ll})/gu, (_m, before: string, letter: string) => before + letter.toUpperCase())
}

export function formatPrenom(prenom: string): string {
  return capitalizeWords(prenom.trim())
}

export function formatNom(nom: string): string {
  return nom.trim().toUpperCase()
}

/** Répare `prenom` et `patientKey` ; renvoie la même référence si rien ne change. */
export function repairRecordNames<T extends { prenom?: string; patientKey?: string }>(records: T[]): T[] {
  let changed = false
  const next = records.map(r => {
    const prenom = r.prenom === undefined ? undefined : repairCase(r.prenom)
    const patientKey = r.patientKey === undefined ? undefined : repairCase(r.patientKey)
    if (prenom === r.prenom && patientKey === r.patientKey) return r
    changed = true
    return {
      ...r,
      ...(prenom !== undefined ? { prenom } : {}),
      ...(patientKey !== undefined ? { patientKey } : {}),
    }
  })
  return changed ? next : records
}

/** Même réparation sur un registre indexé par clé patient. */
export function repairKeyedNames<T>(registry: Record<string, T>): Record<string, T> {
  const keys = Object.keys(registry)
  if (keys.every(k => repairCase(k) === k)) return registry
  return Object.fromEntries(keys.map(k => [repairCase(k), registry[k]]))
}
