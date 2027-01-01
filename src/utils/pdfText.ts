// ── Nettoyage texte pour jsPDF (Helvetica ne supporte pas certains caractères) ─
// Robuste face au texte généré par IA : guillemets typographiques, tirets,
// bullets, exposants, flèches… tout ce qui n'est pas WinAnsi est filtré pour
// éviter les crashs jsPDF.
//
// WinAnsi-1252 inclut des caractères au-delà de U+00FF qu'il faut PRÉSERVER :
//   Œ (U+0152), œ (U+0153), Š (U+0160), š (U+0161), Ÿ (U+0178),
//   Ž (U+017D), ž (U+017E), ƒ (U+0192), ˆ (U+02C6), ˜ (U+02DC),
//   € (U+20AC), † (U+2020), ‡ (U+2021), ‰ (U+2030), ™ (U+2122)
const PRESERVE_BEYOND_LATIN1 = /[ŒœŠšŸŽžƒˆ˜€†‡‰™]/

export const sanitize = (text: string): string => {
  if (text == null) return ''
  return String(text)
    .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
    .replace(/[\u2013\u2014\u2015\u2212]/g, '-')   // en/em-dash, minus
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')                        // non-breaking space
    // eslint-disable-next-line no-misleading-character-class
    .replace(/[\u200B\u200C\u200D\uFEFF]/g, '')     // zero-width chars
    .replace(/[\u2022\u2023\u25E6\u2043\u204C\u204D]/g, '-') // bullets
    .replace(/\u00B2/g, '2')                        // superscript 2
    .replace(/\u00B3/g, '3')                        // superscript 3
    .replace(/\u00B9/g, '1')                        // superscript 1
    .replace(/\u2070/g, '0').replace(/\u2074/g, '4').replace(/\u2075/g, '5')
    .replace(/\u2076/g, '6').replace(/\u2077/g, '7').replace(/\u2078/g, '8').replace(/\u2079/g, '9')
    .replace(/\u2265/g, '>=')                       // ≥
    .replace(/\u2264/g, '<=')                       // ≤
    .replace(/\u2260/g, '!=')                       // ≠
    .replace(/\u2248/g, '~')                        // ≈ (cassait l'espacement jsPDF)
    .replace(/\u221E/g, 'infini')                   // ∞
    .replace(/\u00B1/g, '+/-')                      // ±
    .replace(/\u00D7/g, 'x')                        // ×
    .replace(/\u00F7/g, '/')                        // ÷
    .replace(/[\u2192\u27A1]/g, '->')               // → arrows
    .replace(/[\u2190]/g, '<-')                     // ←
    .replace(/[\u2194]/g, '<->')                    // ↔
    // Strip emoji + autres symboles non-WinAnsi qui crashent jsPDF
    .replace(/[\u{1F300}-\u{1F9FF}]/gu, '')
    .replace(/[\u{1F600}-\u{1F64F}]/gu, '')
    .replace(/[\u{2500}-\u{27BF}]/gu, '') // box drawing, geometric shapes, arrows, dingbats
    // Translittère les chars Latin Extended A/B hors WinAnsi via NFD :
    //   ľ → l, č → c, ą → a, đ → d, š → s (mais š est en WinAnsi → préservé)
    //   Conserve les noms slaves/baltes lisibles (Karoľ Šimák, Łukasz, …)
    .replace(/[\u{0100}-\u{024F}]/gu, c =>
      PRESERVE_BEYOND_LATIN1.test(c)
        ? c
        : c.normalize('NFD').replace(/[\u0300-\u036F]/g, ''))
    // Catch-all : tout char hors WinAnsi (>0x00FF) non explicitement préservé
    // est strippé pour éviter la corruption layout jsPDF (espacement extrême
    // des lettres sur la ligne contenant un char mal encodé).
    .replace(/[\u{0100}-\u{FFFF}]/gu, c =>
      PRESERVE_BEYOND_LATIN1.test(c) ? c : '')
}
