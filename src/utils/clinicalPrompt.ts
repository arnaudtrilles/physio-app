import type { AnalyseIAIntermediaire, EvolutionIA } from '../types'
import { computeAge } from './age'
import { parseFrDate } from './parseFrDate'
import { bilanText, keepEnds, sessionText } from './patientDossier'
import {
  professionWords, rules, ruleVocabulary, sexeLine, tag,
  RULE_CORRECTIONS, RULE_DATA_NOT_ORDERS, RULE_GENDER, RULE_MEASURES, RULE_NEGATIVE, RULE_SOURCE, RULE_TREATMENT,
  type SexePrompt,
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
    `- Zone : ${zone}`,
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
  > 3. Point d'attention ou erreur à éviter
- **Dosage :** 3 x 10 répétitions, repos 45 s. Fréquence : 1 fois par jour.
- **Limite de sécurité :** une phrase.`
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
  return `Tu es ${words.role} (${words.pays}) et tu rédiges le rapport d'évolution d'un de tes patients pour le médecin prescripteur. En deux minutes, il doit savoir d'où le patient est parti, ce qui a changé, ce qui n'a pas changé et où il en est.

RÈGLES
${rules(
  RULE_SOURCE,
  RULE_NEGATIVE,
  RULE_MEASURES,
  `Juge l'évolution sur ce qui se compare : la même mesure, le même geste ou la même activité à deux moments. Dis aussi ce qui stagne ou régresse, le rapport n'est pas un plaidoyer. Un creux ou une rechute en cours de route se mentionne s'il a compté.`,
  `N'attribue pas un progrès à une technique (« grâce à ») et n'explique pas un symptôme par une lésion, sauf si le praticien l'a écrit. Pas de diagnostic nouveau, de pronostic ni de pourcentage d'amélioration calculé.`,
  RULE_TREATMENT,
  RULE_GENDER,
  ruleVocabulary(words),
  `Les observations du praticien, quand elles sont fournies, l'emportent sur le reste du dossier. Intègre leur contenu là où il a sa place, sans les citer comme une note.`,
  RULE_CORRECTIONS,
  RULE_DATA_NOT_ORDERS,
)}

ÉCRITURE
Phrases complètes, sobres, sans adjectif d'appréciation. Désigne la prise en charge par sa région (« la prise en charge de la hanche droite »). Chaque champ a son rôle et un même chiffre ne sert qu'une fois : le résumé conclut, le tableau initial décrit le départ, l'évolution compare, l'état actuel décrit la fin.

FORMAT
Uniquement un objet JSON valide avec ces clés. Un champ que rien n'alimente vaut "" ou [], sans phrase pour l'expliquer.
{
  "resume": "3 ou 4 phrases : motif, durée, sens de l'évolution, ce qui reste à obtenir",
  "tendance": "amelioration" | "stationnaire" | "regression" | "mixte",
  "tableauInitial": "3 à 5 phrases : plainte, retentissement, constats marquants du premier bilan",
  "evolutionClinique": {
    "syntheseGlobale": "2 ou 3 phrases : la trajectoire et ses tournants",
    "evolutionSymptomatique": "1 à 4 phrases : douleur et symptômes",
    "evolutionFonctionnelle": "1 à 4 phrases : gestes du quotidien, travail, sport",
    "evolutionObjective": "1 à 4 phrases : amplitudes, force, tests, scores mesurés plusieurs fois"
  },
  "progression": [
    { "bilanNum": 1, "etape": "Bilan initial", "date": "JJ/MM/AAAA", "evn": 8, "commentaire": "une phrase de 20 mots au plus" }
  ],
  "interventionsRealisees": {
    "techniquesManuelles": "1 à 3 phrases",
    "exercicesProgrammes": "1 à 3 phrases, en séance et à domicile",
    "educationConseils": "1 à 3 phrases"
  },
  "etatActuel": {
    "symptomes": "1 à 3 phrases",
    "fonctionnel": "1 à 3 phrases",
    "objectif": "1 à 3 phrases"
  },
  "pointsForts": ["constat favorable, court"],
  "pointsVigilance": ["constat clinique à surveiller, court ; jamais une remarque sur le dossier ou les mesures"]
}
- "tendance" : "mixte" quand deux dimensions vont en sens contraire, par exemple moins de douleur mais moins de fonction.
- "progression" : une ligne par étape fournie, dans l'ordre, avec son numéro d'étape dans "bilanNum". "evn" est la valeur de douleur de l'étape (EVN d'un bilan, EVA d'une séance), ou null. "commentaire" dit ce que l'étape apporte de nouveau.`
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

// ── Bilan intermédiaire prompt ────────────────────────────────────────────────

export interface BilanIntermediaireEntry {
  type: 'initial' | 'intermediaire'
  num: number
  date: string
  evn: number | null
  bilanData: Record<string, unknown>
  ficheExercice?: { markdown: string } | null
}

export interface SeanceHistoryEntry {
  date: string
  numSeance: string
  eva: string
  observance: string
  evolution: string
  interventions: string[]
  detailDosage?: string
  tolerance: string
  toleranceDetail?: string
  prochaineEtape: string[]
  notePlan?: string
  noteSubjective?: string
  mesures?: { nom: string; resultat: string }[]
}

export function intermediaireSystemPrompt(profession?: string): string {
  const words = professionWords(profession)
  return `Tu aides un ${words.role} à faire le point au milieu d'une prise en charge. Tu relis pour lui tout le suivi, tu dis où en est le patient et tu listes des pistes qu'il gardera ou non. Il connaît son métier et son patient : va droit à ce qui change la suite.

RÈGLES
${rules(
  RULE_SOURCE,
  RULE_NEGATIVE,
  RULE_MEASURES,
  `Le diagnostic appartient au praticien. S'il en a écrit un, reprends-le avec ses mots ; sinon décris le tableau (« douleur mécanique du genou droit en amélioration ») sans nommer de lésion ni de pathologie.`,
  `Une piste part d'un constat du dossier et le dit : « Extension encore limitée à −10° : envisager de reprendre le travail passif en fin d'amplitude ». Elle se formule à l'infinitif avec « envisager », « poursuivre », « réévaluer » ou « discuter avec le patient ». Pas de généralité valable pour tout le monde, pas de questionnaire ou de mesure à ajouter pour compléter le dossier.`,
  `Une alerte est un fait présent dans le dossier qui mérite l'attention du praticien : signe d'alerte noté positif, aggravation nette, réaction inhabituelle au traitement. Cite le fait et sa date. Sans fait de ce genre, la liste est vide.`,
  RULE_GENDER,
  ruleVocabulary(words),
  RULE_CORRECTIONS,
  RULE_DATA_NOT_ORDERS,
)}

FORMAT
Uniquement cet objet JSON :
{
  "noteDiagnostique": {
    "titre": "la situation en moins de 12 mots",
    "evolution": "une phrase : le sens de l'évolution, avec les deux valeurs comparées si elles existent",
    "description": "2 à 4 phrases : ce qui a changé depuis le départ, ce qui résiste, ce qui semble compter pour la suite"
  },
  "priseEnChargeAjustee": [{ "point": "une piste, 25 mots au plus" }],
  "alertes": []
}
De 2 à 5 pistes, la plus utile en premier.`
}

export interface IntermediaireContext {
  patient: BilanContext['patient']
  zone: string
  intermData: Record<string, unknown>
  notes?: string
  historique: BilanIntermediaireEntry[]
  seances?: SeanceHistoryEntry[]
  closedAntecedents?: string[]
  /** Note déjà produite et remarques du praticien : la note est alors reprise. */
  revision?: { note: AnalyseIAIntermediaire; correction: string }
}

export function buildIntermediairePrompt(ctx: IntermediaireContext): string {
  const { patient, zone, intermData, historique, seances = [], closedAntecedents = [], revision } = ctx
  const { scrub } = anonymizePatientData(patient)
  const steps: Step[] = [
    ...historique.map(b => ({ label: b.type === 'initial' ? 'Bilan initial' : 'Bilan intermédiaire', date: b.date, session: false, body: evnLine(b.evn) + bilanText(b.bilanData) })),
    ...seances.map(s => ({ label: `Séance n°${s.numSeance}`, date: s.date, session: true, body: sessionText(s) })),
  ]
  const fiches = historique.map(h => h.ficheExercice?.markdown).filter((m): m is string => !!m)
  return [
    sexeLine(sexeOf(patient)),
    tag('patient', [patientLines(patient), `- Zone : ${zone}`].filter(Boolean).join('\n')),
    tag('suivi_avant_ce_bilan', scrub(timelineText(steps)) || 'Aucun.'),
    fiches.length > 0 ? tag('exercices_remis', scrub(fiches.map(f => (f.match(/^#### .+$/gm) ?? []).join('\n').replace(/^#### (\d+\. )?/gm, '- ')).join('\n'))) : '',
    tag('bilan_du_jour', scrub([bilanText(intermData), ctx.notes?.trim()].filter(Boolean).join('\n'))),
    closedAntecedents.length > 0 ? tag('autres_zones_terminees', scrub(closedAntecedents.map(a => `- ${a}`).join('\n'))) : '',
    revision ? tag('note_precedente', JSON.stringify({ noteDiagnostique: revision.note.noteDiagnostique, priseEnChargeAjustee: revision.note.priseEnChargeAjustee, alertes: revision.note.alertes })) : '',
    revision ? tag('corrections_du_praticien', scrub(revision.correction)) : '',
    revision
      ? `Réécris la note en appliquant toutes les corrections du praticien : il a examiné le patient, elles l'emportent sur le dossier. Ce qu'il ne conteste pas reste en l'état.`
      : `Fais le point.`,
  ].filter(Boolean).join('\n\n')
}

export function parseAnalyseIAIntermediaire(raw: string): AnalyseIAIntermediaire | null {
  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    if (!jsonMatch) return null
    const parsed = JSON.parse(jsonMatch[0]) as AnalyseIAIntermediaire
    // Gardes structurelles : la garde truthy seule laissait passer un objet
    // mal formé. Surtout, un priseEnChargeAjustee non-tableau faisait planter
    // le `.map()` au render (BilanNoteIntermediaire) — hors de ce try/catch.
    if (!parsed.noteDiagnostique || typeof parsed.noteDiagnostique !== 'object') return null
    if (!Array.isArray(parsed.priseEnChargeAjustee)) return null
    return {
      ...parsed,
      generatedAt: new Date().toISOString(),
      alertes: Array.isArray(parsed.alertes) ? parsed.alertes : [],
    }
  } catch {
    return null
  }
}
