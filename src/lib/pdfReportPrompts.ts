/**
 * Bilans en PDF : l'IA met en phrases ce que le praticien a saisi. Elle n'ajoute
 * ni diagnostic, ni pronostic, ni projet de soin.
 * L'app imprime l'en-tête et la signature ; elle numérote aussi les rubriques,
 * dont le nombre dépend de ce qui a été rempli (numberSections).
 */

import { anonymizePatientData, patientLines, sexeOf, type BilanContext } from '../utils/clinicalPrompt'
import { bilanText, splitDictation } from '../utils/patientDossier'
import {
  professionWords, rules, ruleVocabulary, sexeLine, tag,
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
    `Patient et motif : âge, motif et zone, et le fait qu'il s'agit d'un bilan d'étape. Une ou deux phrases.`,
    `Évolution depuis le bilan initial : ce que le praticien et le patient en disent, ce qui a changé et ce qui persiste, valeurs initiale et actuelle à l'appui quand les deux sont fournies.`,
    `Douleur : siège, intensité actuelle, caractère, ce qui l'aggrave et la soulage.`,
    `Drapeaux cliniques : les signes positifs d'abord ; les négatifs ensuite, réunis en une phrase.`,
    `Examen clinique : mobilité, force, examen neurologique. Un sous-titre en gras par domaine si l'examen est fourni.`,
    `Tests et scores : tests positifs, tests négatifs regroupés, puis scores fonctionnels.`,
    `Synthèse : la conclusion du praticien, avec ses mots, et les constats qui s'y rapportent. S'il n'a rien écrit, réunis en deux ou trois phrases les constats marquants.`,
    `Suite de la prise en charge : objectifs et ajustements que le praticien a prévus, et eux seuls.`,
  ],
  sortie: [
    `Patient et motif : âge, motif et zone, dates du bilan initial et de la fin, raison de la fin de prise en charge.`,
    `Résumé de la prise en charge : le déroulement et le traitement, par grands axes.`,
    `Évolution de la douleur : valeur initiale et valeur finale en une phrase.`,
    `Scores et tests : un tableau markdown à trois colonnes (Score, Initial, Final) si des scores sont fournis, puis les tests de fin de prise en charge.`,
    `Objectifs : une puce par objectif, « - **Objectif :** statut », avec le commentaire du praticien.`,
    `Résultats et limites : les résultats obtenus, puis ce qui a freiné la progression si le praticien l'indique.`,
    `Conseils au patient : auto-exercices et précautions.`,
    `Suite et information au médecin : le suivi prévu et ce que le praticien souhaite porter à sa connaissance.`,
  ],
}

const SUBJECT: Record<PdfBilanMode, string> = {
  initial: 'le bilan initial',
  intermediaire: 'un bilan intermédiaire',
  sortie: 'le bilan de fin de prise en charge',
}

export function pdfBilanSystemPrompt(mode: PdfBilanMode, profession?: string): string {
  const words = professionWords(profession)
  return `Tu es ${words.role} (${words.pays}) et tu mets au propre ${SUBJECT[mode]} d'un de tes patients. Le document part au médecin prescripteur et reste au dossier : il doit être exact, complet et agréable à lire.

RÈGLES
${rules(
  RULE_SOURCE,
  RULE_NEGATIVE,
  `Tout ce que le praticien a relevé a sa place dans le document, y compris les résultats normaux, regroupés. Un fait n'est écrit que dans une rubrique, même si la saisie le répète.`,
  RULE_MEASURES,
  `Le raisonnement appartient au praticien. Tu n'ajoutes ni diagnostic, ni lésion ou étage vertébral supposé, ni lien de cause à effet, ni pronostic, ni durée de traitement, ni probabilité. Une hypothèse qu'il a formulée comme telle reste une hypothèse.`,
  ...(mode === 'initial' ? [] : [RULE_TREATMENT]),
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

FORMAT
Markdown. Chaque rubrique commence par « ### » suivi de son titre seul, sans numéro ; les sous-titres sont en gras sur leur propre ligne. Pas de titre général, de ligne de séparation, de salutation ni de signature. Commence directement par la première rubrique.
Rubriques, dans cet ordre. Une rubrique que rien n'alimente est omise, titre compris :
${SECTIONS[mode].map(s => { const i = s.indexOf(' :'); return `### ${s.slice(0, i)}\n${s.slice(i + 3).replace(/^./, c => c.toUpperCase())}` }).join('\n')}`
}

export interface PdfBilanContext {
  patient: BilanContext['patient']
  zone: string
  dateBilan?: string
  bilanData: Record<string, unknown>
  notesLibres?: string
  diagnostic?: string
}

export function buildPDFReportPrompt({ patient, zone, dateBilan, bilanData, notesLibres, diagnostic }: PdfBilanContext): string {
  const { scrub } = anonymizePatientData(patient)
  const { data, dictation } = splitDictation(bilanData)
  return [
    sexeLine(sexeOf(patient)),
    tag('patient', [
      patientLines(patient), `- Zone : ${zone}`, dateBilan ? `- Date du bilan : ${dateBilan}` : '',
    ].filter(Boolean).join('\n')),
    tag('bilan', scrub(bilanText(data, 24000)) || 'Aucune saisie détaillée.'),
    dictation ? tag('dictee_brute', scrub(dictation)) : '',
    notesLibres?.trim() ? tag('notes_du_praticien', scrub(notesLibres)) : '',
    diagnostic?.trim() ? tag('diagnostic_du_praticien', scrub(diagnostic)) : '',
    `Rédige le document.${dictation ? ` La dictée brute complète le bilan mis en forme : reprends-y les valeurs, tests ou précisions qui manqueraient, et suis-la en cas de désaccord.` : ''}`,
  ].filter(Boolean).join('\n\n')
}

/** Questionnaires et scores dans le bilan de sortie, par clé de saisie. */
const SORTIE_SCORE_LABELS: Record<string, string> = {
  ndi: 'NDI', had: 'Échelle HAD', dn4: 'DN4', painDetect: 'Pain Detect', sensibilisation: 'Sensibilisation centrale (CSI)',
  koos: 'KOOS', fakps: 'F-AKPS', ikdc: 'IKDC', aclRsi: 'ACL-RSI', sf36: 'SF-36',
  hoos: 'HOOS', oxfordHip: 'Oxford Hip Score', hagos: 'HAGOS', efmi: 'EFMI',
  oss: 'OSS', constantMurley: 'Constant-Murley', dash: 'DASH', rowe: 'Rowe Score',
  faam: 'FAAM', cumberland: 'Cumberland',
  startBack: 'Start Back', orebro: 'Örebro', fabq: 'FABQ', eifel: 'EIFEL / Roland Morris',
  katzAdl: 'Katz ADL', lawtonIadl: 'Lawton IADL', mnaSf: 'MNA-SF (Nutrition)', fried: 'Critères de Fried',
  tug: 'TUG (sec)', sppbTotal: 'SPPB Total (/12)', sppbEquilibre: 'SPPB Équilibre',
  sppbVitesse: 'SPPB Vitesse', sppbLever: 'SPPB Lever de chaise',
  tinetti: 'Tinetti (/28)', cinqLeverTime: '5 levers de chaise (sec)',
  fesI: 'FES-I (Peur de tomber)', miniGds: 'Mini GDS',
  doubleTache: 'Double tâche', equilibreUnipodal: 'Équilibre unipodal (sec)',
  vitesseMarche: 'Vitesse de marche (m/s)',
}

export interface PdfSortieContext extends PdfBilanContext {
  initialBilanRef?: { evn?: number; dateBilan?: string }
}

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
    .filter(s => value(s.initial) || value(s.final))
    .map(s => `- ${SORTIE_SCORE_LABELS[s.name] ?? s.name} : initial ${value(s.initial) || '(non mesuré)'}, final ${value(s.final) || '(non mesuré)'}`)
  const objectifs = list<{ label: string; statut: string; commentaire: string }>(data.objectifs)
    .filter(o => value(o.label))
    .map(o => `- ${[value(o.label), value(o.statut) && `statut : ${value(o.statut)}`, value(o.commentaire)].filter(Boolean).join(' ; ')}`)

  const body = [
    block('Fin de prise en charge', [
      line('Date du bilan initial', initialBilanRef?.dateBilan), line('Date de fin', data.dateFin),
      line('Motif', data.motif), line('Précisions', data.motifDetails),
    ]),
    block('Douleur', [line('EVN initiale', initialBilanRef?.evn), line('EVN finale', data.evnFinal)]),
    block('Scores', scores),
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
    tag('patient', [patientLines(patient), `- Zone : ${zone}`].filter(Boolean).join('\n')),
    tag('bilan', scrub(body)),
    notesLibres?.trim() ? tag('notes_du_praticien', scrub(notesLibres)) : '',
    'Rédige le document.',
  ].filter(Boolean).join('\n\n')
}

/** À changer quand les consignes changent : les PDF gardés en mémoire sont alors régénérés. */
export const PDF_PROMPT_VERSION = 2

/** Numérote les rubriques présentes, quel que soit ce que l'IA a écrit devant le titre. */
export function numberSections(markdown: string): string {
  let n = 0
  return markdown.trim()
    .replace(/^```(?:markdown)?\s*\n([\s\S]*?)\n```$/, '$1')
    .replace(/^###\s+(?:\d+[.)]\s*)?(.+)$/gm, (_m, title: string) => `### ${++n}. ${title.trim()}`)
}
