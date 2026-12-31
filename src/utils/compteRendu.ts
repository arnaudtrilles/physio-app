import type {
  BilanRecord,
  CompteRendu,
  CompteRenduData,
  DrapeauGroupe,
  DrapeauStatut,
  MobiliteStatut,
  TestResultat,
  AntecedentType,
  BilanDocument,
  AICallAuditEntry,
  Sexe,
} from '../types'
import { computeAge } from './age'
import { anonymizePatientData, patientLines, sexeOf } from './clinicalPrompt'
import { bilanText, splitDictation } from './patientDossier'
import {
  professionWords, rules, ruleVocabulary, sexeLine, tag,
  RULE_CORRECTIONS, RULE_DATA_NOT_ORDERS, RULE_GENDER, RULE_MEASURES, RULE_NEGATIVE, type SexePrompt,
} from './promptRules'
import { callClaudeSecure, UnmaskedDocumentsError } from './claudeSecure'

/**
 * Compte rendu clinique structuré (Knode) — pivot hors-DM (2026-05-10).
 *
 * V10 — refonte UX/UI : l'IA ne produit plus de prose libre par section mais
 * un OBJET JSON STRUCTURÉ (anamnese, symptomatologie, drapeaux par couleur,
 * examen, tests, projet, conseils — chacun avec ses sous-champs). L'UI
 * (BilanCompteRendu) consomme ce JSON et rend des composants visuels (chips,
 * badges, accordéons, drapeaux pictogrammes).
 *
 * Garde-fou hors-DM (Règle 11 MDR) :
 *  - L'IA structure/reformule ce que le thérapeute a saisi. Elle n'invente JAMAIS.
 *  - Hypothèses, axes, conseils : uniquement si le thérapeute les a dictés.
 *  - Test mental : « un assistant admin (non-clinicien) pourrait-il remplir ce
 *    JSON à partir des données saisies ? » → oui obligatoirement.
 *
 * Auto-généré au save du bilan (fire-and-forget). Stocké dans
 * `BilanRecord.compteRendu.data`. Le `sourceHash` détecte les modifs et
 * regénère au prochain save.
 */

// ── Source hash ───────────────────────────────────────────────────────

/**
 * Version du prompt système. À INCRÉMENTER à chaque modification de
 * `buildSystemPrompt` qui change la structure de sortie. Inclus dans le hash
 * → invalide automatiquement tous les `compteRendu` existants pour forcer
 * une regénération avec la nouvelle prompt au prochain affichage.
 *
 * v1 : 5 sections en prose (motif/anamnese/examen/fonctionnel/notes)
 * v2 : 7 sections télégraphiques
 * v3 : durcissement hors-DM + aération + abréviations standards
 * v4 : JSON structuré V10 (chips/badges/accordéons côté UI)
 */
const COMPTE_RENDU_PROMPT_VERSION = 'v4-2026-05-16'

/**
 * Hash stable du contenu source + version du prompt. Si le bilan OU le prompt
 * change, le hash change et la régénération est déclenchée au prochain save.
 */
export function computeCompteRenduSourceHash(record: BilanRecord): string {
  const source = JSON.stringify({
    _promptVersion: COMPTE_RENDU_PROMPT_VERSION,
    bilanType: record.bilanType ?? '',
    zone: record.zone ?? '',
    bilanData: record.bilanData ?? {},
    notes: record.notes ?? '',
    diagnosticPhysio: record.diagnosticPhysio ?? '',
  })
  // FNV-1a 32-bit hash — stable, déterministe, suffisant pour détection de change.
  let hash = 0x811c9dc5
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i)
    hash = (hash + ((hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24))) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

export function isCompteRenduStale(record: BilanRecord): boolean {
  if (!record.compteRendu) return true
  return record.compteRendu.sourceHash !== computeCompteRenduSourceHash(record)
}

// ── Source extraction ─────────────────────────────────────────────────

interface CompteRenduSource {
  sexe: SexePrompt
  patient: string
  bilan: string
  dictation: string
  notes: string
  diagnostic: string
}

function extractSource(record: BilanRecord): CompteRenduSource {
  const extra = record as unknown as { profession?: string; sport?: string; antecedents?: string }
  const patient = { ...extra, nom: record.nom, prenom: record.prenom, dateNaissance: record.dateNaissance, sexe: record.sexe }
  const { scrub } = anonymizePatientData(patient)
  const { data, dictation } = splitDictation(record.bilanData)
  return {
    sexe: sexeOf(patient),
    patient: [patientLines(patient), `- Zone : ${record.zone ?? 'non précisée'}`].filter(Boolean).join('\n'),
    bilan: scrub(bilanText(data, 24000)),
    dictation: scrub(dictation),
    notes: scrub(record.notes?.trim() ?? ''),
    diagnostic: scrub(record.diagnosticPhysio?.trim() ?? ''),
  }
}

// ── Anti-hallucination ────────────────────────────────────────────────

/**
 * Termes qui marquent une initiative IA (raisonnement clinique autonome).
 * Acceptés UNIQUEMENT si verbatim thérapeute. La détection iter sur les
 * champs textuels du JSON.
 */
export const COMPTE_RENDU_FORBIDDEN_TERMS = [
  /\bprobabilité/i,
  /\bje\s+recommande/i,
  /\bje\s+suggère/i,
  /\b(il|elle)\s+s'agirait/i,
  /\borient(e|er|ation)\s+vers\s+(un|le|une)/i,
  /\bsuspicion\s+de/i,
] as const

const plain = (text: string) => text.replace(/’/g, "'").toLowerCase()

/** Termes interdits présents dans `text` que le praticien n'a pas écrits lui-même dans `source`. */
export function detectForbiddenTerms(text: string, source = ''): string[] {
  const written = plain(source)
  return COMPTE_RENDU_FORBIDDEN_TERMS
    .map(re => plain(text).match(re)?.[0])
    .filter((hit): hit is string => hit !== undefined && !written.includes(hit))
}

// Sans son libellé, un élément de liste n'a plus de sens : on le retire entier.
const LABEL_KEYS = ['libelle', 'nom', 'mouvement', 'localisation']

/**
 * Retire les phrases où l'IA conclut à la place du praticien. Une formule que le
 * praticien a lui-même saisie est conservée : c'est alors sa conclusion.
 */
export function removeForbiddenSentences<T>(value: T, source: string): T {
  const clean = (v: unknown): unknown => {
    if (typeof v === 'string') {
      if (detectForbiddenTerms(v, source).length === 0) return v
      const kept = (v.match(/[^.!?;\n]+[.!?;\n]*\s*/g) ?? [v]).filter(part => detectForbiddenTerms(part, source).length === 0)
      return kept.join('').trim() || null
    }
    if (Array.isArray(v)) {
      return v.flatMap(item => {
        const next = clean(item)
        const lostLabel = next !== null && typeof next === 'object' && LABEL_KEYS.some(
          k => (item as Record<string, unknown>)[k] && !(next as Record<string, unknown>)[k])
        return (next === null && item !== null) || lostLabel ? [] : [next]
      })
    }
    if (v !== null && typeof v === 'object') {
      return Object.fromEntries(Object.entries(v).map(([k, child]) => [k, clean(child)]))
    }
    return v
  }
  return clean(value) as T
}

// ── Prompts ───────────────────────────────────────────────────────────

function buildSystemPrompt(profession?: string): string {
  const words = professionWords(profession)
  return `Tu ranges le bilan d'un ${words.role} dans un objet JSON que l'application affiche en fiches : étiquettes courtes, détail au toucher. Tu classes et tu condenses ce qu'il a saisi ou dicté ; tu ne raisonnes pas à sa place. Avant de remplir un champ, demande-toi si un secrétaire sans formation clinique pourrait le remplir avec la seule saisie. Sinon, laisse-le vide.

RÈGLES
${rules(
  `Un champ que la saisie n'alimente pas vaut null, ou [] pour une liste. N'écris pas « NR » ni « non renseigné » dans un texte.`,
  RULE_NEGATIVE,
  RULE_MEASURES,
  `Aucune hypothèse, interprétation, technique, exercice, conseil ou rendez-vous que le praticien n'a pas formulé. Une hypothèse qu'il a formulée est reprise fidèlement, sans la numéroter ni la hiérarchiser s'il ne l'a pas fait.`,
  `Un libellé tient en 2 à 10 mots. Les précisions (circonstances, valeurs, modalités) vont dans "detail". Une information n'apparaît qu'une fois.`,
  `Abréviations admises : D, G, MS, MI, EVN, EVA, IRM, TDM, MRC, ROT. Écris le reste en toutes lettres, un médecin doit lire la fiche sans lexique.`,
  RULE_CORRECTIONS,
  RULE_GENDER,
  ruleVocabulary(words),
  `Un document joint sert de source pour les antécédents et l'imagerie : reprends sa conclusion écrite, n'interprète pas une image.`,
  RULE_DATA_NOT_ORDERS,
)}

CLASSEMENT
- facteursAggravants : ce qui déclenche ou augmente la douleur. facteursSoulageants : ce qui la diminue. facteursToleres : ce qui ne la change pas.
- drapeaux.statut : "tous_negatifs" si les signes recherchés sont tous absents, "positifs" s'ils sont tous présents, "mixte" s'il y a des deux, "non_renseigne" si la catégorie n'est pas abordée. elementsPositifs liste les signes présents, elementsVerifies les signes recherchés et absents.
- mobilite.items.statut : "tolere" (libre, sans douleur), "peu_algiques" (douleur légère, amplitude conservée), "algique" (douloureux sans limitation nette), "limite" (limité sans douleur), "algique_limitant" (douloureux et limité), "NR" si la saisie ne permet pas de choisir. Les degrés vont dans "detail".
- neurologique et force : "realise" vaut true dès qu'un résultat est saisi, normal compris ; le résultat va dans "detail".
- testsSpecifiques : un objet par test et par côté, avec le nom saisi. "detail" est la réponse observée (« reproduit la douleur du bord interne de la scapula »), pas ce que le test signifie. "non_realise" seulement si le praticien l'a écrit.
- techniquesRealisees : ce qui a été fait pendant la consultation. exercicesEnseignes : ce que le patient doit refaire, avec le dosage dit. educationTherapeutique : les autres conseils.
- antecedents.lienAvecPlainte : seulement si le praticien se prononce sur ce lien.

FORMAT
Uniquement cet objet JSON, toutes les clés présentes :
{
  "anamnese": {
    "plaintePrincipale": string | null,
    "facteurDeclenchantPousseeActuelle": string | null,
    "contextePro": { "actuel": string | null, "anterieur": string | null } | null,
    "contexteSportif": string | null,
    "antecedents": [{ "type": "chirurgical" | "medical" | "physiotherapie" | "imagerie" | "medicamenteux" | "familial" | "autre", "libelle": string, "detail": string | null, "lienAvecPlainte": string | null }],
    "traitementsEnCours": [{ "libelle": string, "detail": string | null }]
  },
  "symptomatologie": {
    "evn": { "moyen": string | null, "actuel": string | null, "pire": string | null, "meilleur": string | null },
    "retentissement": string | null,
    "topographie": { "principale": string | null, "predominance": string | null, "irradiation": string | null },
    "caractere": "Mécanique" | "Inflammatoire" | "Mixte" | "Neuropathique" | string | null,
    "facteursAggravants": [string],
    "facteursSoulageants": [string],
    "facteursToleres": [string],
    "douleurNocturne": { "present": boolean, "detail": string | null } | null,
    "evolutionTemporelle": string | null
  },
  "drapeaux": {
    "rouges": { "statut": "tous_negatifs" | "positifs" | "mixte" | "non_renseigne", "elementsVerifies": [string], "elementsPositifs": [string] },
    "jaunes": { même forme },
    "bleus": { même forme },
    "noirs": { même forme }
  },
  "examenClinique": {
    "morphostatique": string | null,
    "palpation": { "positifs": [{ "localisation": string, "detail": string | null }], "negatifs": [string] },
    "mobilite": {
      "zone": string | null,
      "items": [{ "mouvement": string, "statut": "tolere" | "peu_algiques" | "algique" | "algique_limitant" | "limite" | "NR", "detail": string | null }],
      "amplitudesEnDegres": string | null
    },
    "neurologique": { "realise": boolean, "detail": string | null },
    "force": { "realise": boolean, "detail": string | null }
  },
  "testsSpecifiques": [{ "nom": string, "resultat": "positif" | "negatif" | "non_realise", "cote": "D" | "G" | null, "detail": string | null }],
  "projetTherapeutique": { "hypothesesPraticien": string | null, "techniquesRealisees": [string] },
  "conseilsPatient": {
    "exercicesEnseignes": [{ "nom": string, "detail": string | null }],
    "educationTherapeutique": [string],
    "suivi": { "frequence": string | null, "prochainsRDV": [string] }
  }
}

EXEMPLE (extrait)
Saisie : « Douleur du bord interne de la scapula droite, 8 à 9 sur 10, flexion du cou très limitée et douloureuse, extension libre. Spurling positif à droite, ça lui redonne sa douleur. Pas de fièvre, pas de perte de poids. Réflexes normaux. Je pense à une cervicalgie mécanique. »
- symptomatologie.evn.actuel : "8-9/10"
- mobilite.items : [{"mouvement":"Flexion","statut":"algique_limitant","detail":null},{"mouvement":"Extension","statut":"tolere","detail":null}]
- testsSpecifiques : [{"nom":"Spurling","resultat":"positif","cote":"D","detail":"Reproduit la douleur habituelle"}]
- drapeaux.rouges : {"statut":"tous_negatifs","elementsVerifies":["Fièvre","Perte de poids"],"elementsPositifs":[]}
- neurologique : {"realise":true,"detail":"Réflexes normaux"} ; force : {"realise":false,"detail":null}
- hypothesesPraticien : "Cervicalgie mécanique"`
}

function buildUserPrompt(src: CompteRenduSource, instructions?: string): string {
  return [
    sexeLine(src.sexe),
    tag('patient', src.patient),
    tag('bilan', src.bilan || 'Aucune saisie détaillée.'),
    src.dictation ? tag('dictee_brute', src.dictation) : '',
    src.notes ? tag('notes_du_praticien', src.notes) : '',
    src.diagnostic ? tag('diagnostic_du_praticien', src.diagnostic) : '',
    instructions?.trim() ? tag('modifications_demandees', instructions) : '',
    `Range ce bilan.${src.dictation ? ' La dictée brute complète le bilan mis en forme et prime en cas de désaccord.' : ''}${src.diagnostic ? ' Le diagnostic du praticien va dans "hypothesesPraticien", avec ses mots.' : ''}${instructions?.trim() ? " Le praticien a relu une première version : applique les modifications demandées, qui l'emportent sur le reste, sans rien ajouter d'autre." : ''}`,
  ].filter(Boolean).join('\n\n')
}

// ── Parser ────────────────────────────────────────────────────────────

const VALID_ANTECEDENT_TYPES: AntecedentType[] = [
  'chirurgical', 'medical', 'physiotherapie', 'imagerie', 'medicamenteux', 'familial', 'autre',
]
const VALID_DRAPEAU_STATUT: DrapeauStatut[] = ['tous_negatifs', 'positifs', 'mixte', 'non_renseigne']
const VALID_TEST_RESULTAT: TestResultat[] = ['positif', 'negatif', 'non_realise']
const VALID_MOBILITE_STATUT: MobiliteStatut[] = ['algique_limitant', 'algique', 'tolere', 'peu_algiques', 'limite', 'NR']

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const bool = (v: unknown, def = false): boolean => (typeof v === 'boolean' ? v : def)
const arrStr = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(x => (typeof x === 'string' ? x.trim() : '')).filter(Boolean) : []

function parseDrapeau(v: unknown): DrapeauGroupe {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  const statut = VALID_DRAPEAU_STATUT.includes(o.statut as DrapeauStatut)
    ? (o.statut as DrapeauStatut)
    : 'non_renseigne'
  return {
    statut,
    elementsVerifies: arrStr(o.elementsVerifies),
    elementsPositifs: arrStr(o.elementsPositifs),
  }
}

function parseAntecedent(v: unknown): CompteRenduData['anamnese']['antecedents'][0] | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const libelle = str(o.libelle)
  if (!libelle) return null
  const type = VALID_ANTECEDENT_TYPES.includes(o.type as AntecedentType)
    ? (o.type as AntecedentType)
    : 'autre'
  return {
    type,
    libelle,
    detail: str(o.detail),
    lienAvecPlainte: str(o.lienAvecPlainte),
  }
}

function parseTraitement(v: unknown): { libelle: string; detail?: string | null } | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const libelle = str(o.libelle)
  if (!libelle) return null
  return { libelle, detail: str(o.detail) }
}

function parsePalpationPositif(v: unknown): { localisation: string; detail?: string | null } | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const localisation = str(o.localisation)
  if (!localisation) return null
  return { localisation, detail: str(o.detail) }
}

function parseMobiliteItem(v: unknown): { mouvement: string; statut: MobiliteStatut; detail?: string | null } | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const mouvement = str(o.mouvement)
  if (!mouvement) return null
  const statut = VALID_MOBILITE_STATUT.includes(o.statut as MobiliteStatut)
    ? (o.statut as MobiliteStatut)
    : 'NR'
  return { mouvement, statut, detail: str(o.detail) }
}

function parseTest(v: unknown): CompteRenduData['testsSpecifiques'][0] | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const nom = str(o.nom)
  if (!nom) return null
  const resultat = VALID_TEST_RESULTAT.includes(o.resultat as TestResultat)
    ? (o.resultat as TestResultat)
    : 'non_realise'
  const cote = o.cote === 'D' || o.cote === 'G' ? o.cote : null
  return { nom, resultat, cote, detail: str(o.detail) }
}

function parseExercice(v: unknown): { nom: string; detail?: string | null } | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const nom = str(o.nom)
  if (!nom) return null
  return { nom, detail: str(o.detail) }
}

interface ParseCompteRenduOptions {
  enTete: CompteRenduData['enTete']
  sourceHash: string
}

export function parseCompteRendu(raw: string, opts: ParseCompteRenduOptions): CompteRendu | null {
  let json: unknown
  try {
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim()
    json = JSON.parse(cleaned)
  } catch {
    return null
  }
  if (!json || typeof json !== 'object') return null
  const j = json as Record<string, unknown>

  const anamneseRaw = (j.anamnese && typeof j.anamnese === 'object' ? j.anamnese : {}) as Record<string, unknown>
  const ctxProRaw = anamneseRaw.contextePro && typeof anamneseRaw.contextePro === 'object'
    ? (anamneseRaw.contextePro as Record<string, unknown>)
    : null

  const sympRaw = (j.symptomatologie && typeof j.symptomatologie === 'object' ? j.symptomatologie : {}) as Record<string, unknown>
  const evnRaw = (sympRaw.evn && typeof sympRaw.evn === 'object' ? sympRaw.evn : {}) as Record<string, unknown>
  const topoRaw = (sympRaw.topographie && typeof sympRaw.topographie === 'object' ? sympRaw.topographie : {}) as Record<string, unknown>
  const dnRaw = sympRaw.douleurNocturne && typeof sympRaw.douleurNocturne === 'object'
    ? (sympRaw.douleurNocturne as Record<string, unknown>)
    : null

  const drapeauxRaw = (j.drapeaux && typeof j.drapeaux === 'object' ? j.drapeaux : {}) as Record<string, unknown>

  const examenRaw = (j.examenClinique && typeof j.examenClinique === 'object' ? j.examenClinique : {}) as Record<string, unknown>
  const palpRaw = (examenRaw.palpation && typeof examenRaw.palpation === 'object' ? examenRaw.palpation : {}) as Record<string, unknown>
  const mobRaw = (examenRaw.mobilite && typeof examenRaw.mobilite === 'object' ? examenRaw.mobilite : {}) as Record<string, unknown>
  const neuroRaw = (examenRaw.neurologique && typeof examenRaw.neurologique === 'object' ? examenRaw.neurologique : {}) as Record<string, unknown>
  const forceRaw = (examenRaw.force && typeof examenRaw.force === 'object' ? examenRaw.force : {}) as Record<string, unknown>

  const projetRaw = (j.projetTherapeutique && typeof j.projetTherapeutique === 'object' ? j.projetTherapeutique : {}) as Record<string, unknown>
  const conseilsRaw = (j.conseilsPatient && typeof j.conseilsPatient === 'object' ? j.conseilsPatient : {}) as Record<string, unknown>
  const suiviRaw = (conseilsRaw.suivi && typeof conseilsRaw.suivi === 'object' ? conseilsRaw.suivi : {}) as Record<string, unknown>

  const data: CompteRenduData = {
    enTete: opts.enTete,
    anamnese: {
      plaintePrincipale: str(anamneseRaw.plaintePrincipale),
      facteurDeclenchantPousseeActuelle: str(anamneseRaw.facteurDeclenchantPousseeActuelle),
      contextePro: ctxProRaw
        ? { actuel: str(ctxProRaw.actuel), anterieur: str(ctxProRaw.anterieur) }
        : null,
      contexteSportif: str(anamneseRaw.contexteSportif),
      antecedents: Array.isArray(anamneseRaw.antecedents)
        ? anamneseRaw.antecedents.map(parseAntecedent).filter((x): x is CompteRenduData['anamnese']['antecedents'][0] => !!x)
        : [],
      traitementsEnCours: Array.isArray(anamneseRaw.traitementsEnCours)
        ? anamneseRaw.traitementsEnCours.map(parseTraitement).filter((x): x is { libelle: string; detail?: string | null } => !!x)
        : [],
    },
    symptomatologie: {
      evn: {
        moyen: str(evnRaw.moyen),
        actuel: str(evnRaw.actuel),
        pire: str(evnRaw.pire),
        meilleur: str(evnRaw.meilleur),
      },
      retentissement: str(sympRaw.retentissement),
      topographie: {
        principale: str(topoRaw.principale),
        predominance: str(topoRaw.predominance),
        irradiation: str(topoRaw.irradiation),
      },
      caractere: str(sympRaw.caractere),
      facteursAggravants: arrStr(sympRaw.facteursAggravants),
      facteursSoulageants: arrStr(sympRaw.facteursSoulageants),
      // Tolérance à la clé "facteursTolerés" avec accent (le prompt l'a accepté un moment).
      facteursToleres: arrStr(sympRaw.facteursToleres ?? (sympRaw as Record<string, unknown>)['facteursTolerés']),
      douleurNocturne: dnRaw ? { present: bool(dnRaw.present, false), detail: str(dnRaw.detail) } : null,
      evolutionTemporelle: str(sympRaw.evolutionTemporelle),
    },
    drapeaux: {
      rouges: parseDrapeau(drapeauxRaw.rouges),
      jaunes: parseDrapeau(drapeauxRaw.jaunes),
      bleus: parseDrapeau(drapeauxRaw.bleus),
      noirs: parseDrapeau(drapeauxRaw.noirs),
    },
    examenClinique: {
      morphostatique: str(examenRaw.morphostatique),
      palpation: {
        positifs: Array.isArray(palpRaw.positifs)
          ? palpRaw.positifs.map(parsePalpationPositif).filter((x): x is { localisation: string; detail?: string | null } => !!x)
          : [],
        negatifs: arrStr(palpRaw.negatifs),
      },
      mobilite: {
        zone: str(mobRaw.zone),
        items: Array.isArray(mobRaw.items)
          ? mobRaw.items.map(parseMobiliteItem).filter((x): x is { mouvement: string; statut: MobiliteStatut; detail?: string | null } => !!x)
          : [],
        amplitudesEnDegres: str(mobRaw.amplitudesEnDegres),
      },
      neurologique: { realise: bool(neuroRaw.realise, false), detail: str(neuroRaw.detail) },
      force: { realise: bool(forceRaw.realise, false), detail: str(forceRaw.detail) },
    },
    testsSpecifiques: Array.isArray(j.testsSpecifiques)
      ? j.testsSpecifiques.map(parseTest).filter((x): x is CompteRenduData['testsSpecifiques'][0] => !!x)
      : [],
    projetTherapeutique: {
      hypothesesPraticien: str(projetRaw.hypothesesPraticien),
      techniquesRealisees: arrStr(projetRaw.techniquesRealisees),
    },
    conseilsPatient: {
      exercicesEnseignes: Array.isArray(conseilsRaw.exercicesEnseignes)
        ? conseilsRaw.exercicesEnseignes.map(parseExercice).filter((x): x is { nom: string; detail?: string | null } => !!x)
        : [],
      educationTherapeutique: arrStr(conseilsRaw.educationTherapeutique),
      suivi: {
        frequence: str(suiviRaw.frequence),
        prochainsRDV: arrStr(suiviRaw.prochainsRDV),
      },
    },
  }

  return {
    generatedAt: new Date().toISOString(),
    sourceHash: opts.sourceHash,
    data,
  }
}

// ── Generator ─────────────────────────────────────────────────────────

export interface GenerateCompteRenduOptions {
  apiKey: string
  record: BilanRecord
  patientKey: string
  profession?: string
  documents?: BilanDocument[]
  /**
   * Ajustements ponctuels demandés par le thérapeute lors d'une régénération
   * manuelle (« mets en avant la douleur nocturne », « précise que Neer est
   * positif à droite »…). Injectés dans le prompt comme directive faisant
   * autorité, MAIS volontairement EXCLUS du sourceHash : ce sont des retouches
   * one-off, pas une modification de la source clinique — garder le sourceHash
   * canonique évite que la version retouchée soit considérée « stale » et
   * écrasée au prochain passage automatique.
   */
  instructions?: string
  onAudit?: (entry: AICallAuditEntry) => void
  onUnmaskedDocsConfirm?: (docs: BilanDocument[]) => Promise<boolean>
}

function buildEnTete(record: BilanRecord): CompteRenduData['enTete'] {
  const fullName = [record.prenom?.trim(), record.nom?.trim()].filter(Boolean).join(' ')
  return {
    nomPatient: fullName || '',
    age: computeAge(record.dateNaissance),
    sexe: (record.sexe ?? null) as Sexe | null,
    zone: record.zone ?? record.bilanType ?? null,
    date: record.dateBilan ?? null,
  }
}

export async function generateCompteRendu(opts: GenerateCompteRenduOptions): Promise<CompteRendu> {
  const { apiKey, record, patientKey, profession, documents, instructions, onAudit, onUnmaskedDocsConfirm } = opts
  const sourceHash = computeCompteRenduSourceHash(record)
  const src = extractSource(record)

  const callOpts = {
    apiKey,
    systemPrompt: buildSystemPrompt(profession),
    userPrompt: buildUserPrompt(src, instructions),
    // 1500 à 3000 tokens en pratique : la marge évite un JSON coupé avant sa fin.
    maxOutputTokens: 8192,
    // Faible température : on veut un JSON conforme au schéma, pas de créativité.
    temperature: 0.2,
    jsonMode: true as const,
    documents,
    patient: { nom: record.nom, prenom: record.prenom, patientKey },
    category: 'compte_rendu' as const,
    onAudit,
  }

  let raw: string
  try {
    raw = await callClaudeSecure(callOpts)
  } catch (err) {
    if (err instanceof UnmaskedDocumentsError && onUnmaskedDocsConfirm) {
      const ok = await onUnmaskedDocsConfirm(err.unmaskedDocs)
      if (!ok) throw new Error('UNMASKED_DOCS_CANCELLED')
      raw = await callClaudeSecure({ ...callOpts, userAcknowledgedUnmasked: true })
    } else {
      throw err
    }
  }

  const parsed = parseCompteRendu(raw, { sourceHash, enTete: buildEnTete(record) })
  if (!parsed) throw new Error('Réponse invalide — JSON inattendu')

  // Les saisies seules : les consignes du prompt citent elles aussi ces termes.
  const praticienText = [...Object.values(src), instructions].filter(v => typeof v === 'string').join('\n')
  const { enTete, ...content } = parsed.data
  return { ...parsed, data: { enTete, ...removeForbiddenSentences(content, praticienText) } }
}
