import { z } from 'zod'
import type { Lecture } from '../types'
import { unknownNumbers } from './measureTrends'
import {
  professionWords, rules, ruleVocabulary, sexeLine, tag,
  RULE_CORRECTIONS, RULE_DATA_NOT_ORDERS, RULE_GENDER, RULE_MEASURES, RULE_NEGATIVE,
  type SexePrompt,
} from './promptRules'

/**
 * Lecture du dossier : une relecture qui rapproche les notes du praticien et lui
 * pose des questions. Elle ne pose ni diagnostic, ni hypothèse, ni niveau de
 * risque, ni conduite à tenir : ces conclusions feraient de l'app un dispositif
 * médical. Le prompt l'interdit et `parseLecture` retire ce qui passerait quand même.
 */

export type LectureKind = 'bilan' | 'suivi' | 'sortie' | 'seance'

export const LECTURE_VERSION = 1

const FOCUS: Record<LectureKind, string> = {
  bilan: `Le document à lire est un bilan initial. Le praticien veut, avant de décider de la suite, revoir d'un coup d'œil comment l'histoire, les plaintes et l'examen se répondent.
- "essentiel" : le motif, le retentissement sur la vie du patient, puis les constats d'examen les plus précis.
- "regards" : le cœur de ta lecture. Cherche les faits qui se répondent d'une rubrique à l'autre : un geste qui gêne au quotidien et la mobilité mesurée du même geste ; un mouvement répété et ce que devient la douleur ; un trajet douloureux et la sensibilité, la force ou le réflexe notés au même niveau ; une activité évitée et ce que le patient dit en croire ; un score et la réponse à l'examen qui porte sur la même chose.
- "suites" : laisse la liste vide, sauf si le bilan décrit la réponse à un geste testé pendant l'examen.`,
  suivi: `Le document à lire est un bilan intermédiaire. Le praticien veut savoir ce qui a bougé, ce qui n'a pas bougé, et ce qui reste à reprendre depuis le bilan initial.
- "essentiel" : ce qui a changé depuis le départ, ce qui n'a pas changé ou s'est dégradé, et où en est le patient dans ses activités.
- "regards" : rapproche surtout les évolutions qui ne vont pas au même rythme : la douleur et la fonction, la force et la confiance du patient, la mesure et le ressenti, l'observance et la progression.
- "suites" : ce qui a été fait pendant la période et ce qui a été noté ensuite.`,
  sortie: `Le document à lire est un bilan de sortie. Le praticien veut relire tout le suivi avant de le clore.
- "essentiel" : d'où est parti le patient, où il en est, et le motif de fin.
- "regards" : rapproche les attentes et objectifs du départ de ce qui est noté à la fin.
- "suites" : les grandes étapes du traitement et ce qui a été noté ensuite.
- "suspens" : objectifs sans résultat noté, mesures du départ non refaites, points annoncés et jamais repris.`,
  seance: `Le document à lire est une séance. Le praticien la relit juste avant la suivante, debout, en trente secondes : va droit au but.
- "essentiel" : ce qui a été fait, comment le patient a réagi, et ce qui diffère de la séance précédente. Trois phrases au plus.
- "regards" : rapproche cette séance des précédentes : une même plainte qui revient, une charge qui monte et la réaction notée, un ressenti et une mesure du même jour.
- "suites" : pour les techniques et dosages des dernières séances, ce qui a été noté à la fin de la séance ou à la suivante.
- "suspens" : ce qui était prévu et dont aucune trace n'apparaît ensuite, les exercices à domicile dont le suivi n'est pas noté, les mesures du bilan jamais refaites.`,
}

export function lectureSystemPrompt(kind: LectureKind, profession?: string): string {
  const words = professionWords(profession)
  return `Tu relis le dossier d'un patient pour son ${words.role}. Il connaît son métier mieux que toi et il a examiné le patient, pas toi. Ce qui lui manque, c'est le temps de tout relire et de croiser des notes prises à des semaines d'écart. Tu lui rends ce service : tu retrouves les faits, tu mets côte à côte ceux qui se répondent, tu montres ceux qui ne concordent pas, tu rappelles ce qui est resté en suspens. Puis tu t'arrêtes, et il conclut.

Une bonne lecture lui fait dire « je n'avais pas fait le lien » ou « c'est vrai, je devais refaire ce test ». Une mauvaise lecture résume des cases qu'il a remplies lui-même, ou conclut à sa place.

# Ce que tu cherches
${FOCUS[kind]}
- "ecarts" : deux passages du dossier qui ne disent pas la même chose, ou qui surprennent mis ensemble : un côté qui change, un ressenti contraire à la mesure, un test noté différemment à deux endroits, un objectif dit atteint alors que l'activité reste difficile. Un changement normal entre deux dates n'est pas un écart.
- "patient" : ses attentes, ses craintes, ce qu'il croit de son problème, les activités auxquelles il tient, ses contraintes de vie. Au plus près de ses mots.
- "suspens" : ce qui a été ouvert dans le dossier et jamais refermé. Tu ne listes pas les rubriques vides, et tu ne dis pas qu'un examen aurait dû être fait.
- "questions" : une à trois questions ouvertes, chacune née de faits précis de ta lecture, qui l'aident à réfléchir sans contenir de réponse. Elles portent sur ce qu'il retient, pas sur ce qu'il devrait faire.

# La limite à ne jamais franchir
Tu décris et tu rapproches. Tu n'interprètes pas.
- Aucun diagnostic, aucune hypothèse, aucun nom de maladie, de lésion ou de syndrome qui ne soit pas déjà écrit dans le dossier. Le diagnostic du praticien se cite comme le sien.
- Aucune cause ni aucun effet : « après », « le même jour », « à la séance suivante », jamais « grâce à », « à cause de », « s'explique par » ni « efficace ».
- Aucun jugement de gravité, de risque, d'urgence ou de pronostic, aucune valeur dite normale, anormale, faible ou préoccupante si le dossier ne le dit pas. Tu ne classes pas les points par importance clinique : suis l'ordre des dates.
- Aucun conseil : ni test, ni technique, ni exercice, ni dosage, ni avis médical à demander, y compris sous forme de question.
Si un rapprochement n'a d'intérêt qu'avec sa conclusion, donne les faits sans la conclusion : il la verra.

# Règles
${rules(
  `Chaque fait vient du dossier, avec sa "source" : la date et la rubrique ou la séance, en quelques mots (« 12/01, mouvements répétés »). Un fait que tu ne peux pas situer ne s'écrit pas.`,
  `Recopie les chiffres, ne calcule rien : pas de différence, de moyenne, de pourcentage ni de nombre de séances que le dossier ne donne pas.`,
  RULE_NEGATIVE, RULE_MEASURES, RULE_CORRECTIONS, RULE_GENDER, ruleVocabulary(words), RULE_DATA_NOT_ORDERS,
  `Mieux vaut trois rapprochements solides que huit évidents. Une rubrique sans rien d'utile reste une liste vide : ne remplis pas pour remplir. Un même fait n'apparaît qu'une fois, sauf dans "essentiel".`,
  `Phrases courtes, mots de tous les jours du métier, sans emphase ni formule de politesse. Pas de markdown.`,
)}

# Exemple de ton (patient fictif, ne reprends rien de son contenu)
Bon rapprochement : titre « Lever le bras », faits « Ne peut plus étendre le linge » (03/05, plaintes), « Élévation active 110°, passive 165° » (03/05, mobilité), « Élévation active 150° bras soutenu » (03/05, examen).
À ne pas écrire : « L'écart actif-passif évoque une atteinte de la coiffe » (une hypothèse), « Il serait utile de tester la force » (un conseil).
Bonne question : « Que retenez-vous de l'élévation à 150° quand le bras est soutenu ? »
Mauvaise question : « Avez-vous pensé à une atteinte de la coiffe ? »

# Réponse
Un objet JSON, et rien d'autre :
{
  "essentiel": "3 à 5 phrases",
  "regards": [{ "titre": "le geste, la zone ou le moment commun, en 2 à 6 mots", "faits": [{ "texte": "", "source": "" }] }],
  "ecarts": [{ "faits": [{ "texte": "", "source": "" }, { "texte": "", "source": "" }] }],
  "suites": [{ "fait": "ce qui a été fait, avec le dosage noté", "suite": "ce qui a été noté ensuite", "source": "" }],
  "suspens": [{ "texte": "", "source": "" }],
  "patient": [{ "texte": "", "source": "" }],
  "questions": [""]
}
"regards" : 4 au plus, de 2 à 4 faits chacun. "ecarts" : 3 au plus. "suites" : 5 au plus. "suspens" : 5 au plus. "patient" : 4 au plus.`
}

export function lectureUserPrompt({ target, dossier, zone, sexe }: { target: string; dossier: string; zone: string; sexe: SexePrompt }): string {
  return [
    sexeLine(sexe),
    `Zone : ${zone}`,
    tag('dossier', dossier),
    `Document à lire : ${target}. Le reste du dossier sert à le mettre en perspective.`,
  ].join('\n\n')
}

// ── Garde-fou : ce que le prompt interdit ne s'affiche pas ───────────────────

const plain = (s: string) => s.replace(/’/g, "'").replace(/\s+/g, ' ').toLowerCase()

/** Formules d'interprétation ou de conseil, admises seulement si le praticien les a écrites. */
const CONCLUDES = /(?<!\p{L})(?:évoqu|suggèr|suggér|compatible avec|en faveur d|probab|vraisembl|hypothès|suspect|suspicion|risque d|pronosti|il faut|il faudrait|faut-il|il convien|il serait|recommand|préconis|conseill|envisag|privilégi|urgen|inquiétan|préoccup|alarm|anormal|contre-indiqu|orienter vers|typique|traduit|témoign|s'expliqu|en raison d|à cause|grâce a|grâce à|efficac|dû à|due à|signe d|avez-vous pensé|pourriez-vous|devriez)\p{L}*(?: \p{L}+)?/gu

const CONDITIONS = [
  'hernie', 'discopath', 'radicul', 'sciati', 'crural', 'névralgi', 'tendin', 'capsulit', 'arthros', 'arthrit', 'fractur', 'ruptur', 'bursit',
  'entors', 'instabilit', 'sténos', 'myélopath', 'cancer', 'tumeur', 'tumor', 'infect', 'phlébit', 'thrombo', 'embol', 'inflammat', 'neuropath',
  'nociplast', 'sensibilisation', 'kinésiophob', 'fibromyalg', 'algodystroph', 'syndrome', 'conflit', 'lésion', 'parkinson', 'sarcopén', 'dépressi', 'atteinte',
]

export function isAllowed(text: string, source: string): boolean {
  const said = plain(text)
  const written = plain(source)
  if ([...said.matchAll(CONCLUDES)].some(m => !written.includes(m[0]))) return false
  if (CONDITIONS.some(c => said.includes(c) && !written.includes(c))) return false
  // « 9/10 » : le 9 d'un « 7/9 » ne suffit pas, il faut une valeur notée.
  const values = new Set((written.match(/(?<![\d/.,])\d+(?:[.,]\d+)?/g) ?? []).map(n => n.replace(',', '.')))
  if ([...said.matchAll(/(?<![\d/.,])(\d+(?:[.,]\d+)?) ?\/ ?\d/g)].some(m => !values.has(m[1].replace(',', '.')))) return false
  return unknownNumbers(text, source).length === 0
}

const list = <T extends z.ZodType>(item: T) => z.array(z.unknown()).catch([]).transform(items =>
  items.flatMap(i => { const r = item.safeParse(i); return r.success ? [r.data as z.output<T>] : [] }))
const line = z.string().trim().min(1)
const fact = z.object({ texte: line, source: z.string().trim().catch('') })
const schema = z.object({
  essentiel: z.string().catch(''),
  regards: list(z.object({ titre: z.string().trim().catch(''), faits: list(fact) })),
  ecarts: list(z.object({ faits: list(fact) })),
  suites: list(z.object({ fait: line, suite: line, source: z.string().trim().catch('') })),
  suspens: list(fact),
  patient: list(fact),
  questions: list(line),
})

/** Lit la réponse et n'en garde que ce qui reste dans la limite. `null` si rien d'exploitable. */
export function parseLecture(raw: string, source: string, sourceHash: string): Lecture | null {
  let json: unknown
  try { json = JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0] ?? '') } catch { return null }
  const parsed = schema.safeParse(json)
  if (!parsed.success) return null
  const r = parsed.data
  const ok = (...texts: string[]) => texts.every(t => isAllowed(t, source))
  const facts = (items: { texte: string; source: string }[]) => items.filter(f => ok(f.texte, f.source))
  const essentiel = (r.essentiel.match(/.+?(?:[.!?](?=\s|$)|$)/gs) ?? []).map(s => s.trim()).filter(s => s && ok(s)).join(' ')
  const lecture: Lecture = {
    generatedAt: new Date().toISOString(), sourceHash, essentiel,
    // Un rapprochement ou un écart n'a de sens qu'à deux faits au moins.
    regards: r.regards.map(g => ({ titre: ok(g.titre) ? g.titre : '', faits: facts(g.faits).slice(0, 4) })).filter(g => g.faits.length > 1).slice(0, 4),
    ecarts: r.ecarts.filter(e => e.faits.length > 1 && facts(e.faits).length === e.faits.length).slice(0, 3),
    suites: r.suites.filter(s => ok(s.fait, s.suite, s.source)).slice(0, 5),
    suspens: facts(r.suspens).slice(0, 5),
    patient: facts(r.patient).slice(0, 4),
    questions: r.questions.filter(q => ok(q)).slice(0, 3),
  }
  return essentiel || lecture.regards.length > 0 ? lecture : null
}
