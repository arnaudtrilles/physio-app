import { raisonnementText } from './raisonnement'
import type { BilanRecord, BilanIntermediaireRecord } from '../types'
import { BILAN_LABELS, BILAN_VALUES } from './bilanLabels'
import { measureTrends, trendLine, spellScore } from './measureTrends'
import {
  DOULEUR_LABELS, EXAM_LABELS, FLAG_LABELS, FORCE_LABELS, NEURO_LABELS, SCORE_LABELS, TESTS_LABELS,
} from './pdfGenerator'

/**
 * Transforme un bilan en sections texte, sans rien écarter : un champ inconnu est
 * imprimé avec un libellé déduit de sa clé plutôt qu'oublié. C'est ce qui distingue
 * l'archive du PDF de courrier, qui ne garde que les éléments positifs.
 */

export interface ContentField { label: string; value: string }
export interface ContentSection { title: string; fields: ContentField[] }

const SECTION_TITLES: Record<string, string> = {
  infosGenerales: 'Patient et antécédents',
  douleur: 'Douleur', redFlags: 'Drapeaux rouges', yellowFlags: 'Drapeaux jaunes',
  blueBlackFlags: 'Drapeaux bleus et noirs', cinqD3N: '5D 3N', ottawa: "Critères d'Ottawa",
  antecedentsEntorse: "Antécédents d'entorse", examClinique: 'Examen clinique',
  examenClinique: 'Examen clinique', forceMusculaire: 'Force musculaire', neurologique: 'Examen neurologique',
  mecanosensibilite: 'Mécanosensibilité', mouvementsRepetes: 'Mouvements répétés',
  testsLigamentaires: 'Tests ligamentaires', tests: 'Tests', testsSpecifiques: 'Tests spécifiques',
  equilibre: 'Équilibre', psfs: 'PSFS', scores: 'Scores', contrat: 'Contrat thérapeutique',
  contratKine: 'Contrat thérapeutique', conseils: 'Conseils et recommandations',
  questionnaireResults: 'Résultats des questionnaires', narrativeReport: 'Bilan dicté',
  contexte: 'Contexte de vie', chutes: 'Chutes', troncCommun: 'Évolution générale',
  moduleSpecifique: 'Examen de la zone', synthese: 'Synthèse', admin: 'Séance', evolution: 'Évolution',
  comparatif: 'Comparaison avec le bilan initial', plan: 'Plan de traitement', anamnese: 'Anamnèse',
  mesures: 'Mesures', icf: 'Cadre CIF', dxDifferentiel: 'Diagnostic différentiel',
  contreIndications: 'Contre-indications', objectifs: 'Objectifs',
}

const LABELS: Record<string, string> = {
  ...TESTS_LABELS, ...NEURO_LABELS, ...FORCE_LABELS, ...EXAM_LABELS, ...SCORE_LABELS, ...FLAG_LABELS, ...DOULEUR_LABELS,
  ag: 'Actif G', ad: 'Actif D', pg: 'Passif G', pd: 'Passif D',
  recos: 'Recommandations', conseilsRecos: 'Recommandations', autoReeducation: 'Auto-rééducation',
  frequenceDuree: 'Fréquence / durée', objectifsSMART: 'Objectifs SMART', objectifsSMARTItems: 'Objectif',
  objectifs: 'Objectifs', dateCible: 'Échéance', cible: 'Cible', titre: 'Titre',
  mobiliteGenou: 'Mobilité genou', mobiliteHanche: 'Mobilité hanche', mobiliteLombaire: 'Mobilité lombaire',
  mobiliteCheville: 'Mobilité cheville', mobiliteCervical: 'Mobilité cervicale', mob: 'Mobilité', mobilite: 'Mobilité',
  mobAutres: 'Mobilité, autres', autresForce: 'Autres tests de force', autresTestsForce: 'Autres tests de force',
  modifSymp: 'Modification des symptômes', modifSymptomes: 'Modification des symptômes',
  nbSeances: 'Nombre de séances', evolutionGlobale: 'Évolution globale', evn: 'EVN',
  pireActuel: 'Pire, actuel', pireInitial: 'Pire, initial', mieuxActuel: 'Mieux, actuel', mieuxInitial: 'Mieux, initial',
  moyActuel: 'Moyenne, actuelle', moyInitial: 'Moyenne, initiale', sympt: 'Symptômes', gain: 'Gain',
  resumePEC: 'Résumé de la prise en charge', resultatsObtenus: 'Résultats obtenus', facteursLimitants: 'Facteurs limitants',
  autoExercices: 'Auto-exercices', precautions: 'Précautions', suiviUlterieur: 'Suivi ultérieur', suiviDetails: 'Détails du suivi',
  infoMedecin: 'Information au médecin', motif: 'Motif de sortie', motifDetails: 'Détails du motif', dateFin: 'Date de fin',
  evnFinal: 'EVN finale', display: 'Résultat', interpretation: 'Interprétation', subscores: 'Sous-scores',
  bilanEvolution: "Bilan de l'évolution", validationObjectifs: 'Validation des objectifs',
  ajustementPlan: 'Ajustement du plan', nouvellesPriorites: 'Nouvelles priorités', nouveauxExercices: 'Nouveaux exercices',
  evnReposAct: 'EVA au repos', evnMvtAct: 'EVA au mouvement', retentissementDouleur: 'Retentissement de la douleur',
  peurTomber: 'Peur de tomber', nouvellesChutes: 'Nouvelles chutes', chutesDetail: 'Chutes, détail', aidesTechEvol: 'Aides techniques, évolution',
  forceGlobale: 'Force globale', mobiliteEvol: 'Mobilité, évolution', equilibreObs: 'Équilibre, observation', acquisitions: 'Acquisitions', seanceNum: 'Séance n°',
  transcription: 'Transcription de la dictée', lieuVie: 'Lieu de vie', aidesTech: 'Aides techniques', aidesHum: 'Aides humaines',
  ...BILAN_LABELS,
}

// Dessins (rendus en image), réglages d'écran et réponses codées question par
// question, dont le total et l'interprétation figurent déjà dans les scores.
const SKIP = new Set([
  'bodyChart', '_mode', 'id', 'color', 'generatedAt', 'sourceHash', 'enTete',
  'versionSchema', 'modeBilan', 'bodyChartDrawing', 'photos',
  'questionnaireAnswers', 'sppbRawData', 'tinettiAnswers', 'fesIAnswers', 'miniGdsAnswers',
])

const STATUS: Record<string, string> = { '+': 'Positif', '-': 'Négatif', oui: 'Oui', non: 'Non', Maj: 'Majeure', Mod: 'Modérée', Min: 'Minime' }

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Champs déclinés : « tugRemarques », « bessGauche », « courseSympt ». */
const SUFFIXES: [string, string][] = [['_detail', ' (précision)'], ['Remarques', ' (remarques)'], ['Sympt', ' (symptômes)'], ['Gauche', ', gauche'], ['Droite', ', droite'], ['Act', ', actuel'], ['Init', ', initial']]

export const labelOf = (key: string, parent = ''): string => {
  const known = LABELS[`${parent}.${key}`] ?? LABELS[key]
  if (known) return known
  for (const [end, words] of SUFFIXES) if (key.endsWith(end) && key !== end) return labelOf(key.slice(0, -end.length), parent) + words
  return key.replace(/_/g, ' ').replace(/([a-zà-ÿ0-9])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase())
}

const parsed = (v: unknown): unknown => {
  if (typeof v !== 'string' || !/^\s*[{[]/.test(v)) return v
  try {
    const out: unknown = JSON.parse(v)
    return typeof out === 'object' ? out : v
  } catch { return v }
}

/** « 2026-09-21 » (champ date du formulaire) devient « 21/09/2026 ». */
export const readableDate = (s: string) => s.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1')

const text = (v: unknown): string => {
  // Une case laissée vide n'est pas une réponse négative.
  if (typeof v === 'boolean') return v ? 'Oui' : ''
  if (typeof v === 'number') return String(v)
  if (typeof v !== 'string' || v.startsWith('data:')) return ''
  const s = v.trim()
  return STATUS[s] ?? BILAN_VALUES[s] ?? readableDate(s)
}

const visible = (o: Obj): [string, unknown][] =>
  Object.entries(o).filter(([k]) => !SKIP.has(k)).map(([k, v]) => [k, parsed(v)])

/** Valeur sur une ligne, quelle que soit la profondeur. */
const inline = (v: unknown, parent = ''): string => {
  if (Array.isArray(v)) return v.map(x => inline(parsed(x), parent)).filter(Boolean).join(', ')
  if (!isObj(v)) return text(v)
  if ('status' in v || 'details' in v) {
    const rest = Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'status' && k !== 'details'))
    return [text(v.status), text(v.details), inline(rest, parent)].filter(Boolean).join(' - ')
  }
  return visible(v)
    .map(([k, x]) => { const s = inline(x, k); return s && `${labelOf(k, parent)} : ${isObj(x) ? `(${s})` : s}` })
    .filter(Boolean).join(' · ')
}

const fieldsOf = (value: unknown, label: string, parent = ''): ContentField[] => {
  if (Array.isArray(value)) {
    if (!value.some(isObj)) return inline(value) ? [{ label, value: inline(value) }] : []
    return value.map(v => inline(parsed(v), parent)).filter(Boolean).map((v, i) => ({ label: `${label} ${i + 1}`, value: v }))
  }
  if (!isObj(value)) return text(value) ? [{ label, value: text(value) }] : []
  return visible(value).flatMap(([k, v]) => {
    if (Array.isArray(v)) return fieldsOf(v, labelOf(k, parent), k)
    const label = labelOf(k, parent), s = inline(v, k)
    return s ? [{ label, value: label.includes('/') ? s : spellScore(k.replace(/^score(?=[A-Z])/, '').replace(/(?:Act|Init)$/, '').replace(/^[A-Z0-9]+$/, x => x.toLowerCase()), s) }] : []
  })
}

export function contentSections(data: Record<string, unknown> | undefined): ContentSection[] {
  const general: ContentField[] = []
  const sections: ContentSection[] = []
  for (const [key, value] of visible(data ?? {})) {
    if (key === 'narrativeReport' && isObj(value)) {
      const parts = Array.isArray(value.sections) ? value.sections.filter(isObj) : []
      const fields = [
        ...parts.map(p => ({ label: text(p.titre), value: text(p.contenu) })),
        { label: LABELS.transcription, value: text(value.transcription) },
      ].filter(f => f.value)
      if (fields.length) sections.push({ title: SECTION_TITLES.narrativeReport, fields })
      continue
    }
    if (key === 'comparatif') {
      const fields = measureTrends(data).map(t => ({ label: t.label, value: trendLine(t).slice(t.label.length + 3) }))
      if (fields.length) sections.push({ title: SECTION_TITLES.comparatif, fields })
      continue
    }
    // Bilan gériatrique : même contenu que la comparaison, sous des libellés trompeurs.
    if (key === 'troncCommun' && data && 'comparatif' in data) continue
    if (typeof value !== 'object' || value === null) { general.push(...fieldsOf(value, labelOf(key))); continue }
    const fields = fieldsOf(value, key === 'psfs' ? 'Activité' : key === 'objectifs' ? 'Objectif' : labelOf(key), key)
    if (fields.length) sections.push({ title: SECTION_TITLES[key] ?? labelOf(key), fields })
  }
  return general.length ? [{ title: 'Informations générales', fields: general }, ...sections] : sections
}

/** Drapeaux rouges et contre-indications auxquels le praticien a répondu « Oui », dans l'ordre du formulaire. */
export function flagsAnsweredYes(data: Record<string, unknown> | undefined): string[] {
  const common = isObj(data?.troncCommun) && isObj(data.troncCommun.flags) ? data.troncCommun.flags.redFlagItems : undefined
  return [data?.redFlags, common, data?.contreIndications].filter(isObj)
    .flatMap(o => visible(o)).filter(([, v]) => v === true || v === 'oui' || (isObj(v) && v.status === 'oui')).map(([k]) => labelOf(k))
}

export type BilanKind = 'initial' | 'intermediaire' | 'sortie'

/** Un bilan, quel que soit son type, prêt à être mis en page. */
export interface ArchivedBilan {
  kind: BilanKind
  id: number
  nom: string
  prenom: string
  dateNaissance: string
  sexe?: BilanRecord['sexe']
  date: string
  zone: string
  incomplete: boolean
  sections: ContentSection[]
  bodyChart?: string
}

const bodyChartOf = (data: Record<string, unknown> | undefined): string | undefined => {
  const chart = isObj(data?.douleur) ? data.douleur.bodyChart : undefined
  return typeof chart === 'string' && chart ? chart : undefined
}

const single = (title: string, value: unknown): ContentSection[] =>
  text(value) ? [{ title, fields: [{ label: '', value: text(value) }] }] : []

export function archiveInitial(b: BilanRecord): ArchivedBilan {
  const silhouette = visible(b.silhouetteData ?? {})
    .filter(([, z]) => isObj(z) && z.saved)
    .map(([zone, z]) => ({ label: zone, value: inline(Object.fromEntries(Object.entries(z as Obj).filter(([k]) => k !== 'saved'))) }))
  const summary = [
    { label: 'EVN', value: b.evn != null ? `${b.evn}/10` : '' },
    { label: 'Pathologie', value: b.pathologie && b.pathologie !== '—' ? b.pathologie : '' },
    { label: 'Documents joints', value: (b.documents ?? []).map(d => d.name).filter(Boolean).join(', ') },
  ].filter(f => f.value)
  return {
    kind: 'initial', id: b.id, nom: b.nom, prenom: b.prenom, dateNaissance: b.dateNaissance, sexe: b.sexe,
    date: b.dateBilan, zone: b.customLabel || b.zone || b.bilanType || '', incomplete: b.status === 'incomplet',
    bodyChart: bodyChartOf(b.bilanData),
    sections: [
      ...(summary.length ? [{ title: 'Résumé', fields: summary }] : []),
      ...(silhouette.length ? [{ title: 'Zones douloureuses', fields: silhouette }] : []),
      ...contentSections(b.bilanData),
      ...single('Diagnostic physiothérapeutique', b.diagnosticPhysio),
      ...single('Raisonnement clinique', raisonnementText(b.raisonnement && { ...b.raisonnement, horsPdf: false })),
      ...single('Notes', b.notes),
      ...contentSections(b.compteRendu?.data as unknown as Obj | undefined)
        .map(s => ({ ...s, title: `Compte rendu - ${s.title}` })),
    ],
  }
}

export function archiveFollowUp(b: BilanIntermediaireRecord): ArchivedBilan {
  return {
    kind: b.type === 'sortie' ? 'sortie' : 'intermediaire',
    id: b.id, nom: b.nom, prenom: b.prenom, dateNaissance: b.dateNaissance,
    date: b.dateBilan, zone: b.zone || b.bilanType || '', incomplete: b.status === 'incomplet',
    bodyChart: bodyChartOf(b.data),
    sections: [...contentSections(b.data), ...single('Notes', b.notes)],
  }
}

const fileSafe = (s: string) => s.replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^[_.]+|[_.]+$/g, '')

const KIND_FILE: Record<BilanKind, string> = {
  initial: 'Bilan_initial', intermediaire: 'Bilan_intermediaire', sortie: 'Bilan_de_sortie',
}

/** Chemin dans l'archive : un dossier par patient, un fichier par bilan, triés par date. */
export function archivePath(b: ArchivedBilan): string {
  const [, d, m, y] = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(b.date?.trim() ?? '') ?? []
  const date = y ? `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}` : fileSafe(b.date || 'sans_date')
  // La date de naissance évite de mélanger deux homonymes.
  const folder = [b.nom?.toUpperCase() || 'ANONYME', b.prenom, b.dateNaissance?.replace(/\//g, '-')].map(p => fileSafe(p ?? '')).filter(Boolean).join('_')
  return `${folder}/${[date, KIND_FILE[b.kind], fileSafe(b.zone), b.id].filter(Boolean).join('_')}.pdf`
}
