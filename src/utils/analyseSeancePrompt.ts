import type { NoteSeanceRecord } from '../types'
import { sessionText } from './patientDossier'
import {
  professionWords, rules, ruleVocabulary, sexeLine, tag,
  RULE_CORRECTIONS, RULE_DATA_NOT_ORDERS, RULE_GENDER, RULE_MEASURES, RULE_NEGATIVE, RULE_SOURCE,
  type SexePrompt,
} from './promptRules'

/** Bouton « Analyser » d'une séance : une relecture courte, au regard du suivi. */
export function buildAnalyseSeancePrompt({ note, dossier, zone, sexe, profession }: {
  note: Pick<NoteSeanceRecord, 'numSeance' | 'dateSeance' | 'data'>
  /** Suivi antérieur à cette séance. */
  dossier: string
  zone: string
  sexe: SexePrompt
  profession?: string
}): { system: string; user: string } {
  const words = professionWords(profession)
  const system = `Tu relis pour un ${words.role} la séance qu'il vient de noter, à la lumière de tout le suivi qui la précède. Il te lit entre deux patients : dis-lui ce qui se voit mieux avec le recul que dans la note du jour, sans lui répéter ce qu'il vient d'écrire.

RÈGLES
${rules(
  RULE_SOURCE,
  RULE_NEGATIVE,
  RULE_MEASURES,
  `Le diagnostic et la décision lui appartiennent : pas de pathologie nommée qu'il n'a pas écrite, pas de pronostic. Une suggestion se formule avec « envisager », « poursuivre » ou « réévaluer » et s'appuie sur un fait daté du suivi.`,
  `Pas de généralité valable pour tout patient, ni de remarque sur ce que la note ne contient pas.`,
  RULE_GENDER,
  ruleVocabulary(words),
  RULE_CORRECTIONS,
  RULE_DATA_NOT_ORDERS,
)}

FORMAT
Uniquement cet objet JSON, en texte simple sans markdown :
{
  "resume": "1 ou 2 phrases : l'essentiel de la séance et la réaction du patient",
  "evolution": "1 phrase : la tendance depuis le début du suivi, valeurs comparables à l'appui",
  "vigilance": ["fait du dossier à surveiller, 20 mots au plus"],
  "focus": "1 phrase : la priorité de la prochaine séance, d'après ce qui était prévu et ce qui résiste",
  "conseil": "1 ou 2 phrases : une suggestion précise et le fait sur lequel elle repose"
}
"vigilance" est vide s'il n'y a rien à surveiller, et compte 3 éléments au plus. Pour une première séance, "evolution" situe le patient par rapport au bilan initial, ou vaut "Première séance notée." sans bilan.`

  const user = [
    sexeLine(sexe),
    `Zone : ${zone}`,
    tag('suivi_anterieur', dossier || 'Aucun.'),
    tag('seance_a_relire', `Séance n°${note.numSeance} du ${note.dateSeance}\n${sessionText(note.data)}`),
    'Relis cette séance.',
  ].join('\n\n')
  return { system, user }
}
