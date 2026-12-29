import type { BilanRecord } from '../types'

/**
 * Purge §11 (audit DM) — champ mort `analyseIA` sur les BilanRecord.
 *
 * Contexte : l'ancien moteur d'inférence clinique (retiré en tranche 3, commit
 * eeaf071) écrivait une propriété `analyseIA` sur les bilans. Le type
 * `BilanRecord` ne la déclare plus et aucun code ne la lit. Mais des objets
 * runtime hérités, encore présents dans IndexedDB, peuvent la porter. On la
 * retire pour ne plus conserver localement de contenu issu d'un traitement
 * qualifiable de dispositif médical.
 *
 * IMPORTANT — périmètre strict :
 * - ne touche QUE la clé `analyseIA` posée à la racine des BilanRecord ;
 * - ne touche PAS `analyseIA` des BilanIntermediaireRecord (AnalyseIAIntermediaire)
 *   ni des NoteSeanceRecord (AnalyseSeanceMini) : stores distincts, champs
 *   légitimes et vivants.
 *
 * Fonctions pures, immuables : `stripDeadAnalyseIA` renvoie la MÊME référence
 * quand rien n'est à purger (aucune écriture IDB inutile en aval).
 */

// La clé morte n'est pas dans le type BilanRecord : on la nomme explicitement
// pour interroger/effacer une propriété non typée sans élargir le type public.
const DEAD_FIELD = 'analyseIA'

/** True si au moins un bilan porte encore le champ mort `analyseIA`. */
export function hasDeadAnalyseIA(bilans: readonly BilanRecord[]): boolean {
  for (const bilan of bilans) {
    if (bilan && Object.prototype.hasOwnProperty.call(bilan, DEAD_FIELD)) {
      return true
    }
  }
  return false
}

/**
 * Renvoie une copie du tableau où chaque bilan portant `analyseIA` est
 * remplacé par une copie sans ce champ. Les bilans propres sont conservés
 * par référence. Si aucun bilan n'est concerné, renvoie le tableau d'origine
 * (même référence) pour éviter toute écriture superflue.
 */
export function stripDeadAnalyseIA(bilans: BilanRecord[]): BilanRecord[] {
  if (!hasDeadAnalyseIA(bilans)) return bilans

  return bilans.map((bilan) => {
    if (bilan && Object.prototype.hasOwnProperty.call(bilan, DEAD_FIELD)) {
      const { [DEAD_FIELD]: _dead, ...clean } = bilan as BilanRecord & Record<string, unknown>
      return clean as BilanRecord
    }
    return bilan
  })
}
