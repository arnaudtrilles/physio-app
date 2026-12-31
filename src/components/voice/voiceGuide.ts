import type { BilanType } from '../../types'

export interface GuideItem {
  id: string
  label: string
  /** Rappel propre à la zone, en quelques mots. */
  hint?: string
  /** Débuts de mots, sans accent, qui signalent que le point a été abordé. */
  words: string[]
}

export type GuideKind = 'bilan' | 'intermediaire' | 'seance'

const ZONE: Record<BilanType, { flags: string; flagWords?: string[]; mobility: string; tests: string; testWords: string[]; score: string }> = {
  epaule: { flags: 'traumatisme, fièvre, douleur nocturne', mobility: 'flexion, abduction, rotations', tests: 'Hawkins, Jobe, arc douloureux', testWords: ['hawkins', 'jobe', 'neer', 'arc douloureux', 'lift', 'speed', 'yocum'], score: 'PSFS, DASH' },
  genou: { flags: 'traumatisme, gonflement, blocage', mobility: 'flexion, extension', tests: 'Lachman, Thessaly, Noble', testWords: ['lachman', 'thessaly', 'noble', 'mcmurray', 'tiroir'], score: 'PSFS, KOOS' },
  hanche: { flags: 'traumatisme, fièvre, douleur nocturne', mobility: 'flexion, rotations', tests: 'FADIR, FABER, Trendelenburg', testWords: ['fadir', 'faber', 'trendelenburg', 'thomas', 'ober'], score: 'PSFS, HOOS' },
  cheville: { flags: 'règles d’Ottawa, appui possible', flagWords: ['ottawa', 'appui'], mobility: 'flexion dorsale, genou au mur', tests: 'tiroir, talar tilt, Thompson', testWords: ['tiroir', 'talar', 'thompson', 'squeeze', 'kleiger'], score: 'PSFS, FAAM' },
  cervical: { flags: 'vertiges, troubles visuels, traumatisme', flagWords: ['vertige', 'visuel'], mobility: 'rotations, flexion, inclinaisons', tests: 'Spurling, distraction, ULNT', testWords: ['spurling', 'distraction', 'ulnt', 'adson'], score: 'PSFS, NDI' },
  lombaire: { flags: 'sphincters, déficit moteur, perte de poids', flagWords: ['sphincter', 'deficit moteur', 'queue de cheval'], mobility: 'flexion, extension, inclinaisons', tests: 'Lasègue, réflexes, sensibilité', testWords: ['lasegue', 'slump', 'reflexe', 'sensibilite', 'laslett'], score: 'PSFS, ODI' },
  generique: { flags: 'perte de poids, fièvre, douleur nocturne', mobility: 'amplitudes et côté', tests: 'nom, côté, résultat', testWords: ['test'], score: 'PSFS' },
  geriatrique: { flags: 'chutes, perte de poids, malaises', flagWords: ['chute', 'malaise'], mobility: 'transferts, marche, escaliers', tests: 'TUG, lever de chaise, équilibre', testWords: ['tug', 'timed', 'lever', 'equilibre', 'tinetti', 'sppb'], score: 'autonomie, aides techniques' },
  'drainage-lymphatique': { flags: 'thrombose, infection, insuffisance cardiaque', flagWords: ['thrombose', 'phlebite', 'infection', 'cardiaque', 'contre-indication'], mobility: 'amplitudes, lourdeur', tests: 'périmètres, Stemmer, godet', testWords: ['perimetre', 'stemmer', 'godet', 'stade'], score: 'retentissement au quotidien' },
}

const MOBILITY = ['mobilite', 'amplitude', 'flexion', 'extension', 'rotation', 'abduction', 'inclinaison', 'degre', 'transfert', 'marche']
const PAIN = ['douleur', 'mal a', 'eva', 'evn', 'sur 10', 'sur dix', '/10']
const FLAGS = ['red flag', 'drapeau', 'perte de poids', 'fievre', 'nocturne', 'traumatisme']
const NEXT = ['prochaine', 'la suite', 'on continue', 'prevoir', 'reevaluation', 'semaine prochaine']

/** Pense-bête affiché pendant l'enregistrement. Il rappelle quoi dire, il n'évalue rien. */
export function voiceGuide(kind: GuideKind, type: BilanType): GuideItem[] {
  const z = ZONE[type]
  const tests = (label: string): GuideItem => ({ id: 'tests', label, hint: z.tests, words: [...z.testWords, 'test'] })
  if (kind === 'seance') return [
    { id: 'douleur', label: 'Douleur du jour', hint: 'sur 10', words: PAIN },
    { id: 'evolution', label: 'Depuis la dernière fois', words: ['mieux', 'ameliore', 'stable', 'pareil', 'aggrav', 'moins bien', 'depuis la derniere'] },
    { id: 'maison', label: 'Exercices à la maison', words: ['maison', 'domicile', 'exercice'] },
    { id: 'fait', label: 'Ce qui a été fait', hint: 'techniques, charges', words: ['mobilisation', 'renforcement', 'massage', 'etirement', 'travail', 'serie', 'proprioception', 'kilo', 'therapie manuelle'] },
    { ...tests('Tests ou mesures'), words: [...z.testWords, ...MOBILITY, 'test'] },
    { id: 'reaction', label: 'Réaction du patient', words: ['tolere', 'reaction', 'supporte', 'fatigu', 'soulag'] },
    { id: 'suite', label: 'Prochaine séance', words: NEXT },
  ]
  if (kind === 'intermediaire') return [
    { id: 'douleur', label: 'Douleur actuelle', hint: 'maximum, minimum', words: PAIN },
    { id: 'evolution', label: 'Évolution depuis le bilan', words: ['mieux', 'ameliore', 'stable', 'aggrav', 'progres', 'evolution'] },
    { id: 'flags', label: 'Nouveaux signes d’alerte', hint: z.flags, words: [...FLAGS, ...(z.flagWords ?? [])] },
    { id: 'mobilite', label: 'Mobilité', hint: z.mobility, words: MOBILITY },
    { id: 'force', label: 'Force', words: ['force', 'mrc', 'sur 5', 'sur cinq', 'faibless'] },
    tests('Tests refaits'),
    { id: 'fonction', label: 'Gestes du quotidien', hint: z.score, words: ['psfs', 'score', 'quotidien', 'activite', 'escalier', 'travail', 'sport'] },
    { id: 'maison', label: 'Suivi des exercices', words: ['maison', 'domicile', 'observance', 'exercice'] },
    { id: 'suite', label: 'Objectifs et suite', words: ['objectif', ...NEXT] },
  ]
  return [
    { id: 'motif', label: 'Motif et histoire', hint: 'depuis quand, comment', words: ['depuis', 'motif', 'consulte', 'vient pour', 'suite a', 'apparu'] },
    { id: 'douleur', label: 'Douleur', hint: 'intensité, siège, ce qui aggrave ou soulage', words: PAIN },
    { id: 'flags', label: 'Signes d’alerte', hint: z.flags, words: [...FLAGS, ...(z.flagWords ?? [])] },
    { id: 'antecedents', label: 'Antécédents et traitements', words: ['antecedent', 'operation', 'opere', 'chirurgie', 'medicament', 'anti-inflammatoire', 'irm', 'radio'] },
    { id: 'activite', label: 'Travail et sport', words: ['travail', 'profession', 'metier', 'sport', 'retraite', 'sedentaire'] },
    { id: 'mobilite', label: 'Mobilité', hint: z.mobility, words: MOBILITY },
    { id: 'force', label: 'Force', words: ['force', 'mrc', 'sur 5', 'sur cinq', 'faibless'] },
    tests('Tests'),
    { id: 'fonction', label: 'Retentissement', hint: z.score, words: ['psfs', 'score', 'quotidien', 'gene', 'difficulte', 'escalier', 'autonomie'] },
    { id: 'projet', label: 'Objectifs et plan', words: ['objectif', 'plan', 'projet', 'reeducation', 'seances par', 'fois par semaine'] },
  ]
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, ' ').toLowerCase()

/** Points déjà abordés dans le texte transcrit. Simple repérage de mots, fait sur l'appareil. */
export function heardItems(items: GuideItem[], text: string): Set<string> {
  const heard = ` ${fold(text)}`
  return new Set(items.filter(i => i.words.some(w => {
    const word = fold(w)
    return /^\W/.test(word) ? heard.includes(word) : new RegExp(`[^\\p{L}\\d]${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(heard)
  })).map(i => i.id))
}
