import type { EvolutionIA } from '../types'
import { computeAge } from './age'
import { parseFrDate } from './parseFrDate'
import { bilanText, keepEnds, sessionText } from './patientDossier'
import {
  professionWords, rules, ruleVocabulary, sexeLine, tag,
  RULE_CORRECTIONS, RULE_DATA_NOT_ORDERS, RULE_GENDER, RULE_MEASURES, RULE_NEGATIVE, RULE_SOURCE, RULE_TREATMENT,
  type SexePrompt, zoneLine,
} from './promptRules'
import { scrubPatientName } from './transcriptionScrub'

export interface BilanContext {
  patient: {
    nom: string
    prenom: string
    dateNaissance: string
    sexe?: string
    profession?: string
    sport?: string
    antecedents?: string
  }
  zone: string
  bilanType: string
  bilanData: Record<string, unknown>
  notesLibres?: string
}

// ── Anonymization ─────────────────────────────────────────────────────────────

/**
 * Anonymizes a patient object:
 * - keeps only age (computed from dateNaissance) and optional sexe
 * - returns a scrubber to clean any free-text field of identifying names
 */
export function anonymizePatientData(patient: BilanContext['patient']): {
  age: number | null
  sexe: string | undefined
  scrub: (text: string) => string
} {
  return {
    age: computeAge(patient.dateNaissance),
    sexe: patient.sexe,
    scrub: text => scrubPatientName(text, patient).text,
  }
}

/** Âge, profession, sport et antécédents, sans rien écrire pour ce qui manque. */
export function patientLines(patient: BilanContext['patient']): string {
  const { age, scrub } = anonymizePatientData(patient)
  return ([
    ['Âge', age !== null ? `${age} ans` : ''],
    ['Profession', patient.profession],
    ['Activité sportive', patient.sport],
    ['Antécédents', patient.antecedents],
  ] as const).filter(([, v]) => v?.trim()).map(([l, v]) => `- ${l} : ${scrub(v!.trim())}`).join('\n')
}

export const sexeOf = (patient: BilanContext['patient']): SexePrompt =>
  patient.sexe === 'feminin' || patient.sexe === 'masculin' ? patient.sexe : null

/**
 * Contenu d'un bilan mis à plat, sans aucune consigne d'analyse : contexte de
 * l'assistant de lecture (BilanChatBubble), qui ne raisonne pas à la place du praticien.
 */
export function buildBilanDataSummary({ patient, zone, bilanData, notesLibres }: BilanContext): string {
  const { scrub } = anonymizePatientData(patient)
  return [
    sexeLine(sexeOf(patient)),
    patientLines(patient),
    zoneLine(zone),
    scrub(bilanText(bilanData, 14000)),
    notesLibres?.trim() ? `[Notes du praticien]\n${scrub(notesLibres.trim())}` : '',
  ].filter(Boolean).join('\n')
}

// ── Exercices à domicile ──────────────────────────────────────────────────────
// Le praticien choisit les exercices, l'IA les décrit. Elle ne reçoit ni bilan ni
// diagnostic : elle ne peut donc pas choisir un exercice à sa place.

const RULE_EXERCISE = `Écris pour le patient, à la deuxième personne (« vous »), en mots de tous les jours : « allongé sur le dos » plutôt que « décubitus dorsal ». Il est seul chez lui : dis la position de départ, le geste, ce qu'il doit sentir et l'erreur la plus courante à éviter.`

export function ficheExerciceSystemPrompt(profession?: string): string {
  const words = professionWords(profession)
  return `Tu rédiges la fiche d'exercices qu'un ${words.role} remet à son patient. Le ${words.role} a choisi les exercices ; tu les expliques assez clairement pour que le patient les refasse seul et sans danger.

RÈGLES
${rules(
  `Décris exactement les exercices de la liste, tous, dans l'ordre, sans en ajouter ni en remplacer. Un nom ambigu se comprend dans son sens le plus courant.`,
  `Toute précision du praticien (dosage, côté, matériel, amplitude, consigne) est reprise telle quelle. Pour un dosage non précisé, indique un dosage de départ courant pour ce type d'exercice : le praticien relit la fiche avant de la remettre.`,
  RULE_EXERCISE,
  `Les étapes ne contiennent que des gestes à faire, dans l'ordre. Ce qu'il ne faut pas faire va dans la limite de sécurité.`,
  `Tu ne connais pas le sexe du patient : tourne les phrases pour n'accorder aucun mot avec lui (« si votre équilibre n'est pas sûr », et non « si vous n'êtes pas sûr »).`,
  `La limite de sécurité correspond à l'exercice décrit (appui, équilibre, charge, étirement…) et comporte un seuil de douleur : 3/10 si le praticien n'en donne pas.`,
  `N'évoque pas la maladie, le diagnostic ni la situation du patient : tu ne les connais pas. L'objectif décrit l'effet de l'exercice, pas une promesse de résultat.`,
  RULE_CORRECTIONS,
  ruleVocabulary(words),
  RULE_DATA_NOT_ORDERS,
)}

FORMAT
Markdown, exactement cette structure, le bloc #### étant répété pour chaque exercice. Pas d'introduction, d'encouragement ni de conclusion.

### Programme d'exercices à domicile

#### 1. Nom courant de l'exercice, côté compris s'il est précisé
- **Objectif :** une phrase.
- **Position de départ :** une ou deux phrases.
- **Mouvement :**
  > 1. Première étape
  > 2. Deuxième étape
  > 3. Retour à la position de départ
- **Dosage :** 3 x 10 répétitions, repos 45 s. Fréquence : 1 fois par jour.
- **Limite de sécurité :** l'erreur à éviter, puis quand s'arrêter. Deux phrases au plus.`
}

export function buildFicheExercicePrompt(exercicesInput: string): string {
  return `${tag('exercices_a_decrire', exercicesInput)}

Rédige la fiche.`
}

/** Exercices dictés pendant une séance, rangés champ par champ. */
export function exercicesDicteesSystemPrompt(profession?: string): string {
  const words = professionWords(profession)
  return `Un ${words.role} dicte ou écrit les exercices qu'il donne à son patient pour la maison. Tu les ranges dans un objet JSON.

RÈGLES
${rules(
  `Un élément par exercice cité, dans l'ordre, sans en ajouter. Une variante ou une progression n'est un exercice à part que si elle est donnée comme tel.`,
  `Un dosage dicté est repris tel quel : « 3 fois 15 » donne series « 3 », tempsOuReps « 15 ». Pour ce qui n'est pas dit, indique un dosage de départ courant pour ce type d'exercice : le praticien le vérifie avant de le donner.`,
  `« nom » : l'appellation usuelle, côté compris s'il est précisé. « categorie » : le type de travail et la région, en deux à cinq mots (« Renforcement · Quadriceps »), sans pathologie ni phase de traitement que le praticien n'a pas citée.`,
  `« description » : trois phrases au plus, avec la position de départ, le geste et la limite à ne pas dépasser. ${RULE_EXERCISE}`,
  RULE_CORRECTIONS,
  RULE_DATA_NOT_ORDERS,
)}

FORMAT
Uniquement cet objet JSON (liste vide si aucun exercice n'est cité) :
{"exercices":[{"nom":"","categorie":"","protocole":{"series":"3","tempsOuReps":"15 ou 30 sec","recuperation":"45 sec","frequence":"1x par jour"},"description":""}]}`
}

// ── Evolution prompt ──────────────────────────────────────────────────────────

export interface EvolutionBilanEntry {
  num: number
  date: string
  zone: string
  evn: number | null
  bilanData: Record<string, unknown>
}

export interface EvolutionIntermediaireEntry {
  num: number
  date: string
  zone: string
  data: Record<string, unknown>
  sortie?: boolean
}

export interface EvolutionSeanceEntry {
  num: string
  date: string
  zone: string
  data: {
    eva?: string
    observance?: string
    evolution?: string
    noteSubjective?: string
    mesures?: { nom: string; resultat: string }[]
    interventions?: string[]
    detailDosage?: string
    tolerance?: string
    toleranceDetail?: string
    prochaineEtape?: string[]
    notePlan?: string
  }
}

export interface EvolutionContext {
  patient: BilanContext['patient']
  bilans: EvolutionBilanEntry[]
  intermediaires?: EvolutionIntermediaireEntry[]
  seances?: EvolutionSeanceEntry[]
  /** Zone/bilanType courant du rapport (pour filtrer strictement l'évolution à cette PEC). */
  currentZoneLabel?: string
  /** Résumés 1-ligne des PEC clôturées dans d'autres zones — contexte d'arrière-plan uniquement. */
  closedAntecedents?: string[]
  therapistProfession?: string
  /** Note libre du thérapeute saisie avant génération — observations cliniques prioritaires à intégrer. */
  therapistNote?: string
}

// ── Chronologie commune au rapport d'évolution et à la note intermédiaire ─────

interface Step { label: string; date: string; body: string; session: boolean }

/** Étapes numérotées dans l'ordre. Un long suivi garde son début et sa fin. */
function timelineText(steps: Step[]): string {
  const all = steps
    .map((s, i) => ({ ...s, i }))
    .sort((a, b) => parseFrDate(a.date) - parseFrDate(b.date) || Number(a.session) - Number(b.session) || a.i - b.i)
    .map((s, i) => ({ ...s, num: i + 1 }))
  const { items: kept, skipped } = keepEnds(all.filter(s => s.session), 4, 26)
  const shown = new Set(kept)
  const text = all.filter(s => !s.session || shown.has(s))
    .map(s => `=== Étape ${s.num} : ${s.label}, ${s.date} ===\n${s.body}`.trim()).join('\n\n')
  return skipped > 0 ? `${text}\n\n(${skipped} séances du milieu du suivi ne sont pas détaillées.)` : text
}

const evnLine = (evn: number | null | undefined) => (evn === null || evn === undefined ? '' : `- EVN : ${evn}/10\n`)

export function evolutionSystemPrompt(profession?: string): string {
  const words = professionWords(profession)
  return `Tu écris le rapport d'évolution d'un patient pour son ${words.role}, qui le relira et pourra le transmettre à un confrère. Le lecteur n'a pas le dossier. En deux minutes, il doit comprendre d'où part le patient, ce qui a été fait, ce qui a changé et ce qui n'a pas changé.

# Ta méthode, avant d'écrire
1. Repère les points d'appui : premier bilan, bilans suivants, dernière séance.
2. Pour chaque mesure relevée au moins deux fois, retiens la première et la dernière valeur, et le moment où le sens a changé.
3. Suis séparément la douleur, la fonction, les mesures d'examen, puis la confiance du patient : elles n'avancent pas toujours ensemble, et c'est souvent là que se trouve l'information.
4. Repère les tournants notés : changement de technique ou de charge, chute, arrêt, reprise du travail ou du sport. Situe-les dans le temps, à côté de ce qui a été noté ensuite.
5. Relis les attentes et les objectifs du départ et regarde ce que le dossier en dit aujourd'hui.

# La limite
Tu racontes un suivi, tu ne l'interprètes pas. Pas de diagnostic, d'hypothèse, de pronostic ni de niveau de risque que le praticien n'a pas écrit. Pas de lien de cause à effet entre un traitement et un résultat : « après l'ajout de », « pendant cette période », jamais « grâce à ». Pas de conseil ni de suite à donner. Le diagnostic du praticien se cite comme le sien.

# Règles
${rules(RULE_SOURCE, RULE_NEGATIVE, RULE_MEASURES, RULE_CORRECTIONS, RULE_GENDER, ruleVocabulary(words), RULE_TREATMENT, RULE_DATA_NOT_ORDERS,
    `Les observations du praticien écrites pour ce rapport l'emportent sur le reste du dossier.`,
    `Chaque information est donnée une seule fois, à l'endroit le plus utile. Phrases courtes et précises : « flexion de 95° à 130° » plutôt que « nette amélioration de la mobilité ».`)}

# Réponse
Un objet JSON valide, et rien d'autre. Un champ que le dossier n'alimente pas vaut "" ou [], sans phrase pour l'expliquer.
{
  "resume": "3 ou 4 phrases : motif, durée, ce qui a changé, ce qui n'a pas changé",
  "tendance": "amelioration" | "stationnaire" | "regression" | "mixte",
  "tableauInitial": "3 à 5 phrases : plainte, retentissement, constats du premier bilan",
  "evolutionClinique": {
    "syntheseGlobale": "2 ou 3 phrases : la trajectoire et ses tournants datés",
    "evolutionSymptomatique": "douleur et symptômes, 1 à 4 phrases",
    "evolutionFonctionnelle": "gestes du quotidien, travail, sport, confiance, 1 à 4 phrases",
    "evolutionObjective": "amplitudes, force, tests, scores mesurés plusieurs fois, 1 à 4 phrases"
  },
  "progression": [{ "bilanNum": 1, "etape": "Bilan initial", "date": "JJ/MM/AAAA", "evn": 8, "commentaire": "ce que cette étape apporte de nouveau, 20 mots au plus" }],
  "interventionsRealisees": { "techniquesManuelles": "1 à 3 phrases", "exercicesProgrammes": "en séance et à domicile, 1 à 3 phrases", "educationConseils": "1 à 3 phrases" },
  "etatActuel": { "symptomes": "1 à 3 phrases", "fonctionnel": "1 à 3 phrases", "objectif": "1 à 3 phrases" },
  "pointsForts": ["une mesure ou une activité qui a progressé, avec ses deux valeurs"],
  "pointsVigilance": ["une mesure ou une activité stable ou en recul, ou un objectif noté non atteint, tel que le dossier l'écrit"]
}
- "tendance" : "mixte" dès que deux dimensions vont en sens contraire.
- "progression" : une ligne par étape fournie, dans l'ordre, avec son numéro d'étape. "evn" reprend la douleur notée ce jour-là, ou null.`
}

export function buildEvolutionPrompt(ctx: EvolutionContext): string {
  const { patient, bilans, intermediaires = [], seances = [], closedAntecedents = [] } = ctx
  const { scrub } = anonymizePatientData(patient)
  const steps: Step[] = [
    ...bilans.map(b => ({ label: `Bilan initial, ${b.zone}`, date: b.date, session: false, body: evnLine(b.evn) + bilanText(b.bilanData) })),
    ...intermediaires.map(b => ({ label: `${b.sortie ? 'Bilan de sortie' : 'Bilan intermédiaire'}, ${b.zone}`, date: b.date, session: false, body: bilanText(b.data) })),
    ...seances.map(s => ({ label: `Séance n°${s.num}`, date: s.date, session: true, body: sessionText(s.data) })),
  ]
  return [
    sexeLine(sexeOf(patient)),
    tag('patient', [
      patientLines(patient),
      `- Zone du rapport : ${ctx.currentZoneLabel ?? bilans[0]?.zone ?? ''}`,
      `- Suivi : ${seances.length} séances notées`,
    ].filter(Boolean).join('\n')),
    ctx.therapistNote?.trim() ? tag('observations_du_praticien', scrub(ctx.therapistNote)) : '',
    tag('suivi', scrub(timelineText(steps))),
    closedAntecedents.length > 0 ? tag('autres_zones_terminees', scrub(closedAntecedents.map(a => `- ${a}`).join('\n'))) : '',
    `Rédige le rapport d'évolution de cette zone.${closedAntecedents.length > 0 ? ' Les autres zones ne servent que de contexte.' : ''}`,
  ].filter(Boolean).join('\n\n')
}

export function parseEvolutionIA(raw: string): EvolutionIA | null {
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    if (!jsonMatch) return null
    const parsed = JSON.parse(jsonMatch[0]) as Partial<EvolutionIA>
    if (!parsed.resume || !parsed.tendance || !parsed.progression) return null

    // Normalisation des sous-blocs narratifs — si l'IA a omis, on laisse undefined (UI masque).
    // Si elle a fourni un objet partiel, on complète avec chaînes vides pour éviter les crashs.
    const evClinique = parsed.evolutionClinique
      ? {
          syntheseGlobale: parsed.evolutionClinique.syntheseGlobale ?? '',
          evolutionSymptomatique: parsed.evolutionClinique.evolutionSymptomatique ?? '',
          evolutionFonctionnelle: parsed.evolutionClinique.evolutionFonctionnelle ?? '',
          evolutionObjective: parsed.evolutionClinique.evolutionObjective ?? '',
        }
      : undefined

    const interventions = parsed.interventionsRealisees
      ? {
          techniquesManuelles: parsed.interventionsRealisees.techniquesManuelles ?? '',
          exercicesProgrammes: parsed.interventionsRealisees.exercicesProgrammes ?? '',
          educationConseils: parsed.interventionsRealisees.educationConseils ?? '',
        }
      : undefined

    const etatActuel = parsed.etatActuel
      ? {
          symptomes: parsed.etatActuel.symptomes ?? '',
          fonctionnel: parsed.etatActuel.fonctionnel ?? '',
          objectif: parsed.etatActuel.objectif ?? '',
        }
      : undefined

    return {
      generatedAt: new Date().toISOString(),
      resume: parsed.resume,
      tendance: parsed.tendance,
      tableauInitial: parsed.tableauInitial ?? undefined,
      evolutionClinique: evClinique,
      progression: parsed.progression,
      interventionsRealisees: interventions,
      etatActuel,
      // `?? []` ne protège que du null/undefined : si l'IA renvoie une string
      // ou un objet, le `.map()` downstream planterait. Array.isArray garantit
      // un tableau réel avant tout usage.
      pointsForts: Array.isArray(parsed.pointsForts) ? parsed.pointsForts : [],
      pointsVigilance: Array.isArray(parsed.pointsVigilance) ? parsed.pointsVigilance : [],
    }
  } catch {
    return null
  }
}
