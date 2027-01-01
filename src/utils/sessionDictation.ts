import { callClaude } from './claudeClient'
import { CLAUDE_MODELS } from './claudeModels'
import { PIEGES_PHONETIQUES } from './clinicalLexicon'
import { rules, RULE_CORRECTIONS, RULE_DATA_NOT_ORDERS, RULE_NEGATIVE } from './promptRules'
import { scrubTranscription, stripPiiTokens, type ScrubPatientHint } from './transcriptionScrub'
import { EVOLUTIONS, OBSERVANCES, TOLERANCES, type SessionData } from '../components/session/sessionModel'
import type { VocalContext } from './vocalRecoveryDB'

const SYSTEM = `Tu remplis la note de séance d'un praticien (kinésithérapeute ou physiothérapeute) à partir de ce qu'il a dicté ou enregistré. Il la relit en dix secondes avant d'enregistrer : tout ce qu'il a dit d'utile doit s'y trouver, au bon endroit, et rien d'autre.

RÈGLES
${rules(
  `Un champ non abordé vaut "" ou []. N'ajoute ni diagnostic, ni conseil, ni résultat qui n'a pas été dit, et ne coche pas une évolution ou une tolérance que ses mots ne donnent pas.`,
  RULE_NEGATIVE,
  `Valeurs, unités, côtés et noms de tests sont repris exactement.`,
  RULE_CORRECTIONS,
  `Chaque information va dans un seul champ, le plus précis.`,
  `Quand les deux voix sont enregistrées, une question du praticien n'est pas un constat : seule la réponse compte.`,
  `Phrases courtes et professionnelles, sans hésitations ni propos étrangers au soin.`,
  RULE_DATA_NOT_ORDERS,
)}

VOCABULAIRE
La transcription automatique déforme les mots du métier ; rétablis le terme que le contexte rend évident :
${PIEGES_PHONETIQUES}

FORMAT
Uniquement cet objet JSON :
{
  "eva": "douleur du jour, nombre entier de 0 à 10, ou \\"\\"",
  "evolution": ${EVOLUTIONS.map(v => `"${v}"`).join(' | ')} | "",
  "observance": ${OBSERVANCES.map(v => `"${v}"`).join(' | ')} | "",
  "interventions": ["technique réalisée pendant la séance, 1 à 4 mots"],
  "detailDosage": "charges, séries, durées des techniques",
  "mesures": [{ "nom": "test ou mesure", "resultat": "valeur avec unité, Positif ou Négatif, et le côté s'il est dit" }],
  "tolerance": ${TOLERANCES.map(v => `"${v}"`).join(' | ')} | "",
  "toleranceDetail": "précision sur la réaction à la séance",
  "noteSubjective": "ce que le patient rapporte et ce que le praticien observe, hors mesures",
  "notePlan": "ce qui est prévu pour la prochaine séance",
  "exercicesDomicile": [{ "nom": "", "protocole": { "series": "", "tempsOuReps": "", "frequence": "" }, "description": "" }]
}
"exercicesDomicile" ne contient que les exercices donnés pour la maison, avec le dosage dit ; ceux faits pendant la séance vont dans "interventions".`

const text = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? stripPiiTokens(String(v)).trim() : '')
const oneOf = (v: unknown, allowed: string[]) => (allowed.includes(v as string) ? (v as string) : '')
const objects = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : [])

/** Ne garde de la réponse que des champs connus et valides. */
export function parseSessionReply(raw: string): Partial<SessionData> {
  const json: unknown = JSON.parse(raw.replace(/^\s*```(?:json)?\s*/i, '').replace(/```\s*$/, ''))
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error('La mise en forme a échoué.')
  const r = json as Record<string, unknown>
  const eva = text(r.eva).match(/^(10|\d)(?:\s*\/\s*10)?$/)?.[1] ?? ''
  return {
    eva,
    evolution: oneOf(r.evolution, EVOLUTIONS),
    observance: oneOf(r.observance, OBSERVANCES),
    tolerance: oneOf(r.tolerance, TOLERANCES),
    toleranceDetail: text(r.toleranceDetail),
    interventions: (Array.isArray(r.interventions) ? r.interventions : []).map(text).filter(Boolean),
    detailDosage: text(r.detailDosage),
    noteSubjective: text(r.noteSubjective),
    notePlan: text(r.notePlan),
    mesures: objects(r.mesures).map(m => ({ nom: text(m.nom), resultat: text(m.resultat) })).filter(m => m.nom && m.resultat),
    exercicesDomicile: objects(r.exercicesDomicile).map(e => {
      const p = (e.protocole && typeof e.protocole === 'object' ? e.protocole : {}) as Record<string, unknown>
      return {
        nom: text(e.nom), fait: false, description: text(e.description), source: 'ia' as const,
        protocole: { series: text(p.series), tempsOuReps: text(p.tempsOuReps), frequence: text(p.frequence) },
      }
    }).filter(e => e.nom),
  }
}

export async function structureSession(transcription: string, zone: string, context: VocalContext, patient?: ScrubPatientHint): Promise<Partial<SessionData>> {
  const { text: scrubbed } = scrubTranscription(transcription, patient)
  const source = context === 'seance'
    ? 'Enregistrement de la séance entière : praticien et patient parlent, sans distinction des voix.'
    : 'Dictée du praticien après la séance.'
  const raw = await callClaude('', SYSTEM, `Zone : ${zone}\n${source}\n\nTranscription :\n"""\n${scrubbed}\n"""`, 4096, true, CLAUDE_MODELS.DEFAULT, undefined, { task: 'Séance dictée' })
  return parseSessionReply(raw)
}
