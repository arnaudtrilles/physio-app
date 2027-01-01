/**
 * Remplace la dictée brute par sa version mise au propre, là où elle se trouve encore
 * dans le champ. `null` si le praticien l'a retouchée : sa correction l'emporte.
 */
export function replaceDictation(field: string, raw: string, clean: string): string | null {
  const at = field.lastIndexOf(raw)
  return !raw || at < 0 ? null : field.slice(0, at) + clean + field.slice(at + raw.length)
}
