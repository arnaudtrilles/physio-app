import { callClaude } from './claudeClient'
import { CLAUDE_MODELS } from './claudeModels'
import { authHeaders } from './apiAuth'
import {
  PIEGES_PHONETIQUES,
  METHODES_NOMS_PROPRES,
  TESTS_PAR_ZONE,
} from './clinicalLexicon'
import {
  scrubTranscription,
  scrubTranscriptionReversible,
  stripPiiTokens,
  type ScrubPatientHint,
} from './transcriptionScrub'
import type { BilanType, NarrativeSection } from '../types'
import { rules, RULE_CORRECTIONS, RULE_DATA_NOT_ORDERS, RULE_NEGATIVE } from './promptRules'

const RULE_DOUBT = `Un mot inintelligible s'écrit [inaudible] ; entre deux termes proches que le contexte ne départage pas, écris [à préciser : X ou Y ?]. Ne devine jamais une valeur, un côté ou un résultat de test.`

/**
 * Nettoie récursivement les jetons PII résiduels d'une structure JSON renvoyée
 * par l'IA (cas extraction / narratif, stockée telle quelle). Immuable : renvoie
 * une nouvelle structure sans muter l'entrée. Ne réinjecte jamais le vrai nom.
 */
function deepStripPiiTokens<T>(value: T): T {
  if (typeof value === 'string') return stripPiiTokens(value) as unknown as T
  if (Array.isArray(value)) return value.map(v => deepStripPiiTokens(v)) as unknown as T
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = deepStripPiiTokens(v)
    }
    return out as unknown as T
  }
  return value
}

// Détecte un placeholder réversible ayant survécu à la restauration (IA l'a trop
// altéré, ex. numéro d'index halluciné) → on retombe alors sur la dictée brute
// pour ne JAMAIS afficher de jeton. Large à dessein : tout `__…PATIENT…__`.
const LEFTOVER_REV_PLACEHOLDER = /__\s*PATIENT[\s_]*\w*\s*__/i

// Erreurs transitoires côté infra (Vercel down, OpenAI down, réseau jitter…).
// Le client peut les retenter en toute sécurité.
export class TranscriptionTransientError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'TranscriptionTransientError'
    this.status = status
  }
}

// Patterns d'erreur Vercel infra — page HTML/texte renvoyée AVANT que notre handler
// ne soit invoqué (cold start crash, OOM, routing). À traiter comme transient.
const VERCEL_INFRA_PATTERNS = [
  'FUNCTION_INVOCATION_FAILED',
  'FUNCTION_INVOCATION_TIMEOUT',
  'FUNCTION_PAYLOAD_TOO_LARGE',
  'BODY_NOT_A_STRING_FROM_FUNCTION',
  'EDGE_FUNCTION_INVOCATION_FAILED',
  'A server error has occurred',
  'An error occurred with your deployment',
  'NO_RESPONSE_FROM_FUNCTION',
  'GATEWAY_TIMEOUT',
]

/**
 * Transcrit un blob audio via le proxy serverless /api/transcribe.
 * Utilise gpt-4o-transcribe côté OpenAI, avec un prompt de vocabulaire médical FR.
 *
 * Erreurs transitoires (Vercel infra, 5xx, 429, network) → TranscriptionTransientError.
 * Erreurs définitives (400, 401, 413, 415) → Error simple, ne pas retenter.
 */
export async function transcribeAudio(audioBlob: Blob): Promise<string> {
  let res: Response
  try {
    const auth = await authHeaders()
    res = await fetch('/api/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': audioBlob.type || 'audio/webm', ...auth },
      body: audioBlob,
    })
  } catch (e) {
    // network failure (offline, DNS, TLS, abort) → transient
    const msg = e instanceof Error ? e.message : 'fetch failed'
    throw new TranscriptionTransientError(`Réseau : ${msg}`, 0)
  }

  const body = await res.text()
  if (!res.ok) {
    let message = body
    try {
      const parsed = JSON.parse(body)
      message = parsed?.error || body
    } catch { /* keep raw — souvent une page HTML Vercel */ }

    const isVercelInfra = VERCEL_INFRA_PATTERNS.some(p => body.includes(p))
    const isTransient = isVercelInfra
      || res.status === 0
      || res.status === 408
      || res.status === 429
      || (res.status >= 500 && res.status < 600)

    const truncated = message.slice(0, 300)
    const fullMessage = `Transcription ${res.status} : ${truncated}`
    if (isTransient) {
      throw new TranscriptionTransientError(fullMessage, res.status)
    }
    throw new Error(fullMessage)
  }

  let data: { text?: string }
  try {
    data = JSON.parse(body)
  } catch {
    // Le serveur a répondu 2xx mais avec un body non-JSON → infra bizarre, transient
    throw new TranscriptionTransientError('Réponse de transcription invalide', res.status)
  }

  if (!data.text) throw new Error('Transcription vide')

  const PROMPT_ECHOES = [
    'EVA, EVN, PSFS',
    'transcription kinésithérapie',
    'transcription d\'un bilan',
    'vocabulaire attendu',
    'bilan kinésithérapique initial',
    'le patient présente une douleur',
    'les tests cliniques suggèrent',
    'la prise en charge comprendra',
    'objectifs smart incluent',
  ]
  const lower = data.text.toLowerCase().trim()
  const isEcho = PROMPT_ECHOES.some(p => lower.includes(p.toLowerCase()))
  if (isEcho) throw new Error('Aucune parole détectée')

  return data.text
}

/** Réveille les fonctions serveur et rafraîchit la session pendant l'enregistrement. Sans contenu ni coût d'IA. */
export function warmUpDictation(withPolish: boolean): void {
  void authHeaders()
  for (const url of withPolish ? ['/api/transcribe', '/api/claude'] : ['/api/transcribe']) {
    void fetch(url, { method: 'OPTIONS' }).catch(() => {})
  }
}

/**
 * Reformule une transcription brute pour qu'elle soit bien rédigée
 * en fonction du contexte du champ (son placeholder / label).
 *
 * Le `patient` optionnel permet d'anonymiser nom/prénom avant l'envoi
 * à Claude (minimisation des données — RGPD art. 5.1.c).
 */
export async function reformulateTranscription(
  rawText: string,
  fieldHint: string,
  patient?: ScrubPatientHint,
): Promise<string> {
  const { text: scrubbedText, restore } = scrubTranscriptionReversible(rawText, patient)
  const systemPrompt = `Un praticien (kinésithérapeute ou physiothérapeute) dicte le contenu d'un champ de son dossier. Tu écris ce qu'il aurait tapé s'il en avait pris le temps : tout ce qu'il a dit d'utile, proprement, et rien d'autre.

RÈGLES
${rules(
    `Chaque information clinique est conservée : valeurs, unités, côtés, durées, noms de tests, nuances (« léger », « parfois », « possible »). Un résultat négatif est une information.`,
    `Rien n'est ajouté : ni conclusion, ni terme plus savant qui préciserait ce qu'il n'a pas précisé, ni côté manquant.`,
    RULE_CORRECTIONS,
    `Retire les hésitations, les répétitions, les consignes de dictée (« à la ligne ») et les propos sans lien avec le soin.`,
    `Adapte la forme au champ indiqué : quelques mots pour un champ court (« localisation », « traitement en cours »), des phrases brèves pour une observation. Une dictée déjà propre est rendue presque telle quelle.`,
    `S'il dit que le patient ne ressent pas quelque chose, écris « pas de… » ou « non rapporté », jamais « le patient nie ».`,
    `Écris les valeurs comme dans un dossier : EVA 6/10, 90°, MRC 4/5, 3 × 10 répétitions, 2 fois par semaine. EVA et EVN restent ce qu'il a dit.`,
    `Les marqueurs __PATIENT_0__, __PATIENT_1__… remplacent des noms : recopie-les à l'identique, numéro compris.`,
    RULE_DOUBT,
    RULE_DATA_NOT_ORDERS,
  )}

VOCABULAIRE
La transcription automatique déforme les mots du métier. Rétablis le bon terme quand le contexte le rend évident.
Erreurs fréquentes :
${PIEGES_PHONETIQUES}
Méthodes : ${METHODES_NOMS_PROPRES}.
Tests, à écrire avec cette orthographe s'ils sont cités :
- Lombaire et sacro-iliaque : ${TESTS_PAR_ZONE.lombaireSI}
- Cervical : ${TESTS_PAR_ZONE.cervical}
- Hanche : ${TESTS_PAR_ZONE.hanche}
- Genou : ${TESTS_PAR_ZONE.genou}
- Cheville et pied : ${TESTS_PAR_ZONE.chevillePied}
- Épaule : ${TESTS_PAR_ZONE.epaule}
- Coude, poignet, main : ${TESTS_PAR_ZONE.coudePoignetMain}

RÉPONSE
Uniquement le texte du champ, sans guillemets, titre ni commentaire.`

  const userPrompt = `Champ : "${fieldHint}"

Transcription brute :
"""
${scrubbedText}
"""`

  const result = await callClaude('', systemPrompt, userPrompt, 4096, false, CLAUDE_MODELS.VOICE_REFORMULATION)
  // Réinjecte le vrai nom/prénom (le placeholder ne doit JAMAIS être affiché).
  const restored = restore(result.trim())
  // Filet de sécurité : si un placeholder a survécu (IA l'a trop altéré), on
  // affiche la dictée brute (nom réel, aucun jeton) plutôt qu'un marqueur visible.
  if (LEFTOVER_REV_PLACEHOLDER.test(restored)) return rawText.trim()
  return restored
}

// ─── Schéma d'extraction par type de bilan ─────────────────────────────────
// Description compacte — Claude voit ce schéma dans le system prompt et
// retourne UNIQUEMENT les champs explicitement mentionnés dans la dictée.
// Les champs non évoqués doivent être OMIS (pas de null, pas de chaîne vide).

const EPAULE_SCHEMA = `{
  "douleur": {
    "debutSymptomes": "string — date ou circonstances du début",
    "facteurDeclenchant": "string — chute, effort, progressif, etc.",
    "mecanismeLesionnel": "string — si trauma : inversion, valgus, torsion…",
    "localisationActuelle": "string — zone douloureuse actuelle (ex: 'face antéro-latérale épaule droite')",
    "localisationInitiale": "string — zone douloureuse au départ",
    "evnPire": "string — OBLIGATOIRE si EVA/EVN mentionné : nombre 0-10, ex: '7'",
    "evnMieux": "string — OBLIGATOIRE si mentionné : nombre 0-10, ex: '2'",
    "evnMoy": "string — OBLIGATOIRE si mentionné : nombre 0-10, ex: '5'. Si le kiné dit 'EVA à 5' sans préciser pire/mieux/moyenne, mets dans evnMoy",
    "douleurType": "string — mécanique, inflammatoire, neuropathique, mixte",
    "situation": "string — contexte déclenchant (sport, travail, nuit…)",
    "douleurNocturne": "oui | non",
    "douleurNocturneType": "string — type de douleur nocturne si précisé",
    "insomniante": "oui | non",
    "derouillageMatinal": "oui | non",
    "derouillageTemps": "string — ex: '15 minutes'",
    "derouillageFrequence": "string — quotidien, occasionnel…",
    "mouvementsEmpirent": "string — mouvements/postures qui aggravent (abduction, élévation, port de charge…)",
    "mouvementsSoulagent": "string — mouvements/postures qui soulagent (repos, glaçage, position…)"
  },
  "redFlags": {
    "tttMedical": "string — traitements en cours",
    "antecedents": "string — chirurgies, pathologies antérieures",
    "comorbidites": "string — diabète, HTA, etc.",
    "sommeilQuantite": "string — nb heures, qualité",
    "sommeilQualite": "string — bon, perturbé, insomnie…",
    "imageries": "string — radios, IRM, écho, résultats",
    "cinqD3N": "string — dizziness, drop attacks, diplopie, dysarthrie, dysphagie, nystagmus, nausées",
    "tabagisme": "oui | non",
    "traumatismeRecent": "oui | non",
    "troublesMotricite": "oui | non",
    "troublesMarche": "oui | non",
    "perteAppetit": "oui | non",
    "pertePoids": "oui | non",
    "atcdCancer": "oui | non",
    "cephalees": "oui | non",
    "fievre": "oui | non",
    "csIs": "oui | non — corticoïdes / immunosuppresseurs prolongés",
    "douleurThoracique": "oui | non",
    "douleurDigestion": "oui | non",
    "fatigueRF": "oui | non"
  },
  "yellowFlags": {
    "croyancesOrigine": "string — ce que le patient pense de l'origine de sa douleur",
    "croyancesTtt": "string — ce qu'il pense qui peut le soigner",
    "attentes": "string — attentes vis-à-vis de la kiné",
    "autoEfficacite": "string — faible | moyen | fort",
    "flexibilitePsy": "string — faible | moyenne | forte",
    "strategieCoping": "string — repos, chaleur, médicaments…",
    "peurEvitementMouvements": "string — quels mouvements évités",
    "catastrophisme": "oui | non",
    "peurEvitement": "oui | non",
    "hypervigilance": "oui | non",
    "anxiete": "oui | non",
    "depression": "oui | non"
  },
  "blueBlackFlags": {
    "stressNiveau": "number 0-100 (niveau de stress au travail)",
    "antecedentsAtDetails": "string — détails accidents de travail",
    "enAt": "oui | non — en accident de travail",
    "antecedentsAt": "oui | non — antécédents d'AT",
    "travailExigeant": "oui | non",
    "sousEstime": "oui | non — se sent sous-estimé au travail",
    "manqueControle": "oui | non — manque de contrôle sur ses tâches",
    "travailAggrave": "oui | non",
    "politiqueFlexible": "oui | non — politique d'entreprise flexible",
    "difficultesAcces": "oui | non — difficulté d'accès aux soins",
    "conditionsSocioEco": "oui | non — conditions socio-économiques défavorables",
    "litige": "oui | non"
  },
  "examClinique": {
    "morphoRachisCervical": "string — observation posturale (antéprojection, rectitude…)",
    "morphoRachisThoracique": "string — cyphose, rectitude…",
    "morphoCeintureScap": "string — enroulement, sonnette, asymétrie…",
    "modificationPosture": "pire | pareil | mieux",
    "amyoDeltoide": "string — observation amyotrophie deltoïde",
    "amyoFosseSupraInfra": "string — fosse supra / infra-épineuse",
    "amyoPeriScapulaire": "string — péri-scapulaire",
    "mobiliteRachisCervical": "string — amplitudes / limitations",
    "mobiliteRachisThoracique": "string — amplitudes / limitations",
    "mobiliteAutresZones": "string — coude, poignet…",
    "mobilite": {
      "flexion":   { "ag": "degrés actif gauche", "ad": "degrés actif droit", "pg": "degrés passif gauche", "pd": "degrés passif droit" },
      "abduction": { "ag": "", "ad": "", "pg": "", "pd": "" },
      "adduction": { "ag": "", "ad": "", "pg": "", "pd": "" },
      "extension": { "ag": "", "ad": "", "pg": "", "pd": "" },
      "re1":       { "ag": "", "ad": "", "pg": "", "pd": "" },
      "re2":       { "ag": "", "ad": "", "pg": "", "pd": "" },
      "ri1":       { "ag": "", "ad": "", "pg": "", "pd": "" },
      "ri2":       { "ag": "", "ad": "", "pg": "", "pd": "" }
    }
  },
  "forceMusculaire": {
    "force": {
      "planScapula90":     { "gauche": "MRC 0-5", "droite": "MRC 0-5" },
      "re1Force":          { "gauche": "MRC 0-5", "droite": "MRC 0-5" },
      "re2StabEpaule":     { "gauche": "MRC 0-5", "droite": "MRC 0-5" },
      "re2StabCharge":     { "gauche": "MRC 0-5", "droite": "MRC 0-5" },
      "re2SansStab":       { "gauche": "MRC 0-5", "droite": "MRC 0-5" },
      "re2SansStabCharge": { "gauche": "MRC 0-5", "droite": "MRC 0-5" },
      "ri2StabEpaule":     { "gauche": "MRC 0-5", "droite": "MRC 0-5" },
      "ri2StabCharge":     { "gauche": "MRC 0-5", "droite": "MRC 0-5" },
      "ri2SansStab":       { "gauche": "MRC 0-5", "droite": "MRC 0-5" },
      "ri2SansStabCharge": { "gauche": "MRC 0-5", "droite": "MRC 0-5" }
    },
    "autresTestsForce": "string — autres tests non listés, ou appréciation globale de la force",
    "marqueursAvant": "string — marqueurs avant procédure (EVN, amplitude, douleur…)",
    "mvtAmelMouvement": "string — mouvement testé (ex: rétraction scapulaire, RE2, flexion…)",
    "mvtAmelNbRep": "string — nombre de répétitions (ex: '10')",
    "mvtAmelContraction": "concentrique | excentrique | isométrique",
    "resultatsMvtRep": "string — résultats après procédure (effet sur EVN / amplitude / douleur)"
  },
  "neurologique": {
    "reflexes": "string — bicipital, tricipital, stylo-radial… (normal / diminué / aboli / vif)",
    "force": "string — territoire concerné, cotation",
    "sensibilite": "string — dermatomes C5-T1, type de déficit (pinceau, monofilaments…)",
    "hoffmanTromner": "string — + ou - (test de Hoffman / Tromner)",
    "reversibilite": "string — oui / non, avec quoi (force, pinceau…)",
    "comportement": "string — utile / inutile, type…",
    "palpationNerfs": "string — douleur, quel nerf…",
    "nerfSousPression": "oui | non",
    "nerfMalade": "oui | non",
    "nerfPrecisions": "string — précisions nerf/racine",
    "troublesSensitifsNotes": "string — localisation, qualité (fourmillements, engourdissement…)",
    "nerfMedian": "string — ULNT1 / nerf médian : reproduction symptômes, différenciation structurelle…",
    "nerfRadial": "string — ULNT2b / nerf radial : reproduction symptômes…",
    "nerfUlnaire": "string — ULNT3 / nerf ulnaire : reproduction symptômes…"
  },
  "testsSpecifiques": {
    "bearHug": "positif | negatif — Bear Hug Test (subscapulaire)",
    "bellyPress": "positif | negatif — Belly Press Test (subscapulaire)",
    "externalRotLagSign": "positif | negatif — ERLS (sus/infra-épineux)",
    "internalRotLagSign": "positif | negatif — IRLS (subscapulaire)",
    "apprehensionRelocation": "positif | negatif — Apprehension / Relocation Test",
    "signeSulcus": "positif | negatif — Signe du Sulcus",
    "jerkTest": "positif | negatif — Jerk Test",
    "obrien": "positif | negatif — O'Brien (AC / labrum)",
    "palpationAC": "positif | negatif — Palpation AC",
    "crossArm": "positif | negatif — Cross-Arm",
    "abdHorizResist": "positif | negatif — Abduction horizontale contre résistance",
    "ckcuest": "string — score CKCUEST",
    "ulrt": "string — score ULRT",
    "uqYbt": "string — score UQ-YBT",
    "setPset": "string — SET / PSET",
    "smbtSasspt": "string — SMBT / SASSPT",
    "autresTestsFonctionnels": "string — tout autre test cité, avec résultat et côté"
  },
  "scores": {
    "psfs1Label": "string — activité 1 limitée citée par le patient",
    "psfs1": "string — score PSFS 0-10 pour activité 1",
    "psfs1Notes": "string — détails / contexte activité 1",
    "psfs2Label": "string — activité 2",
    "psfs2": "string — score PSFS 0-10 pour activité 2",
    "psfs2Notes": "string — détails activité 2",
    "psfs3Label": "string — activité 3",
    "psfs3": "string — score PSFS 0-10 pour activité 3",
    "psfs3Notes": "string — détails activité 3",
    "scoreOSS": "string — Oxford Shoulder Score (si questionnaire passé)",
    "scoreConstant": "string — Constant-Murley",
    "scoreDASH": "string — DASH",
    "scoreRowe": "string — Rowe",
    "scoreHAD": "string — HAD",
    "scoreDN4": "string — DN4",
    "scoreSensibilisation": "string — CSI / sensibilisation centrale",
    "autresScores": "string — autres scores non listés"
  },
  "contratKine": {
    "objectifsSMARTItems": [
      { "id": "number — 1, 2, 3…", "titre": "string — objectif", "cible": "string — critère mesurable (ex: 'Flexion > 160°')", "dateCible": "string — date cible dd/mm/yyyy" }
    ],
    "autoReeducation": "oui | non",
    "frequenceDuree": "string — ex: '2 séances/semaine pendant 6 semaines'"
  },
  "conseils": {
    "conseilsRecos": "string — conseils et recommandations donnés"
  }
}`

const SCHEMAS: Partial<Record<BilanType, string>> = {
  epaule: EPAULE_SCHEMA,
}

/**
 * Construit le system prompt pour Claude selon le type de bilan.
 */
function buildExtractionPrompt(bilanType: BilanType): string {
  const schema = SCHEMAS[bilanType]
  if (!schema) {
    throw new Error(`Auto-remplissage non disponible pour le type "${bilanType}" pour l'instant`)
  }

  return `Tu ranges la dictée d'un praticien dans les champs de son bilan. Ce que tu mets dans un champ sera lu comme un constat qu'il a fait : un champ laissé de côté se complète en deux secondes, un champ faux passe inaperçu.

RÈGLES
${rules(
    `Ne remplis que ce qui est dit. Un champ non évoqué est absent du JSON : ni null, ni chaîne vide. Dans le doute, ne le remplis pas.`,
    RULE_CORRECTIONS,
    `Les champs « oui | non » et « positif | negatif » prennent exactement ces valeurs. « non » et « negatif » supposent que le praticien l'a dit ; une question d'ensemble (« aucun drapeau rouge ») ne vaut « non » que pour les signes qu'il cite.`,
    `Les textes libres gardent ses mots, nettoyés des hésitations, sans interprétation.`,
    `Douleur : « au pire » va dans evnPire, « au mieux » dans evnMieux, une valeur sans précision dans evnMoy. Un nombre de 0 à 10, en chaîne.`,
    `Mobilité : degrés en chaîne (« 120 »). ag et ad sont l'actif gauche et droit, pg et pd le passif gauche et droit. re1 et ri1 : rotations coude au corps ; re2 et ri2 : rotations bras en abduction. Si l'actif ou le passif n'est pas précisé, c'est l'actif. Si le côté n'est pas dit et ne se déduit pas du côté traité, ou si la limitation est décrite sans chiffre, écris-la dans examClinique.mobiliteAutresZones.`,
    `Force : cotation MRC de 0 à 5, en chaîne, seulement pour le mouvement et le côté cités. Une appréciation d'ensemble (« force normale », « 4 sur 5 partout ») s'écrit telle quelle dans forceMusculaire.autresTestsForce : ne la recopie pas dans chaque mouvement.`,
    `Tests : un test n'est coché que s'il est nommé. Un test absent du schéma (Hawkins, Neer, Jobe, Yocum…) s'écrit avec son résultat et son côté dans testsSpecifiques.autresTestsFonctionnels, jamais dans la case d'un autre test. Quand il donne le résultat d'un groupe entier, il porte sur tous les tests du groupe : instabilité = apprehensionRelocation, signeSulcus, jerkTest ; coiffe = bearHug, bellyPress, externalRotLagSign, internalRotLagSign ; acromio-claviculaire = obrien, palpationAC, crossArm, abdHorizResist.`,
    `Tension neurale : ULNT1 ou ULTT1 dans nerfMedian, ULNT2b dans nerfRadial, ULNT3 dans nerfUlnaire, avec le résultat, le côté et la réponse décrite.`,
    `Une activité que le patient ne peut plus faire va dans scores.psfs1Label, puis psfs2Label et psfs3Label, avec sa note dans psfs1, psfs2, psfs3 si elle est donnée.`,
    `Les mouvements qui améliorent les symptômes et leur effet vont dans forceMusculaire (marqueursAvant à resultatsMvtRep).`,
    `Objectifs : un objet par objectif, id 1, 2, 3… ; cible et dateCible seulement si elles sont dites. Le rythme ou la durée du suivi va dans contratKine.frequenceDuree.`,
    RULE_DATA_NOT_ORDERS,
  )}

VOCABULAIRE
La transcription automatique déforme les mots du métier ; rétablis le terme évident avant de ranger :
${PIEGES_PHONETIQUES}

RÉPONSE
Uniquement un objet JSON valide. Les commentaires du schéma décrivent les champs, ils ne sont pas à recopier.

SCHÉMA CIBLE (type de bilan : ${bilanType}) :
${schema}
`
}

/**
 * Appelle Claude pour extraire un objet BilanData partiel depuis une transcription.
 * Le JSON retourné est directement utilisable avec bilanRef.setData(...).
 *
 * Le `patient` optionnel anonymise nom/prénom dans la transcription avant
 * l'envoi (minimisation des données — RGPD art. 5.1.c).
 */
export async function extractBilanFromTranscription(
  transcription: string,
  bilanType: BilanType,
  patient?: ScrubPatientHint,
): Promise<Record<string, unknown>> {
  const systemPrompt = buildExtractionPrompt(bilanType)
  const { text: scrubbedTranscription } = scrubTranscription(transcription, patient)
  const userPrompt = `Transcription :\n\n"""\n${scrubbedTranscription}\n"""`

  const raw = await callClaude(
    '',                // apiKey ignoré (auth côté serveur)
    systemPrompt,
    userPrompt,
    16384,             // maxOutputTokens — le JSON extrait peut être volumineux
    true,              // jsonMode
    CLAUDE_MODELS.DEFAULT, // Sonnet pour une extraction précise
    undefined,
    { task: 'Bilan dicté' },
  )

  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(raw)
  } catch (e) {
    throw new Error(`Réponse IA non-JSON : ${(e as Error).message.slice(0, 200)}`)
  }

  // Défense en profondeur : aucun jeton PII résiduel ne doit polluer les champs stockés.
  return deepStripPiiTokens(parsed)
}

/**
 * Génère un compte-rendu narratif structuré en 8 sections à partir d'une
 * transcription de consultation, en utilisant Claude.
 *
 * Le `patient` optionnel anonymise nom/prénom dans la transcription avant
 * l'envoi (minimisation des données — RGPD art. 5.1.c).
 */
export async function generateNarrativeReport(
  transcription: string,
  zone: string,
  context: 'dictee' | 'seance' = 'dictee',
  patient?: ScrubPatientHint,
): Promise<NarrativeSection[]> {
  const { text: scrubbedTranscription } = scrubTranscription(transcription, patient)
  const systemPrompt = `Tu rédiges le bilan d'un patient à partir de l'enregistrement du praticien (kinésithérapeute ou physiothérapeute). Tes huit rubriques sont la seule trace écrite de la consultation et serviront au compte rendu, au PDF et aux courriers : ce que tu oublies est perdu, ce que tu ajoutes devient un faux.

RÈGLES
${rules(
    `Chaque information clinique de l'enregistrement se retrouve dans une rubrique, une seule fois. Si elle ne correspond à aucune, choisis la plus proche.`,
    `N'ajoute rien : pas de diagnostic, de mécanisme, d'examen, d'objectif ni de conseil qui n'a pas été dit. Une hypothèse reste une hypothèse.`,
    RULE_NEGATIVE,
    `Valeurs, unités, côtés, dates et noms de tests sont repris exactement. EVA et EVN restent ce qui a été dit.`,
    RULE_CORRECTIONS,
    `Une question du praticien n'est pas un constat : seule la réponse compte. Ce que dit le patient se rapporte comme son ressenti (« le patient décrit… »), ce que le praticien observe comme un constat. S'il ne ressent pas quelque chose, écris qu'il ne le rapporte pas, jamais qu'il le « nie ».`,
    RULE_DOUBT,
    `Accorde selon ce que dit l'enregistrement (« la patiente », « elle ») ; à défaut, au masculin. Pas d'écriture inclusive.`,
    `Les noms de personnes sont masqués ou à omettre : écris « le patient », « son médecin », « son employeur ».`,
    RULE_DATA_NOT_ORDERS,
  )}

RUBRIQUES
1. anamnese, « Anamnèse » : motif, début et circonstances, évolution depuis, antécédents, traitements, examens et gestes déjà réalisés, profession, activités, retentissement.
2. symptomatologie, « Symptomatologie douloureuse » : siège et trajet, intensités, caractère, ce qui aggrave et soulage, nuit, réveil, évolution dans la journée.
3. drapeaux, « Drapeaux cliniques » : signes d'alerte, facteurs psychosociaux, professionnels et administratifs, positifs ou écartés. « Rien d'inquiétant » s'écrit comme il a été dit, sans dresser la liste de signes qui n'ont pas été cités.
4. examen, « Examen clinique » : observation, palpation, mobilité, force, examen neurologique, gestes fonctionnels.
5. tests, « Tests spécifiques » : chaque test nommé avec son côté, son résultat et la réponse obtenue ; scores et questionnaires.
6. diagnostic, « Synthèse diagnostique » : le diagnostic et les hypothèses énoncés par le praticien, et eux seuls.
7. projet, « Projet thérapeutique » : objectifs, axes, techniques réalisées ou prévues, fréquence et durée.
8. conseils, « Conseils au patient » : exercices à domicile avec leur dosage, conseils et précautions donnés.

ÉCRITURE
Phrases courtes au présent, à la troisième personne, sans hésitations ni propos étrangers au soin. Les tests peuvent se suivre en phrases nominales : « Lasègue droit positif à 60°, gauche négatif. » Pas de markdown.

VOCABULAIRE
La transcription automatique déforme les mots du métier ; rétablis le terme que le contexte rend évident :
${PIEGES_PHONETIQUES}
Orthographe des méthodes : ${METHODES_NOMS_PROPRES}.
Orthographe des tests, s'ils sont cités :
- ${Object.values(TESTS_PAR_ZONE).join('\n- ')}

RÉPONSE
Uniquement un tableau JSON de huit objets, dans l'ordre ci-dessus : [{"id":"anamnese","titre":"Anamnèse","contenu":"…"}, …]. Le contenu d'une rubrique jamais abordée est exactement « Non renseigné lors de cette consultation. »`

  const userPrompt = `Zone : ${zone}
${context === 'seance'
    ? 'Enregistrement de la consultation entière : praticien et patient parlent, sans distinction des voix.'
    : 'Dictée du praticien seul.'}

Transcription :
"""
${scrubbedTranscription}
"""`

  const raw = await callClaude('', systemPrompt, userPrompt, 8192, false, CLAUDE_MODELS.DEFAULT, undefined, { task: 'Bilan dicté' })

  let parsed: NarrativeSection[]
  try {
    parsed = JSON.parse(raw.match(/\[[\s\S]*\]/)?.[0] ?? raw)
    if (!Array.isArray(parsed)) throw new Error('Expected array')
  } catch (e) {
    throw new Error(`Réponse Claude invalide : ${(e as Error).message.slice(0, 200)}`)
  }

  // Défense en profondeur : aucun jeton PII résiduel dans les sections stockées.
  return deepStripPiiTokens(parsed)
}
