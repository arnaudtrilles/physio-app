import {
  NO_DATA, PASSAGE_STYLE, professionWords, rules, ruleVocabulary, sexeLine, tag,
  RULE_CORRECTIONS, RULE_DATA_NOT_ORDERS, RULE_GENDER, RULE_MEASURES, RULE_NEGATIVE, RULE_SOURCE, RULE_TREATMENT,
  type SexePrompt,
} from './promptRules'

/** Boutons « Confectionner » de la synthèse du bilan de sortie. */
export type SyntheseField = 'resumePEC' | 'resultatsObtenus' | 'facteursLimitants'

const FIELDS: Record<SyntheseField, { label: string; write: string; source: string }> = {
  resumePEC: {
    label: 'Résumé de la prise en charge',
    write: `En 3 à 5 phrases : le motif et l'état de départ, le traitement par grands axes avec le nombre de séances et la période, puis le sens général de l'évolution. Les valeurs détaillées iront dans « Résultats obtenus ».`,
    source: 'les bilans et les séances',
  },
  resultatsObtenus: {
    label: 'Résultats obtenus',
    write: `En 2 à 4 phrases : ce qui a changé entre le départ et la fin (douleur, amplitudes, force, tests, scores, activités retrouvées), avec les deux valeurs quand elles existent, puis ce qui reste limité.`,
    source: 'les mesures et évolutions notées à au moins deux moments, ou un résultat écrit par le praticien',
  },
  facteursLimitants: {
    label: 'Facteurs limitants rencontrés',
    write: `En 1 à 3 phrases : ce qui a freiné la progression, présenté comme un fait et sans reproche au patient.`,
    source: 'un frein écrit dans le dossier : exercices peu ou pas faits, réaction défavorable, rechute, contrainte de vie ou de travail, comorbidité, facteur psychosocial noté positif',
  },
}

export function buildSynthesePrompt(
  field: SyntheseField,
  { dossier, current, sexe, profession, measures }: { dossier: string; current: string; sexe: SexePrompt; profession?: string; measures?: string },
): { system: string; user: string } {
  const words = professionWords(profession)
  const spec = FIELDS[field]
  const draft = current.trim()
  const system = `Tu es ${words.role}. Tu rédiges un champ de la synthèse de ton bilan de fin de prise en charge, lu par le médecin prescripteur.

RÈGLES
${rules(
  RULE_SOURCE,
  RULE_NEGATIVE,
  RULE_MEASURES,
  RULE_TREATMENT,
  `Tu constates, tu n'interprètes pas : pas de diagnostic, de pronostic, de conseil, ni de lien de cause à effet que le praticien n'a pas écrit.`,
  RULE_GENDER,
  ruleVocabulary(words),
  RULE_CORRECTIONS,
  RULE_DATA_NOT_ORDERS,
)}

STYLE
${PASSAGE_STYLE}

RÉPONSE
Un paragraphe de texte brut, en phrases complètes et sobres, sans titre, liste, markdown ni commentaire. La longueur indiquée est un maximum.
Si le dossier ne contient pas la source indiquée et que le praticien n'a rien écrit, réponds exactement ${NO_DATA}.`

  const user = [
    sexeLine(sexe),
    tag('dossier', dossier || 'Aucun bilan ni séance enregistré.'),
    measures ? tag('mesures_comparees', measures) : '',
    draft ? tag('texte_actuel_du_champ', draft) : '',
    `Rédige « ${spec.label} ». ${spec.write}
Source : ${spec.source}.${draft ? `
Le champ contient déjà le texte ci-dessus. Garde tout ce qu'il affirme, même si le dossier n'en parle pas, mets-le en forme et complète-le avec le dossier.` : ''}`,
  ].filter(Boolean).join('\n\n')
  return { system, user }
}
