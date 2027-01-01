/**
 * Dossiers de démonstration. Tous les patients, médecins et évènements sont inventés.
 *
 * Un cas donne chaque mesure une seule fois, avec ses valeurs au bilan initial,
 * intermédiaire et final : les trois bilans ne peuvent donc pas se contredire.
 */
import type { BilanType, Hypothese, NoteSeanceRecord, Sexe } from '../types'

export type Obj = Record<string, unknown>
export type Session = NoteSeanceRecord['data']
type Exercice = NonNullable<Session['exercicesDomicile']>[number]

/** Dates d'un dossier, comptées en jours depuis le lundi de la semaine du bilan initial. */
export interface Jours {
  /** JJ/MM/AAAA */
  d: (j: number) => string
  /** AAAA-MM-JJ */
  iso: (j: number) => string
  /** JJ/MM, pour citer une date dans une phrase */
  c: (j: number) => string
  /** Date de naissance d'un patient qui a cet âge au bilan initial. */
  ne: (age: number, mois: number, jour: number) => string
}

/** Trois valeurs : bilan initial, intermédiaire, final. */
export type Trio = readonly [initial: string, milieu: string, fin: string]

export interface Seance {
  j: number
  eva: string
  evolution: 'Amélioré' | 'Stable' | 'Aggravé'
  observance: 'Fait régulièrement' | 'Irrégulièrement' | 'Non fait'
  tolerance: 'Bien toléré' | 'Partiellement toléré' | 'Aggravation transitoire' | 'Aggravation persistante'
  toleranceDetail?: string
  note: string
  faits: string[]
  dosage: string
  mesures: [nom: string, resultat: string][]
  suite: string[]
  plan: string
  exos: Exercice[]
}

export interface Objectif {
  titre: string
  cible: string
  /** Échéance, en jours. */
  j: number
  /** Bilan de sortie. */
  statut: 'Atteint' | 'Partiellement atteint' | 'Non atteint'
  commentaire: string
}

/** Zone douloureuse hachurée, en pixels de public/body-chart.png. */
export interface Trait { x: number; y: number; rx: number; ry: number; angle?: number; couleur?: string }

export interface Cas {
  nom: string
  prenom: string
  naissance: string
  sexe: Sexe
  bilanType: BilanType
  zone: string
  customLabel?: string
  pathologie: string
  /** Nombre de jours entre le bilan final et aujourd'hui. */
  finiIlYa: number
  jours: { initial: number; milieu: number; fin: number }
  evn: { pire: Trio; mieux: Trio; moy: Trio }
  /** Clé du bilan initial → valeurs. */
  scores: Record<string, Trio>
  psfs: [nom: string, valeurs: Trio, note: string][]
  objectifs: Objectif[]
  prescriptions: { j: number; nbSeances: number; prescripteur: string }[]
  dessin: Trait[]
  initial: {
    diagnosticPhysio: string
    notes: string
    hypotheses: Omit<Hypothese, 'id' | 'poseeLe' | 'decideLe'>[]
    conclusion: string
    data: Obj
  }
  milieu: { notes: string; data: Obj }
  fin: { notes: string; data: Obj }
  seances: Seance[]
}

export type ConstruireCas = (t: Jours) => Cas

// ── Raccourcis de saisie ───────────────────────────────────────────────────

/** Résultat de test, au format des champs +/- des bilans. */
export const t = (status: '+' | '-', details = '') => JSON.stringify({ status, details })
/** Amplitudes : actif gauche, actif droit, passif gauche, passif droit. */
export const amp = (ag: string, ad: string, pg: string, pd: string) => ({ ag, ad, pg, pd })
export const gd = (gauche: string, droite: string) => ({ gauche, droite })
/** Perte de mobilité du rachis. */
export const perte = (p: 'Maj' | 'Mod' | 'Min' | 'Nulle', symptomes: string) => ({ perte: p, symptomes })
/** Ligne du tableau de mobilité du bilan intermédiaire. */
export const mob = (initial: string, actuel: string, gain: string, sympt: string) => ({ initial, actuel, gain, sympt })
export const ia = (initial: string, actuel: string) => ({ initial, actuel })

const tous = (keys: string[], value: string): Record<string, string> => Object.fromEntries(keys.map(k => [k, value]))

const ROUGES_COMMUNS = ['traumatismeRecent', 'troublesMarche', 'perteAppetit', 'pertePoids', 'fatigueInexpliquee', 'csIs', 'atcdCancer', 'tabagisme']
const ROUGES_HAUT = ['cephalees', 'cephaleesIntenses', 'troublesMotricite', 'fievre', 'douleurThoracique', 'douleurDigestion', 'dizziness', 'dropAttacks', 'diplopie', 'dysarthrie', 'dysphagie', 'nystagmus', 'nausees', 'numbness']
const ROUGES_BAS = ['fievre', 'douleurTouxEternuement', 'fonctionVesicaleAnale']

const ROUGES = {
  haut: [...ROUGES_COMMUNS, ...ROUGES_HAUT],
  bas: [...ROUGES_COMMUNS, ...ROUGES_BAS],
  epaule: [...ROUGES_COMMUNS.filter(k => k !== 'fatigueInexpliquee'), ...ROUGES_HAUT.slice(0, 6), 'fatigueRF'],
}

interface TexteRouge { tttMedical: string; antecedents: string; comorbidites: string; sommeilQuantite: string; sommeilQualite: string; imageries: string }

export const rouges = (region: 'haut' | 'bas' | 'epaule', textes: TexteRouge, positifs: Record<string, string> = {}): Obj => ({
  ...tous(ROUGES[region], 'non'), ...textes, ...positifs,
})

interface TexteJaune {
  croyancesOrigine: string; croyancesTtt: string; attentes: string; strategieCoping: string; peurEvitementMouvements: string
  autoEfficacite: 'faible' | 'moyen' | 'fort'; flexibilitePsy: 'faible' | 'moyenne' | 'forte'
}
export const jaunes = (textes: TexteJaune, positifs: string[] = []): Obj => ({
  ...tous(['hypervigilance', 'catastrophisme', 'peurEvitement', 'anxiete', 'depression'], 'non'), ...tous(positifs, 'oui'), ...textes,
})

/** `mepris` : le bilan d'épaule regroupe collègues et direction en une seule question. */
export const bleus = (stressNiveau: number, positifs: string[] = [], antecedentsAtDetails = 'aucun', mepris = ['sousEstimeCollegues', 'sousEstimeDirection']): Obj => ({
  ...tous(['enAt', 'antecedentsAt', 'travailExigeant', ...mepris, 'manqueControle', 'travailAggrave', 'politiqueFlexible', 'difficultesAcces', 'conditionsSocioEco', 'litige'], 'non'),
  ...tous(positifs, 'oui'), antecedentsAtDetails, stressNiveau,
})

interface Exo { nom: string; categorie: string; series: string; reps: string; repos: string; freq: string; desc: string }
export const exo = ({ nom, categorie, series, reps, repos, freq, desc }: Exo, fait = true): Exercice => ({
  nom, fait, categorie, protocole: { series, tempsOuReps: reps, recuperation: repos, frequence: freq }, description: desc, source: 'manuel',
})

export const RIEN_DE_NOUVEAU = {
  redFlagNouveau: 'non',
  redFlagItems: tous(['fievre', 'pertePoids', 'douleurNoctIrred', 'atcdCancer', 'troublesNeuro', 'traumatisme', 'troublesSphincter'], 'non'),
}
