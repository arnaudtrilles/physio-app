import type { LetterType, LetterFormData, BilanRecord, BilanIntermediaireRecord, NoteSeanceRecord } from '../types'
import { computeAge } from './age'
import { parseFrDate } from './parseFrDate'
import { measureTrends, trendLine, type MeasureTrend } from './measureTrends'
import { sortieTrends } from '../lib/pdfReportPrompts'
import {
  professionWords, rules, ruleVocabulary, sexeFromCivilite, sexeLine, tag,
  RULE_CORRECTIONS, RULE_DATA_NOT_ORDERS, RULE_GENDER, RULE_MEASURES, RULE_NEGATIVE, RULE_PLACEHOLDERS,
  RULE_PROPOSE, RULE_SOURCE, RULE_TREATMENT,
} from './promptRules'

export const LETTER_TYPES: Array<{
  id: LetterType
  label: string
  description: string
  color: string
}> = [
  {
    id: 'fin_pec',
    label: 'Fin de prise en charge',
    description: 'Traitement terminé, objectifs atteints',
    color: '#16a34a',
  },
  {
    id: 'fin_pec_anticipee',
    label: 'Fin anticipée',
    description: 'Arrêt avant la fin pour raison clinique',
    color: '#0891b2',
  },
  {
    id: 'demande_avis',
    label: "Demande d'avis / orientation",
    description: 'Orienter vers un autre professionnel',
    color: '#7c3aed',
  },
  {
    id: 'demande_imagerie',
    label: "Demande d'imagerie",
    description: 'Échographie, IRM, radio, scanner',
    color: '#2563eb',
  },
  {
    id: 'demande_prescription',
    label: 'Renouvellement / prescription',
    description: 'Nouvelle ordonnance ou double prescription',
    color: '#db2777',
  },
  {
    id: 'suivi',
    label: 'Courrier de suivi',
    description: "Point intermédiaire sur l'évolution",
    color: '#f59e0b',
  },
  {
    id: 'echec_pec',
    label: 'Échec ou dégradation',
    description: 'Réorientation nécessaire',
    color: '#dc2626',
  },
]

export function getLetterTypeMeta(type: LetterType) {
  return LETTER_TYPES.find(t => t.id === type)!
}

const isFilled = (v: string | undefined | null): v is string =>
  typeof v === 'string' && v.trim() !== '' && v.trim() !== '—' && !/^\(.+\)$/.test(v.trim())

function letterSystemPrompt(profession: string): string {
  const words = professionWords(profession)
  return `Tu es ${words.role} (${words.pays}) et tu écris à un médecin ou à un confrère au sujet d'un patient que tu suis. Ton lecteur a une minute : il doit comprendre dès le premier paragraphe de qui et de quoi il s'agit, puis trouver les faits utiles à sa décision, et finir en sachant ce que tu attends de lui.

RÈGLES
${rules(
  RULE_SOURCE,
  RULE_NEGATIVE,
  RULE_MEASURES,
  RULE_PROPOSE,
  RULE_TREATMENT,
  RULE_GENDER,
  ruleVocabulary(words),
  RULE_PLACEHOLDERS,
  RULE_CORRECTIONS,
  RULE_DATA_NOT_ORDERS,
)}

ÉCRITURE
- De la prose : des paragraphes séparés par une ligne vide, sans titre, liste, gras ni markdown.
- Une page au plus, soit 220 à 360 mots entre la salutation et la formule finale quand la matière le permet. Avec peu de données, un courrier court et juste vaut mieux qu'un courrier rempli.
- Les champs ont été remplis séparément et se recoupent souvent : fusionne-les, chaque fait n'apparaît qu'une fois.
- Relie les faits (« malgré », « tandis que », « depuis ») au lieu de les aligner. Garde les chiffres qui montrent l'état du patient ou son évolution, laisse les détails de séance.
- Chaque paragraphe commence par son information principale. Exemple de style, dont le contenu ne doit jamais être repris :
  à éviter : « Il présentait des douleurs. Il avait une EVN à 7/10. Il ne pouvait pas monter les escaliers. Nous avons réalisé 12 séances. »
  à viser : « À son arrivée, une douleur cotée à 7/10 l'empêchait de monter les escaliers. Douze séances de renforcement du membre inférieur lui ont permis de les reprendre sans appui. »
- Pas de remplissage : ni « il est à noter que », ni « dans le cadre de », ni remerciement que le praticien n'a pas écrit.
- Ton confraternel et sobre : pas d'emphase, pas de regret, pas de jugement sur le patient ni sur la qualité du dossier.
- Emploie la désignation complète du patient une seule fois, au début ; ensuite « le patient » ou « la patiente ».

RÉPONSE
Uniquement le courrier, de la salutation à la formule finale fournies, recopiées mot pour mot. L'en-tête, la date, l'objet et la signature sont ajoutés par l'application.`
}

const isConfrere = (d: LetterFormData): boolean =>
  /conf|cons/i.test(d.titreDestinataire ?? '')

export function letterSalutation(d: LetterFormData, type?: LetterType): string {
  if (isConfrere(d)) return `${d.titreDestinataire.trim()},`
  if (type === 'suivi' && /confr/i.test(d.typeDest ?? '')) return 'Cher confrère,'
  return isFilled(d.nomDestinataire) ? `Bonjour Docteur ${d.nomDestinataire.trim()},` : 'Bonjour Docteur,'
}

/** « Dr DUPONT » saisi comme nom donnerait « Docteur Dr DUPONT » une fois le nom réinjecté. */
export const tidyLetter = (text: string): string =>
  text.trim().replace(/\bDocteur\s+(?:Dr\.?|Docteur)\s+/gi, 'Docteur ')

interface LetterSpec {
  fields: Partial<Record<keyof LetterFormData, string>>
  plan: string[]
}

const ACCORD: Record<string, string> = {
  oui: "Le patient est informé et d'accord.",
  non: "La démarche n'a pas encore été abordée avec le patient.",
}

const LETTER_SPECS: Record<LetterType, LetterSpec> = {
  fin_pec: {
    fields: {
      dateFinPec: 'Date de fin', resumeBilanInitial: 'Tableau initial', traitement: 'Traitement effectué',
      resultats: 'Résultats et état actuel', recommandations: 'Conseils donnés au patient', suite: 'Suite proposée',
    },
    plan: [
      "Annonce de la fin de la prise en charge : le patient, le motif, la période.",
      'Tableau de départ en deux ou trois phrases, puis le traitement par grands axes avec le nombre de séances.',
      "Résultats : ce qui a changé, valeurs de départ et d'arrivée à l'appui, et ce qui reste limité s'il y a lieu.",
      'Conseils donnés au patient et suite proposée.',
    ],
  },
  fin_pec_anticipee: {
    fields: {
      dateFinPec: "Date d'arrêt", resumeBilanInitial: 'Tableau initial', traitement: 'Traitement effectué',
      raisonArret: "Raison de l'arrêt", etatActuel: "État au moment de l'arrêt", recommandations: 'Conseils donnés au patient',
    },
    plan: [
      "Annonce de l'arrêt avant le terme prévu : le patient, le motif de la prise en charge, la date, et la raison dite simplement.",
      'Tableau de départ puis traitement par grands axes.',
      "État du patient au moment de l'arrêt.",
      'Conseils donnés, et disponibilité pour reprendre la prise en charge si besoin.',
    ],
  },
  demande_avis: {
    fields: {
      resumePec: 'Résumé de la prise en charge', typePro: 'Professionnel dont l\'avis est souhaité',
      raisonOrientation: "Raison de l'orientation", nomProRecommande: 'Professionnel suggéré',
    },
    plan: [
      "Le patient, le motif de la prise en charge, et dès ce premier paragraphe l'avis que tu souhaites.",
      'Ce qui a été fait et le résultat obtenu.',
      "Les constats qui motivent la demande, dans les termes de la raison fournie.",
      "La demande elle-même, en laissant le médecin juge de l'orientation, avec l'information du patient si elle est fournie.",
    ],
  },
  demande_imagerie: {
    fields: {
      typeImagerie: 'Examen souhaité', zoneAnatomique: 'Zone', justification: 'Justification', antecedents: 'Antécédents',
    },
    plan: [
      "Le patient, le motif de la prise en charge, et dès ce premier paragraphe l'examen que tu soumets à son avis, avec la zone.",
      "Les constats cliniques qui appuient la demande, puis les antécédents et examens antérieurs.",
      "La demande sous forme de question ouverte. N'annonce pas ce que l'examen montrerait et ne nomme pas de lésion suspectée, sauf si le praticien l'a écrite.",
    ],
  },
  demande_prescription: {
    fields: {
      natureDemande: 'Nature de la demande', resumeBilanInitial: 'Tableau et motif', justification: 'Justification',
      indication1: 'Première indication', indication2: 'Seconde indication',
    },
    plan: [
      "Le patient, le motif de la prise en charge, et dès ce premier paragraphe la nature de l'ordonnance souhaitée.",
      "Le parcours jusqu'ici et l'état actuel.",
      "Ce qui reste à travailler et justifie la demande. Si deux indications sont fournies, une phrase pour chacune en les distinguant.",
      'La demande sous forme de question.',
    ],
  },
  suivi: {
    fields: {
      dateBilanInterm: 'Date du bilan intermédiaire', resumeBilanInitial: 'Tableau initial', traitement: 'Traitement mis en place',
      evolution: 'Évolution', pointsPositifs: 'Points positifs', difficultes: 'Difficultés', suite: 'Suite prévue',
    },
    plan: [
      "Un point d'étape : le patient, le motif, le début de la prise en charge.",
      'Tableau de départ en deux phrases, puis le traitement par grands axes.',
      "L'évolution : les acquis, puis ce qui résiste. Si un seul des deux est fourni, ne parle que de celui-là.",
      'La suite prévue.',
    ],
  },
  echec_pec: {
    fields: {
      dateFinPec: 'Date de fin', resumeBilanInitial: 'Tableau initial', traitementsEssayes: 'Approches essayées',
      constat: 'Constat actuel', scoresFonctionnels: 'Scores fonctionnels', orientation: 'Orientation proposée', avisPersonnel: 'Avis du praticien',
    },
    plan: [
      "Le patient, le motif de la prise en charge, et le constat dit d'emblée : l'amélioration attendue n'est pas au rendez-vous.",
      'Tableau de départ puis approches essayées, par grands axes, avec le nombre de séances.',
      'Le constat actuel, chiffres et scores à l\'appui.',
      "L'orientation proposée et l'avis du praticien, soumis à l'appréciation du médecin.",
    ],
  },
}

export function buildLetterPrompt(
  type: LetterType,
  d: LetterFormData,
  profession: string = 'Kinésithérapeute',
): { system: string; user: string } {
  const spec = LETTER_SPECS[type]
  const line = (label: string, v: string | undefined | null) => (isFilled(v) ? `- ${label} : ${v.trim()}` : '')
  const join = (parts: string[]) => parts.filter(Boolean).join('\n')
  const salutation = letterSalutation(d, type)
  const closing = salutation.startsWith('Bonjour') ? 'Bien cordialement,' : 'Confraternellement,'
  const name = [d.civilitePatient, d.prenomPatient, d.nomPatient].filter(isFilled).map(v => v.trim()).join(' ')

  const user = [
    sexeLine(sexeFromCivilite(d.civilitePatient)),
    tag('patient', join([
      line('Désignation', name),
      line('Âge', d.dateNaissancePatient), // déjà converti en âge par pseudonymizeForm
      line('Motif de la prise en charge', d.indication),
      line('Début', d.dateDebutPec),
      line('Fréquence', d.frequence),
      line('Nombre de séances', d.nbSeances),
    ])),
    tag('elements_du_courrier', join([
      ...Object.entries(spec.fields).map(([key, label]) => line(label, d[key as keyof LetterFormData])),
      type === 'demande_avis' ? line('Accord du patient', ACCORD[d.accordPatient ?? '']) : '',
    ])),
    `Rédige le courrier « ${getLetterTypeMeta(type).label} ».

Déroulé, un paragraphe par point (saute un point si rien ne l'alimente) :
${spec.plan.map((p, i) => `${i + 1}. ${p}`).join('\n')}

Salutation : ${salutation}
Fin du courrier, sur deux lignes :
Je reste à votre disposition pour tout complément d'information.
${closing}`,
  ].join('\n\n')

  return { system: letterSystemPrompt(profession), user }
}

/** Objet imprimé en tête du courrier. */
export function letterObject(type: LetterType, d: LetterFormData): string {
  switch (type) {
    case 'fin_pec': return 'Fin de prise en charge'
    case 'fin_pec_anticipee': return 'Arrêt anticipé de la prise en charge'
    case 'demande_avis': return 'Demande d’avis'
    case 'demande_imagerie': return ['Demande d’imagerie', d.zoneAnatomique?.trim()].filter(Boolean).join(', ')
    case 'demande_prescription': return d.natureDemande?.trim() || 'Demande de prescription'
    case 'suivi': return 'Point de suivi'
    case 'echec_pec': return 'Évolution défavorable et réorientation'
  }
}

/** Destinataire tel qu'on l'écrit au-dessus de la date. */
export function letterRecipient(d: LetterFormData): string[] {
  const name = d.nomDestinataire?.replace(/^\s*(?:Dr\.?|Docteur)\s+/i, '').trim()
  if (!name) return []
  return [isConfrere(d) ? name : `Docteur ${name}`]
}

/** Mesures connues au départ et aujourd'hui, comparées par l'app. */
export function comparedMeasures(bilans: BilanRecord[], intermediaires: BilanIntermediaireRecord[]): MeasureTrend[] {
  const last = <T extends { dateBilan: string }>(list: T[]) => [...list].sort((a, b) => parseFrDate(a.dateBilan) - parseFrDate(b.dateBilan)).pop()
  const followUp = last(intermediaires.filter(r => r.status === 'complet'))
  if (!followUp) return []
  const baseline = last(bilans.filter(b => b.status === 'complet' && parseFrDate(b.dateBilan) <= parseFrDate(followUp.dateBilan)))
  return followUp.type === 'sortie' ? sortieTrends(followUp.data ?? {}, baseline?.evn) : measureTrends(followUp.data, baseline?.bilanData)
}

export const trendsSentence = (trends: MeasureTrend[]): string =>
  trends.length ? `Mesures comparées : ${trends.map(trendLine).join(' ; ')}.` : ''

export function letterTitleFor(type: LetterType, d: LetterFormData): string {
  const meta = getLetterTypeMeta(type)
  const dest = d.nomDestinataire ? ` — ${d.nomDestinataire}` : ''
  const today = new Date().toLocaleDateString('fr-FR')
  return `${meta.label}${dest} — ${today}`
}

// ─────────────────────────────────────────────────────────────────────────────
//  Pré-remplissage riche d'un courrier depuis les données patient
// ─────────────────────────────────────────────────────────────────────────────

export function buildPatientPrefill(
  patientKey: string,
  bilans: BilanRecord[],
  intermediaires: BilanIntermediaireRecord[],
  notes: NoteSeanceRecord[],
): LetterFormData {
  // ── Tri chronologique ────────────────────────────────────────────────────
  const sortedBilans = [...bilans].sort((a, b) => parseFrDate(a.dateBilan) - parseFrDate(b.dateBilan))
  const firstBilan = sortedBilans[0]
  const latestBilan = sortedBilans[sortedBilans.length - 1]
  const sortedInterm = [...intermediaires].sort((a, b) => parseFrDate(a.dateBilan) - parseFrDate(b.dateBilan))
  const latestInterm = sortedInterm[sortedInterm.length - 1]
  const sortedNotes = [...notes].sort((a, b) => parseFrDate(a.dateSeance) - parseFrDate(b.dateSeance))
  const latestNote = sortedNotes[sortedNotes.length - 1]

  // ── Identité ─────────────────────────────────────────────────────────────
  const nom = firstBilan?.nom ?? (patientKey.split(' ')[0] ?? '')
  const prenom = firstBilan?.prenom ?? (patientKey.split(' ').slice(1).join(' ') ?? '')
  const dateNaissance = firstBilan?.dateNaissance ?? ''
  const sexe = [...sortedBilans].reverse().find(b => b.sexe)?.sexe
  const age = dateNaissance ? computeAge(dateNaissance) : null

  // ── Indication principale ───────────────────────────────────────────────
  const pathologie = (b: BilanRecord | undefined) => (isFilled(b?.pathologie) ? b.pathologie.trim() : '')
  const indication = pathologie(latestBilan) || (latestBilan?.zone ?? '')
  const zone = latestBilan?.zone ?? ''

  // ── Dates PEC ───────────────────────────────────────────────────────────
  const dateDebut = firstBilan?.dateBilan ?? ''
  const nbSeancesTotal = bilans.length + intermediaires.length + notes.length

  // ── Résumé du bilan initial (auto-rédigé) ───────────────────────────────
  const resumeParts: string[] = []
  if (firstBilan) {
    const motif = pathologie(firstBilan)
    const lieu = firstBilan.zone ? ` (${firstBilan.zone})` : ''
    if (motif || firstBilan.zone) resumeParts.push(`Prise en charge pour ${motif ? `${motif}${lieu}` : firstBilan.zone}${age !== null ? `, à ${age} ans` : ''}.`)
    if (typeof firstBilan.evn === 'number') {
      resumeParts.push(`EVN initiale : ${firstBilan.evn}/10.`)
    }
    if (firstBilan.notes && firstBilan.notes.trim()) {
      resumeParts.push(firstBilan.notes.trim())
    }
  }
  const resumeBilanInitial = resumeParts.join(' ').trim()

  // ── Traitement effectué (synthèse depuis les notes de séance) ───────────
  const interventionsSet = new Set<string>()
  const dosagesRecents: string[] = []
  const tolerances: string[] = []
  for (const n of sortedNotes) {
    for (const i of (n.data?.interventions ?? [])) {
      if (i && i.trim()) interventionsSet.add(i.trim())
    }
    if (n.data?.detailDosage && n.data.detailDosage.trim()) {
      dosagesRecents.push(n.data.detailDosage.trim())
    }
    if (n.data?.tolerance && n.data.tolerance.trim()) {
      tolerances.push(n.data.tolerance.trim())
    }
  }
  const traitementParts: string[] = []
  if (interventionsSet.size > 0) {
    const list = Array.from(interventionsSet).slice(0, 12).join(', ')
    traitementParts.push(`Interventions principales : ${list}.`)
  }
  if (dosagesRecents.length > 0) {
    traitementParts.push(`Dosage récent : ${dosagesRecents[dosagesRecents.length - 1]}.`)
  }
  if (tolerances.length > 0) {
    const lastTol = tolerances[tolerances.length - 1]
    if (lastTol && lastTol.length < 120) {
      traitementParts.push(`Tolérance : ${lastTol}.`)
    }
  }
  const traitement = traitementParts.join(' ').trim()

  // ── Résultats / état actuel (depuis la dernière note / intermédiaire) ──
  const resultatsParts: string[] = []
  if (latestNote?.data?.eva) {
    resultatsParts.push(`EVA actuelle : ${latestNote.data.eva}/10.`)
  } else if (typeof latestBilan?.evn === 'number' && typeof firstBilan?.evn === 'number' && latestBilan.id !== firstBilan.id) {
    resultatsParts.push(`EVN : ${firstBilan.evn}/10 → ${latestBilan.evn}/10.`)
  }
  if (latestNote?.data?.evolution && latestNote.data.evolution.trim()) {
    resultatsParts.push(latestNote.data.evolution.trim())
  }
  const trends = comparedMeasures(bilans, intermediaires)
  if (trends.length > 0) resultatsParts.push(trendsSentence(trends))
  const resultats = resultatsParts.join(' ').trim()

  // ── Évolution narrative pour les courriers de suivi ─────────────────────
  const evolution = resultats
  const etatActuel = resultats

  // ── Constat (pour échec de PEC) ─────────────────────────────────────────
  const constat = (() => {
    if (sortedNotes.length >= 2) {
      const firstEva = parseFloat(sortedNotes[0].data?.eva ?? '')
      const lastEva = parseFloat(latestNote?.data?.eva ?? '')
      if (!isNaN(firstEva) && !isNaN(lastEva)) {
        if (lastEva > firstEva + 0.5) return `Dégradation symptomatique constatée : EVA ${firstEva}/10 → ${lastEva}/10.`
        if (Math.abs(lastEva - firstEva) <= 0.5) return `Absence d'amélioration significative : EVA ${firstEva}/10 → ${lastEva}/10.`
      }
    }
    return ''
  })()

  return {
    titreDestinataire: 'Docteur',
    nomDestinataire: '',
    civilitePatient: sexe === 'feminin' ? 'Mme' : sexe === 'masculin' ? 'M.' : '',
    nomPatient: nom,
    prenomPatient: prenom,
    dateNaissancePatient: dateNaissance,
    indication,
    dateDebutPec: dateDebut,
    dateFinPec: new Date().toLocaleDateString('fr-FR'),
    frequence: '',
    nbSeances: String(nbSeancesTotal),
    resumeBilanInitial,
    traitement,
    resultats,
    recommandations: '',
    suite: '',
    raisonArret: '',
    etatActuel,
    typePro: '',
    resumePec: traitement,
    raisonOrientation: '',
    accordPatient: '',
    nomProRecommande: '',
    typeImagerie: '',
    zoneAnatomique: zone,
    justification: '',
    antecedents: '',
    natureDemande: "Renouvellement d'ordonnance",
    indication1: '',
    indication2: '',
    typeDest: 'médecin',
    dateBilanInterm: latestInterm?.dateBilan ?? '',
    evolution,
    pointsPositifs: '',
    difficultes: '',
    traitementsEssayes: traitement,
    constat,
    scoresFonctionnels: trendsSentence(trends.filter(t => !t.label.startsWith('Douleur'))),
    orientation: '',
    avisPersonnel: '',
  }
}
