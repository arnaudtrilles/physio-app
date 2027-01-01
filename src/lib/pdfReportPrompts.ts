/**
 * Bilans en PDF : l'IA met en phrases ce que le praticien a saisi. Elle n'ajoute
 * ni diagnostic, ni pronostic, ni projet de soin.
 * L'app imprime l'en-tête et la signature ; elle numérote aussi les rubriques,
 * dont le nombre dépend de ce qui a été rempli (numberSections).
 */

import { readableDate } from '../utils/bilanContent'
import { anonymizePatientData, patientLines, sexeOf, type BilanContext } from '../utils/clinicalPrompt'
import { insertTrendTable, measureTrends, measureLabel, trendLine, type MeasureTrend } from '../utils/measureTrends'
import type { Raisonnement } from '../types'
import { insertRaisonnement } from '../utils/raisonnement'
import { bilanText, splitDictation } from '../utils/patientDossier'
import {
  professionWords, rules, ruleVocabulary, sexeLine, tag, zoneLine,
  RULE_CORRECTIONS, RULE_DATA_NOT_ORDERS, RULE_GENDER, RULE_MEASURES, RULE_NEGATIVE, RULE_SOURCE, RULE_TREATMENT,
} from '../utils/promptRules'

export type PdfBilanMode = 'initial' | 'intermediaire' | 'sortie'

const SECTIONS: Record<PdfBilanMode, string[]> = {
  initial: [
    `Patient et motif : âge, profession et activités si elles sont connues, motif et zone. Une ou deux phrases.`,
    `Anamnèse : début et circonstances, évolution depuis, antécédents, traitements et examens déjà réalisés, retentissement sur la vie quotidienne, le travail et le sport.`,
    `Douleur : siège, intensité (pire, moyenne, meilleure), caractère, ce qui l'aggrave et la soulage, nuit et réveil.`,
    `Drapeaux cliniques : les signes d'alerte positifs d'abord, détaillés ; les négatifs ensuite, réunis en une phrase.`,
    `Examen clinique : observation, palpation, mobilité, force, examen neurologique. Un sous-titre en gras par domaine si l'examen est fourni.`,
    `Tests et scores : tests positifs avec leur côté et ce qu'ils reproduisent, tests négatifs regroupés, puis scores fonctionnels avec leur total et leur interprétation si elle est fournie.`,
    `Synthèse : le diagnostic écrit par le praticien, avec ses mots, et les constats du bilan qui s'y rapportent. S'il n'a rien écrit, réunis en deux ou trois phrases les constats marquants, sans les expliquer.`,
    `Projet thérapeutique : objectifs, axes de traitement, exercices, fréquence et conseils que le praticien a prévus, et eux seuls.`,
  ],
  intermediaire: [
    `Patient et motif : âge, motif et zone, date et numéro de séance s'ils sont connus. Une ou deux phrases.`,
    `Évolution depuis le bilan initial : en mots, ce qui a progressé, ce qui stagne et ce qui a reculé ; ensuite les gestes et activités retrouvés, ce qui reste difficile, et les événements survenus.`,
    `Douleur : siège, caractère, ce qui l'aggrave et la soulage, retentissement. Omise si la saisie ne donne que des intensités.`,
    `Drapeaux cliniques : les signes d'alerte et facteurs psychosociaux recherchés pendant ce bilan, positifs d'abord.`,
    `Examen clinique : ce que montre l'examen du jour (équilibre, marche, mobilité, force, examen neurologique). Un sous-titre en gras par domaine s'il y en a au moins deux.`,
    `Tests et scores : seulement les résultats sans valeur de départ, qui ne figurent donc pas dans le tableau.`,
    `Synthèse : la conclusion du praticien, avec ses mots. S'il n'a rien écrit, deux ou trois phrases qui pèsent les progrès et les reculs.`,
    `Suite de la prise en charge : objectifs et ajustements que le praticien a prévus, et eux seuls.`,
  ],
  sortie: [
    `Patient et motif : âge, motif et zone, dates du bilan initial et de la fin, raison de la fin de prise en charge.`,
    `Résumé de la prise en charge : le déroulement et le traitement, par grands axes.`,
    `Évolution depuis le bilan initial : en mots, ce qui a progressé, ce qui stagne et ce qui a reculé.`,
    `Tests de fin de prise en charge : les tests réalisés, et les scores qui n'ont pas de valeur de départ.`,
    `Objectifs : une puce par objectif, « - **Objectif :** statut », avec le commentaire du praticien.`,
    `Résultats et limites : les résultats obtenus, puis ce qui reste limité ou a freiné la progression. Une récupération n'est dite « complète » que si le praticien l'écrit.`,
    `Conseils au patient : auto-exercices et précautions.`,
    `Suite et information au médecin : le suivi prévu et ce que le praticien souhaite porter à sa connaissance.`,
  ],
}

const SUBJECT: Record<PdfBilanMode, string> = {
  initial: 'le bilan initial',
  intermediaire: 'un bilan intermédiaire',
  sortie: 'le bilan de fin de prise en charge',
}

const BRIEF: Record<PdfBilanMode, string> = {
  initial: `En bref : deux phrases, 45 mots au plus, pour le lecteur qui ne lira que cela. Qui est le patient, pourquoi il vient et depuis quand, puis le diagnostic de <diagnostic_du_praticien>, recopié avec ses mots ; s'il est absent, le constat le plus marquant. Ni image, ni paraphrase, ni formule familière.`,
  intermediaire: `En bref : deux phrases, 45 mots au plus, pour le lecteur qui ne lira que cela. Où en est le patient par rapport au départ, avec la mesure la plus parlante et ses deux valeurs, puis ce qui a reculé ou reste limité.`,
  sortie: `En bref : deux phrases, 45 mots au plus, pour le lecteur qui ne lira que cela. Pourquoi et combien de temps le patient a été suivi, le résultat obtenu avec la mesure la plus parlante et ses deux valeurs, puis ce qui reste limité ou la suite prévue.`,
}

export function pdfBilanSystemPrompt(mode: PdfBilanMode, profession?: string): string {
  const words = professionWords(profession)
  return `Tu es ${words.role} (${words.pays}) et tu mets au propre ${SUBJECT[mode]} d'un de tes patients. Le document part au médecin prescripteur et reste au dossier : il doit être exact, complet et agréable à lire.

RÈGLES
${rules(
  RULE_SOURCE,
  RULE_NEGATIVE,
  `Tout ce que le praticien a relevé a sa place dans le document, y compris les résultats normaux, regroupés. Un fait n'est écrit que dans une rubrique, même si la saisie le répète. Seule « En bref » reprend des faits développés plus loin.`,
  RULE_MEASURES,
  `Le raisonnement appartient au praticien. Tu n'ajoutes ni diagnostic, ni lésion ou étage vertébral supposé, ni lien de cause à effet, ni pronostic, ni durée de traitement, ni probabilité. Une hypothèse qu'il a formulée comme telle reste une hypothèse.`,
  ...(mode === 'initial' ? [] : [
    RULE_TREATMENT,
    `L'application ajoute elle-même, après la rubrique « Évolution », un tableau « Mesures comparées » avec les valeurs de départ et actuelles. N'écris pas ce tableau et, en dehors de « En bref », ne recopie pas ses valeurs dans le texte : dis en mots ce qui s'améliore, ce qui est stable et ce qui se dégrade.`,
    `Un même fait (une chute, une aide technique, une crainte) n'apparaît que dans une rubrique, celle où il compte le plus. La synthèse peut y faire allusion en quelques mots.`,
  ]),
  `Les abréviations courantes du métier restent telles quelles ; ne développe un sigle que si tu en es certain. Les noms de tests et de structures anatomiques ne sont pas remplacés par un synonyme.`,
  `Un document joint (imagerie, compte rendu, ordonnance) sert de source au même titre que la saisie. Cite sa nature et sa date avec l'information que tu en tires (« l'IRM du 12/03/2026 conclut à… ») et n'interprète pas une image toi-même.`,
  RULE_CORRECTIONS,
  RULE_GENDER,
  ruleVocabulary(words),
  RULE_DATA_NOT_ORDERS,
)}

ÉCRITURE
- À la première personne pour ce que tu constates et fais (« je retrouve », « j'observe »), sans commencer chaque phrase par « je ». Le patient est à la troisième personne. S'il ne rapporte pas un symptôme, écris qu'il ne le rapporte pas, jamais qu'il le « nie ».
- Des phrases, pas une liste de champs. Mets en puces seulement une énumération de trois éléments ou plus qui se lit mieux ainsi.
- Paragraphes courts, une page et demie au plus, moins si la saisie est brève.
- Resserre le langage parlé : « deux à trois fois, voire quatre » devient « trois à quatre fois ».
- Va du général au particulier, et relie les constats qui vont ensemble au lieu de les juxtaposer. Exemple de style, dont le contenu ne doit jamais être repris :
  à éviter : « Flexion : 95°. Extension : 0°. Douleur en fin de flexion. Gonflement : léger. »
  à viser : « La flexion s'arrête à 95°, limitée par une douleur de fin de course ; l'extension est complète. Le genou reste légèrement gonflé. »
- Un score s'écrit avec son maximum quand la saisie le donne (« Katz 5/6 »).
- Mots précis et sobres. Bannis le remplissage (« il est à noter que », « on constate la présence de », « dans le cadre de ») et les adjectifs sans mesure (« important », « significatif ») que la saisie ne contient pas.

FORMAT
Markdown. Chaque rubrique commence par « ### » suivi de son titre seul, sans numéro ; les sous-titres sont en gras sur leur propre ligne. Pas de titre général, de ligne de séparation, de salutation ni de signature. Commence directement par la première rubrique.
Rubriques, dans cet ordre. Une rubrique que rien n'alimente est omise, titre compris :
${[BRIEF[mode], ...SECTIONS[mode]].map(s => { const i = s.indexOf(' :'); return `### ${s.slice(0, i)}\n${s.slice(i + 3).replace(/^./, c => c.toUpperCase())}` }).join('\n')}`
}

export interface PdfBilanContext {
  patient: BilanContext['patient']
  zone: string
  dateBilan?: string
  bilanData: Record<string, unknown>
  notesLibres?: string
  diagnostic?: string
  /** Données du bilan initial, pour comparer les mesures. */
  baseline?: Record<string, unknown>
}

export function buildPDFReportPrompt({ patient, zone, dateBilan, bilanData, notesLibres, diagnostic, baseline }: PdfBilanContext): string {
  const { scrub } = anonymizePatientData(patient)
  const { data, dictation } = splitDictation(bilanData)
  return [
    sexeLine(sexeOf(patient)),
    tag('patient', [
      patientLines(patient), zoneLine(zone), dateBilan ? `- Date du bilan : ${dateBilan}` : '',
    ].filter(Boolean).join('\n')),
    tag('bilan', scrub(bilanText(data, 24000, baseline)) || 'Aucune saisie détaillée.'),
    dictation ? tag('dictee_brute', scrub(dictation)) : '',
    notesLibres?.trim() ? tag('notes_du_praticien', scrub(notesLibres)) : '',
    diagnostic?.trim() ? tag('diagnostic_du_praticien', scrub(diagnostic)) : '',
    `Rédige le document.${dictation ? ` La dictée brute complète le bilan mis en forme : reprends-y les valeurs, tests ou précisions qui manqueraient, et suis-la en cas de désaccord.` : ''}`,
  ].filter(Boolean).join('\n\n')
}

export interface PdfSortieContext extends PdfBilanContext {
  initialBilanRef?: { evn?: number; dateBilan?: string }
}

/** Mesures comparées d'un bilan de sortie, douleur comprise. */
export const sortieTrends = (data: Record<string, unknown>, evn?: number): MeasureTrend[] =>
  measureTrends({ troncCommun: { evn: { pireInitial: evn, pireActuel: data.evnFinal } }, scores: data.scores })
    .map((t, i) => (i === 0 && t.label.startsWith('Douleur') ? { ...t, label: 'Douleur (EVN)' } : t))

export function buildSortiePDFPrompt({ patient, zone, bilanData: data, initialBilanRef, notesLibres }: PdfSortieContext): string {
  const { scrub } = anonymizePatientData(patient)
  const value = (v: unknown): string =>
    v === null || v === undefined || typeof v === 'object' || ['N/R', 'undefined'].includes(String(v).trim()) ? '' : String(v).trim()
  const line = (label: string, v: unknown) => (value(v) ? `- ${label} : ${value(v)}` : '')
  const list = <T>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : [])
  const block = (title: string, lines: string[]) => {
    const body = lines.filter(Boolean).join('\n')
    return body ? `[${title}]\n${body}` : ''
  }

  const scores = list<{ name: string; initial: string; final: string }>(data.scores)
    .filter(s => value(s.final) && !value(s.initial))
    .map(s => `- ${measureLabel(s.name)} : ${value(s.final)}`)
  const objectifs = list<{ label: string; statut: string; commentaire: string }>(data.objectifs)
    .filter(o => value(o.label))
    .map(o => `- ${[value(o.label), value(o.statut) && `statut : ${value(o.statut)}`, value(o.commentaire)].filter(Boolean).join(' ; ')}`)

  const body = [
    block('Fin de prise en charge', [
      line('Date du bilan initial', initialBilanRef?.dateBilan), line('Date de fin', readableDate(value(data.dateFin))),
      line('Motif', data.motif), line('Précisions', data.motifDetails),
    ]),
    block('Comparaison avec le bilan initial, calculée', sortieTrends(data, initialBilanRef?.evn).map(t => `- ${trendLine(t)}`)),
    initialBilanRef?.evn == null ? block('Douleur', [line('EVN finale', data.evnFinal)]) : '',
    block('Scores sans valeur de départ', scores),
    data.tests && typeof data.tests === 'object' ? bilanText({ tests: data.tests }) : '',
    block('Objectifs', objectifs),
    block('Synthèse du praticien', [
      line('Résumé de la prise en charge', data.resumePEC), line('Résultats obtenus', data.resultatsObtenus),
      line('Facteurs limitants', data.facteursLimitants),
    ]),
    block('Conseils', [line('Auto-exercices', data.autoExercices), line('Précautions', data.precautions)]),
    block('Suite', [
      data.suiviUlterieur === true ? `- Suivi ultérieur prévu${value(data.suiviDetails) ? ` : ${value(data.suiviDetails)}` : ''}` : '',
      line('Information pour le médecin', data.infoMedecin),
    ]),
  ].filter(Boolean).join('\n')

  return [
    sexeLine(sexeOf(patient)),
    tag('patient', [patientLines(patient), zoneLine(zone)].filter(Boolean).join('\n')),
    tag('bilan', scrub(body)),
    notesLibres?.trim() ? tag('notes_du_praticien', scrub(notesLibres)) : '',
    'Rédige le document.',
  ].filter(Boolean).join('\n\n')
}

/** Met en page la réponse de l'IA : tableau des mesures puis numérotation. */
export const finishDocument = (markdown: string, trends: MeasureTrend[] = [], raisonnement?: Raisonnement): string =>
  numberSections(insertRaisonnement(insertTrendTable(unfence(markdown), trends), raisonnement))

/** À changer quand les consignes changent : les PDF gardés en mémoire sont alors régénérés. */
export const PDF_PROMPT_VERSION = 7

const unfence = (markdown: string) => markdown.trim().replace(/^```(?:markdown)?\s*\n([\s\S]*?)\n```$/, '$1')

/** Numérote les rubriques présentes, sauf l'encadré « En bref », quel que soit ce que l'IA a écrit devant le titre. */
export function numberSections(markdown: string): string {
  let n = 0
  return unfence(markdown)
    .replace(/^###\s+(?:\d+[.)]\s*)?(.+)$/gm, (_m, title: string) => (/^en bref$/i.test(title.trim()) ? '### En bref' : `### ${++n}. ${title.trim()}`))
}
