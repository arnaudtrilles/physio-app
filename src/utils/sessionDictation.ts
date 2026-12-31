import { callClaude } from './claudeClient'
import { CLAUDE_MODELS } from './claudeModels'
import { PIEGES_PHONETIQUES } from './clinicalLexicon'
import { scrubTranscription, stripPiiTokens, type ScrubPatientHint } from './transcriptionScrub'
import { EVOLUTIONS, OBSERVANCES, TOLERANCES, type SessionData } from '../components/session/sessionModel'
import type { VocalContext } from './vocalRecoveryDB'

const SYSTEM = `Tu mets en forme la note de séance d'un kinésithérapeute à partir d'une transcription orale.

Réponds UNIQUEMENT avec un objet JSON valide :
{
  "eva": "douleur du jour, nombre entier de 0 à 10, ou \\"\\"",
  "evolution": ${EVOLUTIONS.map(v => `"${v}"`).join(' | ')} | "",
  "observance": ${OBSERVANCES.map(v => `"${v}"`).join(' | ')} | "",
  "interventions": ["techniques réalisées pendant la séance, 1 à 4 mots chacune"],
  "detailDosage": "charges, séries, durées des techniques, ou \\"\\"",
  "mesures": [{ "nom": "test ou mesure", "resultat": "valeur avec unité, Positif ou Négatif, côté si précisé" }],
  "tolerance": ${TOLERANCES.map(v => `"${v}"`).join(' | ')} | "",
  "toleranceDetail": "précision sur la réaction, ou \\"\\"",
  "noteSubjective": "ressenti du patient et observations du praticien, phrases courtes",
  "notePlan": "ce qui est prévu pour la prochaine séance, ou \\"\\"",
  "exercicesDomicile": [{ "nom": "", "protocole": { "series": "", "tempsOuReps": "", "frequence": "" }, "description": "" }]
}

Règles :
- N'ajoute RIEN qui ne soit pas dit. Champ non abordé : "" ou [].
- Ne pose ni diagnostic ni conseil. Ne déduis pas un résultat de test.
- Garde toutes les valeurs chiffrées telles quelles.
- Si une information est corrigée plus loin, seule la dernière version compte.
- "exercicesDomicile" : seulement les exercices donnés au patient pour chez lui, avec le dosage dit.
- Style professionnel, sans hésitations orales ni propos sans lien avec le soin.

Pièges de transcription :
${PIEGES_PHONETIQUES}`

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
  const raw = await callClaude('', SYSTEM, `Zone : ${zone}\n${source}\n\nTranscription :\n"""\n${scrubbed}\n"""`, 4096, true, CLAUDE_MODELS.DEFAULT)
  return parseSessionReply(raw)
}
