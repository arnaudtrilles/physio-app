/** Espaces insécables du français : une ligne ne commence jamais par « ? » et « M. » ne quitte pas son nom. */
export const frenchSpaces = (text: string): string => text
  .replace(/\u202F/g, '\u00A0')
  .replace(/ ([:;?!»%])/g, '\u00A0$1')
  .replace(/« /g, '«\u00A0')
  .replace(/(?<!\p{L})(M\.|Mme|Mlle|Dr|Pr|Docteur) (?=\p{Lu})/gu, '$1\u00A0')
  .replace(/(\d) (?=(?:s|sec|min|h|mm|cm|m|kg|ans|jours|semaines|mois|séances?)(?!\p{L}))/gu, '$1\u00A0')
