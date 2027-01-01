import { exo, type ConstruireCas } from '../kit'

const lever = exo({ nom: 'Lever de chaise', categorie: 'Renforcement · Membres inférieurs', series: '3', reps: '8 répétitions', repos: '60 sec', freq: '1x par jour', desc: 'Chaise contre le mur, se lever en s’aidant le moins possible des mains, se rasseoir lentement.' })
const pointes = exo({ nom: 'Montées sur pointes au plan de travail', categorie: 'Renforcement · Mollets', series: '3', reps: '10 répétitions', repos: '45 sec', freq: '1x par jour', desc: 'Deux mains posées sur le plan de travail de la cuisine, monter puis descendre lentement.' })
const equilibre = exo({ nom: 'Équilibre pieds en ligne', categorie: 'Équilibre · Général', series: '4', reps: '20 sec', repos: '20 sec', freq: '1x par jour', desc: 'Dans l’angle de la cuisine, un pied devant l’autre, une main près du plan de travail.' })
const marche = exo({ nom: 'Marche accompagnée', categorie: 'Endurance · Général', series: '1', reps: '15 min', repos: '-', freq: '1x par jour', desc: 'Avec la canne à droite, sur terrain plat, avec sa fille ou l’auxiliaire de vie.' })
const pas = exo({ nom: 'Pas de côté le long du plan de travail', categorie: 'Équilibre · Hanches', series: '4', reps: '3 m', repos: '30 sec', freq: '1x par jour', desc: 'Regarder devant soi, lever les pieds, deux mains puis une seule.' })

export const geriatrie: ConstruireCas = ({ d, c, ne }) => ({
  nom: 'MASSON', prenom: 'Henriette', naissance: ne(83, 2, 19), sexe: 'feminin',
  bilanType: 'geriatrique', zone: 'Gériatrie', pathologie: 'Chutes à répétition et perte d’autonomie', finiIlYa: 3,
  jours: { initial: 1, milieu: 44, fin: 93 },
  evn: { pire: ['5', '3', '2'], mieux: ['1', '1', '0'], moy: ['3', '2', '1'] },
  scores: {
    tug: ['24', '17', '13'], sppbTotal: ['5', '7', '10'], tinetti: ['17', '21', '25'], cinqLeverTime: ['22', '17', '13'],
    fesI: ['42', '34', '25'], miniGds: ['2', '1', '0'], katzAdl: ['5', '5.5', '6'], lawtonIadl: ['4', '5', '6'], mnaSf: ['9', '11', '12'], fried: ['3', '2', '1'],
  },
  psfs: [
    ['Sortir chercher son pain', ['1', '5', '8'], '200 m, un trottoir à franchir'],
    ['Se relever du sol', ['0', '3', '7'], 'restée 2 h au sol à la dernière chute'],
    ['Prendre sa douche', ['3', '6', '9'], 'auxiliaire de vie présente'],
  ],
  objectifs: [
    { titre: 'Marcher en sécurité', cible: 'TUG sous 14 s avec la canne', j: 91, statut: 'Atteint', commentaire: '13 s, aucune chute depuis 10 semaines' },
    { titre: 'Se relever du sol', cible: 'seule avec une chaise', j: 70, statut: 'Atteint', commentaire: 'réussi trois fois de suite' },
    { titre: 'Aller à la boulangerie', cible: 'seule, trois fois par semaine', j: 91, statut: 'Partiellement atteint', commentaire: 'seule par temps sec, accompagnée sinon' },
  ],
  prescriptions: [{ j: -3, nbSeances: 30, prescripteur: 'Dr Giraud, médecin traitant' }],
  dessin: [],
  initial: {
    diagnosticPhysio: 'Syndrome de chutes chez une patiente fragile : faiblesse des membres inférieurs, trouble de l’équilibre et peur de tomber, avec réduction des sorties.',
    notes: 'Fille très présente le week-end. Téléalarme proposée et acceptée. Courrier à prévoir au médecin : vertiges au lever et tension couchée/debout à contrôler, somnifère pris chaque soir.',
    hypotheses: [
      { texte: 'Faiblesse musculaire et déconditionnement', statut: 'retenue', faits: [
        { texte: 'Cinq levers de chaise en 22 s', source: 'Tests', sens: 'pour' },
        { texte: 'Ne sort presque plus depuis 4 mois', source: 'Anamnèse', sens: 'pour' }] },
      { texte: 'Cause liée à la tension ou aux médicaments', statut: 'ouverte', faits: [
        { texte: 'Tête qui tourne au lever, tension 142/78 couchée et 118/70 debout', source: 'Examen', sens: 'pour' },
        { texte: 'Avis demandé au médecin traitant', source: 'Courrier', sens: 'verifier' }] },
      { texte: 'Peur de tomber qui limite l’activité', statut: 'retenue', faits: [
        { texte: 'FES-I à 42/64', source: 'Scores', sens: 'pour' }] },
    ],
    conclusion: 'Renforcement des jambes, équilibre, apprentissage du relever du sol, aménagement du domicile. Prévenir le médecin pour la tension et le somnifère.',
    data: {
      infosGenerales: { profession: 'Retraitée, ancienne couturière', sport: 'Gymnastique douce au club jusqu’à l’an dernier', famille: 'Mère décédée à 91 ans, ostéoporose', chirurgie: 'Cataracte des deux yeux il y a 5 ans, appendicectomie', notes: 'Veuve depuis 3 ans. Fille à 15 minutes.' },
      contexte: { lieuVie: 'Domicile étages', aidesTech: ['Canne simple'], aidesHum: ['Auxiliaire de vie', 'Famille'], accompagnant: 'sa fille Sylvie', profession: 'retraitée, ancienne couturière' },
      chutes: { passees: 'oui', nombre: '3 en 6 mois', circonstances: `dernière le ${d(-16)} la nuit en allant aux toilettes, une en descendant du trottoir, une sur le tapis du salon`, peurTomber: 'Majeure', consequences: 'hématome de la hanche droite, 2 h au sol, radiographie sans fracture, ne sort plus seule' },
      redFlags: { pertePoids: 'oui', troublesCognitifs: 'non', incontinence: 'oui', hospitalisation: 'non', polymedication: 'oui', syncope: 'non', deshydratation: 'non', troublesVisuels: 'non', troublesAuditifs: 'oui', pertePoids_detail: '3 kg en 6 mois', incontinence_detail: 'urgences la nuit', polymedication_detail: '6 médicaments, dont zopiclone le soir', troublesAuditifs_detail: 'appareillée à droite' },
      douleur: { localisation: 'hanche droite, face latérale', localisationSecondaire: 'genoux', evaMoyenne: '3', evnRepos: '1', evnMvt: '5', derouillageMatinal: 'oui', derouillageTemps: '15', retentissement: 'gêne pour se lever du lit et monter l’escalier' },
      yellowFlags: { isolement: 'oui', moral: 'Variable', fesI: '42', miniGds: '2' },
      examClinique: {
        morfho: ['Hypercyphose dorsale', 'Flexum genoux', 'Antéprojection tête'], postureNotes: 'Regard vers le sol en marchant, appui large, canne tenue trop haut (réglée en séance).',
        mobilite: { epaules: 'limité:élévation à 130° des deux côtés', hanchesGenoux: 'limité:extension de hanche 0°, genoux -5°', chevilles: 'limité:dorsiflexion 5° des deux côtés', rachis: 'limité:extension thoracique très réduite' },
        forceGlobale: 'Faiblesse marquée', trophicite: 'Mollets 29 cm, pas d’œdème, pieds en bon état, hématome de hanche en voie de résorption.',
      },
      tests: { tug: '24', sppbEquilibre: '2', sppbVitesse: '2', sppbLever: '1', tinetti: '17', doubleTache: 'oui', cinqLeverTime: '22', appuiMonopodal: '2', appuiMonopodalPossible: 'oui' },
      scores: { autres: 'préhension 15 kg à droite, vitesse de marche 0,55 m/s, tension 142/78 couchée puis 118/70 debout' },
      contrat: { autoReeducation: 'oui', frequenceDuree: '10 minutes par jour à la maison, avec l’auxiliaire de vie trois fois par semaine, pendant 13 semaines' },
      conseils: { recos: 'Retirer le tapis du salon et installer une veilleuse entre le lit et les toilettes. S’asseoir une minute au bord du lit avant de se lever. Porter des chaussures fermées, même à la maison. Garder la téléalarme sur soi, y compris la nuit. Boire régulièrement et manger des protéines à chaque repas. Appeler le médecin en cas de malaise, de chute avec choc à la tête ou de douleur nouvelle de la hanche.' },
    },
  },
  milieu: {
    notes: 'Médecin contacté : somnifère en cours de diminution, traitement de la tension réduit de moitié.',
    data: {
      evolution: { nouvellesChutes: 'oui', chutesDetail: `une chute sans gravité le ${c(20)} dans la cuisine, relevée avec l’aide de l’auxiliaire de vie`, tolerance: 'Fatigue post-séance', observance: 'Suivie', evnReposAct: '1', evnMvtAct: '3', autonomie: 'Mieux', isolement: 'Amélioré', moral: 'Bon', peurTomber: 'Diminuée', aidesTechEvol: 'Idem', retentissementDouleur: 'ne gêne plus le lever du lit, encore sensible dans l’escalier' },
      tests: { tug: '17', sppbEquilibre: '3', sppbVitesse: '2', sppbLever: '2', sppbTotal: '7', tinetti: '21', cinqLeverTime: '17', forceGlobale: 'Améliorée', mobiliteEvol: 'Améliorée', equilibreObs: 'Pieds en ligne tenus 8 s. Demi-tour en 5 pas au lieu de 8. Encore instable en tournant la tête.' },
      plan: { acquisitions: 'Se lève sans les mains une fois sur deux, sort avec sa fille deux fois par semaine, tapis retirés et veilleuse posée.', freins: 'Peur de sortir seule, fatigue en fin de journée.' },
      comparatif: { evnRepos: 0, evnMvt: 40, tug: 29, sppb: 40, tinetti: 24, cinqLever: 23 },
      troncCommun: { evn: { pireActuel: '3', pireInitial: '5', moyActuel: '1', moyInitial: '1' }, evolutionGlobale: 'Mieux' },
    },
  },
  fin: {
    notes: 'Reprend la gymnastique douce du club la semaine prochaine, accompagnée par une voisine.',
    data: {
      motif: 'Objectifs atteints', motifDetails: 'marche plus sûre, relais par un groupe d’activité physique adaptée', tests: {},
      resumePEC: '15 séances en 13 semaines, dont 5 à domicile. Renforcement des jambes, équilibre statique puis dynamique, marche avec obstacles et double tâche, apprentissage du relever du sol, sortie jusqu’à la boulangerie.',
      resultatsObtenus: 'TUG de 24 à 13 s. SPPB de 5 à 10/12. Tinetti de 17 à 25/28. Cinq levers de chaise de 22 à 13 s. FES-I de 42 à 25/64. Aucune chute depuis 10 semaines. Se relève du sol seule avec une chaise.',
      facteursLimitants: 'Appréhension par temps de pluie. Arthrose des genoux. Équilibre encore fragile en double tâche.',
      autoExercices: 'Lever de chaise 3 x 10, montées sur pointes 3 x 12, pieds en ligne 4 x 30 s chaque jour. Marche de 20 minutes. Groupe d’activité physique une fois par semaine.',
      precautions: 'Garder la canne dehors. Se lever en deux temps. Téléalarme portée en permanence. Ne pas remettre de tapis.',
      suiviUlterieur: true, suiviDetails: 'visite de contrôle à 3 mois avec TUG et SPPB', infoMedecin: 'Plus de baisse de tension au lever depuis l’adaptation du traitement (136/76 couchée, 130/74 debout). Poids stable. Somnifère arrêté.',
    },
  },
  seances: [
    { j: 4, eva: '5', evolution: 'Stable', observance: 'Irrégulièrement', tolerance: 'Partiellement toléré', toleranceDetail: 'essoufflée après 10 minutes, pauses assises toutes les deux séries', note: 'Séance à domicile. N’ose pas traverser le salon sans se tenir aux meubles.', faits: ['Renforcement', 'Aménagement du domicile', 'Éducation thérapeutique'], dosage: 'Lever de chaise avec les mains 2 x 6, tapis retiré, veilleuse installée', mesures: [['TUG', '24 s'], ['Tension debout', '118/70']], suite: ['Lever sans les mains'], plan: 'Courrier envoyé au médecin pour la tension et le somnifère.', exos: [lever, pointes] },
    { j: 8, eva: '5', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Sa fille fait les exercices avec elle le soir.', faits: ['Renforcement', 'Équilibre'], dosage: 'Lever de chaise 3 x 6, montées sur pointes 3 x 8, pieds joints 4 x 20 s', mesures: [['Lever de chaise 30 s', '6'], ['Appui unipodal', '2 s']], suite: ['Pieds en semi-tandem'], plan: 'Toujours une chaise derrière elle.', exos: [lever, pointes] },
    { j: 15, eva: '4', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Tête qui tourne moins souvent le matin.', faits: ['Équilibre', 'Rééducation de la marche'], dosage: 'Semi-tandem 4 x 20 s, marche canne 6 x 15 m, demi-tours', mesures: [['TUG', '22 s'], ['Tinetti', '18/28']], suite: ['Passage d’obstacles'], plan: 'Traitement de la tension réduit par le médecin.', exos: [lever, pointes, equilibre] },
    { j: 22, eva: '5', evolution: 'Aggravé', observance: 'Irrégulièrement', tolerance: 'Partiellement toléré', toleranceDetail: 'séance raccourcie à 20 minutes, appréhension', note: `Chute le ${c(20)} en se retournant dans la cuisine, pas de blessure. « Je ne veux plus bouger. »`, faits: ['Éducation thérapeutique', 'Travail fonctionnel'], dosage: 'Demi-tours décomposés 10 répétitions, passage de la chaise au genou 4 répétitions', mesures: [['TUG', '23 s'], ['Hanche', 'mobile, pas de douleur nouvelle']], suite: ['Relever du sol'], plan: 'Fille et médecin prévenus. Revenir dans la semaine.', exos: [lever, equilibre] },
    { j: 25, eva: '4', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Rassurée d’avoir appris à se mettre à genoux sans tomber.', faits: ['Travail fonctionnel', 'Renforcement'], dosage: 'Chaise-genoux-sol avec aide 3 passages, lever de chaise 3 x 8', mesures: [['Relever du sol', 'avec aide d’une personne']], suite: ['Réduire l’aide'], plan: 'Répéter à chaque séance.', exos: [lever, pointes, equilibre] },
    { j: 30, eva: '4', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Est sortie dans la rue avec sa fille, 15 minutes.', faits: ['Équilibre', 'Rééducation de la marche'], dosage: 'Pas de côté 4 x 5 m, obstacles de 5 cm 4 passages', mesures: [['TUG', '20 s'], ['Vitesse de marche', '0,65 m/s']], suite: ['Obstacles plus hauts'], plan: 'Une sortie de plus par semaine.', exos: [lever, equilibre, pas, marche] },
    { j: 37, eva: '3', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Moral meilleur, a invité une amie à goûter.', faits: ['Renforcement', 'Équilibre'], dosage: 'Lever de chaise sans les mains 3 x 6, montée de marche 10 cm 3 x 8', mesures: [['Lever de chaise 30 s', '8'], ['Appui unipodal', '4 s']], suite: ['Bilan intermédiaire'], plan: 'Somnifère diminué de moitié par le médecin.', exos: [lever, pointes, equilibre, marche] },
    { j: 51, eva: '3', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Descend l’escalier sans attendre l’auxiliaire.', faits: ['Renforcement', 'Escalier'], dosage: 'Escalier 3 x 8 marches avec rampe, lever de chaise 3 x 8 avec 1 kg', mesures: [['TUG', '16 s'], ['Tinetti', '22/28']], suite: ['Double tâche'], plan: 'Rampe toujours tenue.', exos: [lever, pointes, pas, marche] },
    { j: 57, eva: '3', evolution: 'Stable', observance: 'Irrégulièrement', tolerance: 'Bien toléré', note: 'Rhume cette semaine, peu d’exercices. Pas de fièvre.', faits: ['Équilibre', 'Rééducation de la marche'], dosage: 'Marche en comptant à rebours 6 x 10 m, tandem 4 x 15 s', mesures: [['TUG', '16 s'], ['TUG en double tâche', '21 s']], suite: ['Marche en extérieur'], plan: 'Reprendre doucement les exercices.', exos: [lever, equilibre, marche] },
    { j: 64, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Se relève du sol seule avec la chaise, très fière.', faits: ['Travail fonctionnel', 'Renforcement'], dosage: 'Relever du sol 3 passages, montée de marche 15 cm 3 x 8', mesures: [['Relever du sol', 'seule avec une chaise'], ['Lever de chaise 30 s', '10']], suite: ['Trottoirs'], plan: 'Sortie en rue à la prochaine séance.', exos: [lever, pointes, equilibre, marche] },
    { j: 71, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Aller-retour à la boulangerie avec nous. « Je n’y étais pas allée depuis l’hiver. »', faits: ['Marche en extérieur', 'Travail fonctionnel'], dosage: '2 x 200 m, 4 trottoirs, arrêt et demi-tour', mesures: [['Vitesse de marche', '0,8 m/s'], ['TUG', '15 s']], suite: ['Y aller avec l’auxiliaire'], plan: 'Trajet à refaire deux fois cette semaine.', exos: [lever, equilibre, pas, marche] },
    { j: 78, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Boulangerie seule hier, par temps sec.', faits: ['Équilibre', 'Double tâche'], dosage: 'Tandem marché 4 x 5 m, porter un verre d’eau 6 x 10 m', mesures: [['TUG', '14 s'], ['TUG en double tâche', '17 s']], suite: ['Espacer les séances'], plan: 'Contacter le club de gymnastique douce.', exos: [lever, equilibre, pas, marche] },
    { j: 81, eva: '2', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'N’est pas sortie mercredi à cause de la pluie.', faits: ['Renforcement', 'Éducation thérapeutique'], dosage: 'Lever de chaise avec 2 kg 3 x 8, montées sur pointes une main 3 x 12', mesures: [['Lever de chaise 30 s', '11'], ['Appui unipodal', '8 s']], suite: ['Semelles adaptées à la pluie'], plan: 'Chaussures à semelle antidérapante conseillées.', exos: [lever, pointes, equilibre, marche] },
    { j: 86, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Inscrite au club, première séance dans deux semaines.', faits: ['Équilibre', 'Renforcement'], dosage: 'Parcours 6 obstacles 5 passages, escalier 3 x 12 marches', mesures: [['TUG', '13 s'], ['Tinetti', '25/28']], suite: ['Dernière séance'], plan: 'Vérifier l’autonomie sur le programme.', exos: [lever, pointes, equilibre, marche] },
    { j: 91, eva: '2', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Fait tout son programme sans regarder la fiche.', faits: ['Renforcement', 'Éducation thérapeutique'], dosage: 'Programme à domicile complet, 1 passage', mesures: [['Lever de chaise 30 s', '12'], ['Vitesse de marche', '0,9 m/s']], suite: ['Bilan de sortie'], plan: 'Fiche en gros caractères remise, copie à sa fille.', exos: [lever, pointes, equilibre, marche] },
  ],
})
