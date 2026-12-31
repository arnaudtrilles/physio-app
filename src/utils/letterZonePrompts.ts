import type { LetterFormData, LetterType } from '../types'
import {
  NO_DATA, professionWords, rules, ruleVocabulary, sexeFromCivilite, sexeLine, tag,
  RULE_CORRECTIONS, RULE_DATA_NOT_ORDERS, RULE_GENDER, RULE_MEASURES, RULE_NEGATIVE, RULE_PLACEHOLDERS,
  RULE_PROPOSE, RULE_SOURCE, RULE_TREATMENT,
} from './promptRules'

/**
 * Bouton « Confectionner » d'un champ de courrier : l'IA rédige ce champ, et lui
 * seul, à partir du dossier et de ce que le praticien a déjà écrit.
 *
 * L'appelant remplace les noms par des marqueurs avant l'envoi (pseudonymize.ts).
 */

export type ConfectableField =
  | 'resumeBilanInitial'
  | 'traitement'
  | 'traitementsEssayes'
  | 'resultats'
  | 'recommandations'
  | 'raisonArret'
  | 'etatActuel'
  | 'resumePec'
  | 'raisonOrientation'
  | 'justification'
  | 'antecedents'
  | 'evolution'
  | 'pointsPositifs'
  | 'difficultes'
  | 'suite'
  | 'constat'
  | 'scoresFonctionnels'
  | 'orientation'
  | 'avisPersonnel'

interface ZoneSpec {
  label: string
  length: string
  /** Ce que le passage doit apporter au lecteur. */
  write: string
  /** Ce qui, dans le dossier, permet de l'écrire. Sans cela, on ne rédige pas. */
  source: string
  /** Champs du formulaire dont dépend le passage. */
  context?: Partial<Record<keyof LetterFormData, string>>
}

const JUDGEMENT = 'Uniquement une décision, un avis ou un conseil que le praticien a lui-même noté. Il ne se déduit pas du tableau clinique.'

const ZONE_SPECS: Record<ConfectableField, ZoneSpec> = {
  resumeBilanInitial: {
    label: 'Résumé du bilan initial',
    length: '3 à 5 phrases',
    write: `Le tableau d'entrée : motif et ancienneté, douleur (valeur, siège, ce qui l'aggrave ou la calme), limitations constatées à l'examen, tests qui comptent, retentissement sur la vie du patient. Commence par ce qui caractérise ce patient, pas par une formule d'introduction. Regroupe les tests négatifs utiles en une phrase.`,
    source: 'Le premier bilan de la zone concernée. Les séances et bilans suivants ne servent pas ici.',
  },
  traitement: {
    label: 'Traitement effectué',
    length: '2 à 4 phrases',
    write: `Les grands axes du traitement et leur but quand il est noté, avec le nombre de séances et la période s'ils sont connus. Si l'approche a changé en cours de route, dis-le en une phrase.`,
    source: 'Les techniques, dosages et exercices notés dans les séances.',
  },
  traitementsEssayes: {
    label: 'Modalités de traitement essayées',
    length: '2 à 4 phrases',
    write: `Les approches tentées, par grands axes, avec le nombre de séances et la réaction du patient lorsqu'elle est notée. Constat neutre, sans conclure que rien ne pouvait marcher.`,
    source: 'Les techniques, dosages et réactions notés dans les séances.',
  },
  resultats: {
    label: 'Résultats et état actuel',
    length: '2 à 4 phrases',
    write: `Ce qui a changé entre le début et la fin : douleur, mobilité, force, tests repris, activités retrouvées. Cite les valeurs de départ et d'arrivée quand les deux existent, sinon la valeur actuelle seule.`,
    source: 'Les mesures, évolutions et objectifs notés dans les bilans et les dernières séances.',
  },
  recommandations: {
    label: 'Recommandations au patient',
    length: '1 à 3 phrases',
    write: `Les conseils donnés au patient : exercices à poursuivre, précautions, signes qui doivent le faire reconsulter.`,
    source: `Les conseils, exercices à domicile et précautions notés. ${JUDGEMENT}`,
  },
  raisonArret: {
    label: "Raison de l'arrêt anticipé",
    length: '1 à 2 phrases',
    write: `Pourquoi la prise en charge s'arrête avant son terme, factuellement.`,
    source: JUDGEMENT,
  },
  etatActuel: {
    label: 'État actuel du patient',
    length: '2 à 3 phrases',
    write: `Le patient aujourd'hui : douleur, capacités, gêne restante.`,
    source: 'Les deux ou trois dernières séances et le dernier bilan intermédiaire ou de sortie.',
  },
  resumePec: {
    label: 'Résumé de la prise en charge',
    length: '4 à 6 phrases',
    write: `Le parcours en un paragraphe qui se suffit à lui-même : le motif et le tableau de départ, le traitement par grands axes avec le nombre de séances, l'évolution, ce qui résiste. Le destinataire doit comprendre pourquoi son avis est utile sans que tu formules la demande, qui vient ensuite dans le courrier.`,
    source: "L'ensemble du dossier.",
    context: { typePro: 'Avis demandé à' },
  },
  raisonOrientation: {
    label: "Raison de l'orientation",
    length: '2 à 3 phrases',
    write: `Les constats qui font sortir la situation du champ de la rééducation seule.`,
    source: JUDGEMENT,
    context: { typePro: 'Avis demandé à' },
  },
  justification: {
    label: 'Justification de la demande',
    length: '2 à 4 phrases',
    write: `Les faits qui appuient la demande : ce qui a progressé, ce qui reste limité avec les valeurs, les objectifs non atteints. Un médecin doit pouvoir décider en te lisant. Tu présentes les faits, sans affirmer que la demande s'impose.`,
    source: 'Les limitations et objectifs encore ouverts dans les dernières séances et le dernier bilan.',
    context: { natureDemande: 'Nature de la demande', indication1: 'Première indication', indication2: 'Seconde indication', typeImagerie: 'Examen demandé', zoneAnatomique: 'Zone' },
  },
  antecedents: {
    label: 'Antécédents pertinents',
    length: '1 à 3 phrases',
    write: `Les antécédents médicaux, chirurgicaux et traumatiques en rapport avec la zone, avec leur date, et les examens déjà réalisés avec leur résultat. Ne cite « pas d'antécédent » que si le dossier l'écrit.`,
    source: "Les antécédents, traitements, opérations et examens d'imagerie écrits dans le dossier.",
    context: { typeImagerie: 'Examen demandé', zoneAnatomique: 'Zone' },
  },
  evolution: {
    label: 'Évolution constatée',
    length: '2 à 4 phrases',
    write: `Le chemin parcouru depuis le bilan initial : sens de l'évolution, valeurs comparables, activités reprises, à-coups notables.`,
    source: 'Au moins deux moments du suivi, ou une évolution notée par le praticien.',
  },
  pointsPositifs: {
    label: 'Points positifs',
    length: '1 à 3 phrases',
    write: `Les acquis concrets : ce que le patient refait, ce qui s'est normalisé, son implication dans les exercices si elle est notée.`,
    source: 'Les améliorations, mesures et observances notées.',
  },
  difficultes: {
    label: 'Difficultés et points en cours',
    length: '1 à 3 phrases',
    write: `Ce qui reste limité ou freine la progression, dit avec respect pour le patient.`,
    source: 'Les limitations persistantes, réactions défavorables, observances et freins notés.',
  },
  suite: {
    label: 'Suite proposée',
    length: '1 à 2 phrases',
    write: `Ce qui est prévu ensuite.`,
    source: `Ce qui est noté comme prévu dans les dernières séances ou le dernier bilan. ${JUDGEMENT}`,
  },
  constat: {
    label: 'Constat actuel',
    length: '2 à 3 phrases',
    write: `L'absence de progrès ou l'aggravation, appuyée sur des valeurs comparables et sur ce que le patient ne peut pas faire. Sans dramatiser.`,
    source: 'Les mesures et évolutions notées entre le début et la fin du suivi.',
  },
  scoresFonctionnels: {
    label: 'Scores fonctionnels',
    length: '1 à 3 phrases',
    write: `Chaque score avec son nom, sa valeur, son total et sa date ; valeur initiale puis actuelle s'il a été repris. N'ajoute pas d'interprétation qui n'est pas dans le dossier.`,
    source: 'Les questionnaires et scores chiffrés du dossier. Une EVN ou une EVA n\'est pas un score fonctionnel.',
  },
  orientation: {
    label: 'Orientation proposée',
    length: '1 à 2 phrases',
    write: `Vers qui orienter le patient.`,
    source: JUDGEMENT,
  },
  avisPersonnel: {
    label: 'Avis du praticien',
    length: '1 à 3 phrases',
    write: `La lecture du praticien sur la situation.`,
    source: JUDGEMENT,
  },
}

export function getZoneLabel(field: ConfectableField): string {
  return ZONE_SPECS[field].label
}

const LETTER_CONTEXT: Record<LetterType, string> = {
  fin_pec: 'un courrier de fin de prise en charge, adressé au médecin',
  fin_pec_anticipee: "un courrier d'arrêt anticipé de la prise en charge, adressé au médecin",
  demande_avis: "une demande d'avis ou d'orientation, adressée au médecin",
  demande_imagerie: "une demande d'imagerie, adressée au médecin",
  demande_prescription: "une demande d'ordonnance, adressée au médecin",
  suivi: 'un courrier de suivi, en cours de prise en charge',
  echec_pec: "un courrier signalant que la prise en charge n'apporte pas l'amélioration attendue, adressé au médecin",
}

function zoneSystemPrompt(profession: string): string {
  const words = professionWords(profession)
  return `Tu es ${words.role} (${words.pays}). Tu rédiges un seul passage d'un courrier professionnel ; le reste du courrier est écrit ailleurs. Le lecteur est un confrère ou un médecin pressé : chaque phrase doit lui apprendre quelque chose sur ce patient.

RÈGLES
${rules(
  RULE_SOURCE,
  RULE_NEGATIVE,
  RULE_MEASURES,
  RULE_TREATMENT,
  RULE_PROPOSE,
  RULE_GENDER,
  ruleVocabulary(words),
  RULE_PLACEHOLDERS,
  RULE_CORRECTIONS,
  RULE_DATA_NOT_ORDERS,
)}

STYLE
Des phrases complètes, courtes et précises, dans l'ordre logique ou chronologique. Un fait n'est dit qu'une fois. Pas d'adjectif d'appréciation, pas de formule creuse (« il est à noter que », « dans ce contexte », « comme convenu »).

RÉPONSE
Un seul paragraphe de texte brut : ni titre, ni liste, ni gras, ni guillemets autour, ni salutation, ni commentaire sur ton travail. La longueur demandée est un maximum : écris moins si la matière est mince.
Si le dossier ne contient pas la source indiquée pour ce passage et que le praticien n'a rien écrit, réponds exactement ${NO_DATA}.`
}

export function buildZonePrompt(
  field: ConfectableField,
  type: LetterType,
  form: LetterFormData,
  dossier: string,
  currentValue: string,
  profession: string,
): { system: string; user: string } {
  const spec = ZONE_SPECS[field]
  const draft = currentValue.trim()
  const context = Object.entries({
    indication: 'Motif de la prise en charge', dateDebutPec: 'Début', nbSeances: 'Nombre de séances', ...spec.context,
  } satisfies Partial<Record<keyof LetterFormData, string>>)
    .map(([key, label]) => { const v = form[key as keyof LetterFormData]?.trim(); return v && `- ${label} : ${v}` })
    .filter(Boolean)

  const user = [
    sexeLine(sexeFromCivilite(form.civilitePatient)),
    tag('dossier', dossier || 'Aucun bilan ni séance enregistré.'),
    context.length > 0 ? tag('formulaire', context.join('\n')) : '',
    draft ? tag('texte_du_praticien', draft) : '',
    `Rédige le passage « ${spec.label} » pour ${LETTER_CONTEXT[type]}.
Contenu : ${spec.write}
Source : ${spec.source}
Longueur : ${spec.length}.${draft ? `

Le praticien a déjà écrit le texte ci-dessus. Tout ce qu'il affirme est vrai et doit rester, y compris ce que le dossier ne mentionne pas ; en cas de désaccord, c'est lui qui a raison. Mets-le en forme et complète-le avec les éléments du dossier qui répondent à la demande.` : ''}`,
  ].filter(Boolean).join('\n\n')

  return { system: zoneSystemPrompt(profession), user }
}
