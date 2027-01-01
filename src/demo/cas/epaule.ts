import { amp, bleus, exo, gd, ia, jaunes, mob, RIEN_DE_NOUVEAU, rouges, t, type ConstruireCas } from '../kit'

const isometrique = exo({ nom: 'Rotation externe isométrique contre un mur', categorie: 'Renforcement · Coiffe des rotateurs', series: '5', reps: '30 sec', repos: '60 sec', freq: '2x par jour', desc: 'Coude au corps fléchi à 90°, dos de la main contre le mur, pousser à la moitié de la force. Douleur tolérée jusqu’à 3/10.' })
const elastique = exo({ nom: 'Rotation externe avec élastique', categorie: 'Renforcement · Coiffe des rotateurs', series: '3', reps: '12 répétitions', repos: '60 sec', freq: '1 jour sur 2', desc: 'Serviette roulée sous le bras, ouvrir la main vers l’extérieur, revenir en 4 secondes.' })
const mur = exo({ nom: 'Glissement des avant-bras au mur', categorie: 'Renforcement · Dentelé antérieur', series: '3', reps: '10 répétitions', repos: '45 sec', freq: '1x par jour', desc: 'Avant-bras contre le mur, monter en poussant dans le mur, sans hausser les épaules.' })
const scaption = exo({ nom: 'Élévation dans le plan de la scapula', categorie: 'Renforcement · Épaule', series: '3', reps: '10 répétitions', repos: '90 sec', freq: '3x par semaine', desc: 'Haltère en main, pouce vers le haut, monter le bras légèrement en avant du corps jusqu’à l’épaule, descendre en 4 secondes.' })
const developpe = exo({ nom: 'Développé au-dessus de la tête', categorie: 'Renforcement · Épaule', series: '3', reps: '8 répétitions', repos: '2 min', freq: '2x par semaine', desc: 'Debout, pousser l’haltère au-dessus de la tête sans cambrer. Augmenter de 1 kg quand 3 x 10 passent facilement.' })

export const epaule: ConstruireCas = ({ d, ne }) => ({
  nom: 'LEROUX', prenom: 'Pascal', naissance: ne(52, 9, 4), sexe: 'masculin',
  bilanType: 'epaule', zone: 'Épaule Droite', pathologie: 'Tendinopathie de la coiffe des rotateurs droite', finiIlYa: 9,
  jours: { initial: 0, milieu: 42, fin: 91 },
  evn: { pire: ['7', '4', '2'], mieux: ['1', '0', '0'], moy: ['4', '2', '1'] },
  scores: {
    oss: ['26', '35', '44'], constant: ['54', '69', '84'], dash: ['46', '28', '11'], rowe: ['100', '100', '100'],
    had: ['A:6 / D:5', 'A:5 / D:4', 'A:4 / D:2'], dn4: ['1', '1', '0'], sensibilisation: ['24', '21', '16'],
  },
  psfs: [
    ['Poser un luminaire au plafond', ['2', '5', '9'], 'bras au-dessus de la tête plus d’une minute'],
    ['Dormir sur le côté droit', ['2', '6', '9'], 'réveil dès qu’il roule sur l’épaule'],
    ['Servir au tennis', ['1', '3', '7'], 'arrêté depuis trois mois'],
  ],
  objectifs: [
    { titre: 'Dormir sans réveil', cible: '7 nuits de suite', j: 42, statut: 'Atteint', commentaire: 'dort sur le côté droit' },
    { titre: 'Travailler bras en l’air', cible: '20 min sans dépasser 3/10', j: 77, statut: 'Atteint', commentaire: 'a câblé deux plafonds complets' },
    { titre: 'Reprendre le tennis', cible: '1 h avec services', j: 91, statut: 'Partiellement atteint', commentaire: 'échanges d’1 h sans gêne, services limités à 20' },
  ],
  prescriptions: [{ j: -7, nbSeances: 15, prescripteur: 'Dr Fabre, rhumatologue' }],
  dessin: [{ x: 148, y: 218, rx: 34, ry: 34 }, { x: 128, y: 300, rx: 17, ry: 42, angle: 6 }, { x: 905, y: 222, rx: 26, ry: 24 }],
  initial: {
    diagnosticPhysio: 'Douleur d’épaule droite liée à la coiffe des rotateurs, surcharge professionnelle, sans signe clinique de rupture transfixiante ni de raideur capsulaire.',
    notes: 'Artisan seul : ne peut pas s’arrêter. Porte ses outils sur l’épaule droite. Une infiltration sous-acromiale il y a 2 mois, soulagement de trois semaines.',
    hypotheses: [
      { texte: 'Tendinopathie de la coiffe par surcharge', statut: 'retenue', faits: [
        { texte: 'Arc douloureux de 70 à 120°, passif complet', source: 'Mobilité', sens: 'pour' },
        { texte: 'Rotation externe contre résistance douloureuse, 9 kg contre 15', source: 'Force', sens: 'pour' },
        { texte: 'Début après un chantier de faux plafonds', source: 'Anamnèse', sens: 'pour' }] },
      { texte: 'Rupture transfixiante', statut: 'ecartee', faits: [
        { texte: 'Lag signs négatifs', source: 'Tests spécifiques', sens: 'contre' },
        { texte: 'Échographie : tendon épaissi, sans rupture', source: 'Imagerie', sens: 'contre' }] },
      { texte: 'Participation du rachis cervico-thoracique', statut: 'ouverte', faits: [
        { texte: 'Extension thoracique limitée, l’arc douloureux baisse de 2 points une fois corrigée', source: 'Modification des symptômes', sens: 'pour' },
        { texte: 'Retester après mobilisation thoracique', source: 'Examen clinique', sens: 'verifier' }] },
    ],
    conclusion: 'Charge progressive de la coiffe pendant 12 semaines, aménagement des chantiers, douleur tolérée jusqu’à 3/10 si elle revient à son niveau habituel le lendemain.',
    data: {
      infosGenerales: { profession: 'Électricien artisan', sport: 'Tennis une fois par semaine, arrêté', famille: 'Père diabétique de type 2', chirurgie: 'Hernie inguinale droite il y a 10 ans', notes: 'Droitier. Travaille seul, 45 h par semaine.' },
      douleur: { debutSymptomes: `le ${d(-112)}, soit 4 mois`, facteurDeclenchant: 'chantier de faux plafonds pendant deux semaines', mecanismeLesionnel: 'élévations répétées bras au-dessus de la tête, sans traumatisme', localisationInitiale: 'face latérale de l’épaule droite', localisationActuelle: 'face latérale de l’épaule et du bras jusqu’au V deltoïdien', douleurType: 'intermittente', situation: 'stationnaire', douleurNocturne: 'oui', douleurNocturneType: 'mouvement', insomniante: 'oui', derouillageMatinal: 'oui', derouillageTemps: '10 min', derouillageFrequence: 'parfois', mouvementsEmpirent: 'bras au-dessus de la tête, percer au plafond, enfiler une veste', mouvementsSoulagent: 'bras le long du corps, chaleur' },
      redFlags: rouges('epaule', { tttMedical: 'ibuprofène 400 mg à la demande, environ 4 fois par semaine', antecedents: 'aucun à l’épaule', comorbidites: 'hypertension traitée, cholestérol', sommeilQuantite: '6 h', sommeilQualite: 'réveillé deux fois par nuit sur le côté droit', imageries: `échographie du ${d(-20)} : tendinopathie du supra-épineux sans rupture, bursite modérée. Radiographie : pas de calcification` }, { tabagisme: 'oui', cinqD3N: 'aucun signe (vertige, chute, vision double, trouble de parole ou de déglutition, nystagmus, nausée, engourdissement)' }),
      yellowFlags: jaunes({ croyancesOrigine: 'pense que son tendon est « usé »', croyancesTtt: 'attend une nouvelle infiltration, doute des exercices', attentes: 'travailler sans douleur et rejouer au tennis', autoEfficacite: 'moyen', strategieCoping: 'serre les dents au travail, prend un ibuprofène avant les gros chantiers', peurEvitementMouvements: 'lancer, service au tennis', flexibilitePsy: 'moyenne' }, ['peurEvitement']),
      blueBlackFlags: bleus(55, ['travailExigeant', 'travailAggrave', 'manqueControle', 'conditionsSocioEco'], 'aucun', ['sousEstime']),
      scores: { autresScores: 'SPADI 52 %' },
      contratKine: { autoReeducation: 'oui', frequenceDuree: 'exercices quotidiens puis 3 fois par semaine, pendant 13 semaines' },
      examClinique: {
        morphoRachisCervical: 'tête légèrement en avant', morphoRachisThoracique: 'cyphose thoracique augmentée, extension limitée', morphoCeintureScap: 'scapula droite abaissée, décollement du bord médial au retour d’élévation', modificationPosture: 'mieux',
        amyoDeltoide: 'absente', amyoFosseSupraInfra: 'légère dans la fosse infra-épineuse droite', amyoPeriScapulaire: 'absente',
        mobilite: { flexion: amp('175°', '150° douloureux', '180°', '172°'), abduction: amp('175°', '120°, arc douloureux 70-120°', '180°', '170°'), adduction: amp('45°', '40°', '45°', '45°'), extension: amp('55°', '50°', '60°', '58°'), re1: amp('65°', '58°', '70°', '68°'), re2: amp('95°', '85°', '100°', '95°'), ri1: amp('T8', 'L1', 'T7', 'T11'), ri2: amp('65°', '45°', '70°', '55°') },
        mobiliteRachisCervical: 'complète, sans reproduction de la douleur d’épaule', mobiliteRachisThoracique: 'extension limitée de moitié, rotations symétriques', mobiliteAutresZones: 'coude et poignet libres',
        modifSymp: { testAssistanceScap: 'douleur 6 → 4/10 en élévation', stabilisationScapula: 'sans effet', testRetractionScap: 'force de rotation externe un peu augmentée', testTrapezeSup: 'sans effet', serrerPoings: 'douleur 6 → 5/10', ajoutResistance: 'élévation avec élastique en rotation externe : 6 → 3/10', activationCoiffe: 'nette amélioration après 5 isométriques', pasAvantPrealable: 'sans effet', diminutionLevier: 'coude fléchi : 6 → 3/10', modifPositionThoracique: 'extension thoracique : 6 → 4/10', modifPositionCervicale: 'sans effet' },
      },
      forceMusculaire: {
        force: { planScapula90: gd('12 kg', '7 kg, douleur 5/10'), re1Force: gd('15 kg', '9 kg, douleur 4/10'), re2StabEpaule: gd('12 kg', '8 kg'), re2StabCharge: gd('10 rép. à 4 kg', '5 rép. à 4 kg'), re2SansStab: gd('11 kg', '6 kg'), re2SansStabCharge: gd('10 rép. à 3 kg', '4 rép. à 3 kg'), ri2StabEpaule: gd('17 kg', '15 kg'), ri2StabCharge: gd('12 rép. à 6 kg', '10 rép. à 6 kg'), ri2SansStab: gd('16 kg', '13 kg'), ri2SansStabCharge: gd('12 rép. à 5 kg', '9 rép. à 5 kg') },
        autresTestsForce: 'préhension 48 kg à droite, 46 kg à gauche', marqueursAvant: 'abduction active douloureuse à 6/10 à partir de 70°', resultatsMvtRep: 'après 15 rotations externes contre élastique : 4/10, arc réduit à 85-115°', mvtAmelMouvement: 'rotation externe coude au corps', mvtAmelNbRep: '15', mvtAmelContraction: 'isométrique',
      },
      neurologique: { reflexes: 'présents et symétriques', force: '5/5 de C5 à T1, rotation externe limitée par la douleur', sensibilite: 'normale', hoffmanTromner: 'négatif', reversibilite: 'sans objet, pas de déficit', comportement: 'pas de position antalgique', palpationNerfs: 'indolore', nerfSousPression: 'non', nerfMalade: 'non', nerfPrecisions: 'aucune atteinte nerveuse retrouvée', troublesSensitifsNotes: 'aucun trouble', nerfMedian: t('-', 'symétrique'), nerfUlnaire: t('-', 'symétrique'), nerfRadial: t('-', 'symétrique') },
      testsSpecifiques: {
        bearHug: t('-', 'force symétrique'), bellyPress: t('-', 'poignet tenu droit'), externalRotLagSign: t('-', 'position tenue'), internalRotLagSign: t('-', 'position tenue'),
        obrien: t('-', 'gêne identique dans les deux positions'), palpationAC: t('-', 'indolore'), crossArm: t('-', 'tension postérieure'), abdHorizResist: t('-', 'indolore'),
        apprehensionRelocation: t('-', 'pas d’appréhension'), signeSulcus: t('-', 'moins de 1 cm'), jerkTest: t('-', 'pas de ressaut'),
        ckcuest: t('+', '14 touches en 15 s, douleur 3/10'), ulrt: t('+', '9 rotations à droite, 15 à gauche'), uqYbt: t('+', '81 % à droite, 92 % à gauche'), setPset: t('+', '28 s à droite, 62 s à gauche'), smbtSasspt: t('+', '2,1 m à droite, 2,9 m à gauche'),
        autresTestsFonctionnels: 'Hawkins et Jobe douloureux à droite. Porter 5 kg au-dessus de la tête : 3 répétitions.',
      },
      conseils: { conseilsRecos: 'Le tendon est irrité et surchargé, il n’est pas déchiré : il se renforce avec une charge bien dosée. Au travail, utiliser l’escabeau pour garder les mains sous la hauteur des yeux, alterner avec des tâches basses toutes les 20 minutes. Une douleur jusqu’à 3/10 pendant l’exercice est acceptable si elle est revenue à la normale le lendemain. Consulter si le bras ne se lève plus après un choc.' },
    },
  },
  milieu: {
    notes: 'Revu par le rhumatologue la semaine dernière : pas de nouvelle infiltration.',
    data: {
      troncCommun: {
        localisation: 'Réduite', evolutionGlobale: "S'améliore", douleurNocturne: { actuelle: 'non', initiale: 'oui' }, derouillage: { actuel: '0', initial: '10' },
        flags: { ...RIEN_DE_NOUVEAU, catastrophisme: 'En baisse', autoEfficacite: 'Fort', autoEfficaciteInitiale: 'Moyen' },
        suivi: { tolerance: 'Bonne', toleranceDetail: 'une poussée de trois jours après un chantier de plafond non prévu', observance: 'Irrégulièrement', observanceDetail: 'exercices faits 3 à 4 jours par semaine, oubliés les jours de gros chantier', freins: ['Manque de temps'] },
      },
      moduleSpecifique: {
        mobilite: { Flexion: mob('150°', '168°', '+18°', 'gêne en fin de course'), Abduction: mob('120°', '155°', '+35°', 'arc douloureux discret 90-110°'), Adduction: mob('40°', '45°', '+5°', 'aucun'), Extension: mob('50°', '55°', '+5°', 'aucun'), 'RE 1': mob('58°', '65°', '+7°', 'aucun'), 'RE 2': mob('85°', '92°', '+7°', 'aucun'), 'RI 1': mob('L1', 'T11', '2 niveaux', 'tension postérieure'), 'RI 2': mob('45°', '55°', '+10°', 'aucun') },
        re2Stab: '8 kg → 10 kg', ri2Stab: '15 kg → 17 kg', forceMusc: 'Rotation externe 1 : 9 → 12 kg, douleur 2/10. Amyotrophie infra-épineuse stable.',
        modifSymptomes: 'Extension thoracique et assistance scapulaire : plus d’effet, car peu de douleur de départ.', testsSpec: 'Jobe encore sensible à 3/10, Hawkins négatif. CKCUEST 18 touches sans douleur. Rupture et instabilité : toujours négatifs.',
        forceCompareEpaule: { planScapula90: ia('7 kg', '10 kg'), re1: ia('9 kg', '12 kg'), re2StabEpaule: ia('8 kg', '10 kg'), re2StabCharge: ia('5 rép. à 4 kg', '8 rép. à 4 kg'), re2SansStab: ia('6 kg', '9 kg'), re2SansStabCharge: ia('4 rép. à 3 kg', '8 rép. à 3 kg'), ri2StabEpaule: ia('15 kg', '17 kg'), ri2StabCharge: ia('10 rép. à 6 kg', '12 rép. à 6 kg'), ri2SansStab: ia('13 kg', '15 kg'), ri2SansStabCharge: ia('9 rép. à 5 kg', '11 rép. à 5 kg') },
      },
      synthese: {
        bilanEvolution: 'Nuits complètes, travail possible bras levé jusqu’à 10 minutes. La force de rotation externe atteint 80 % du côté gauche.',
        validationObjectifs: 'Partiellement atteints', nouveauxObjectifs: ['Élévation à 6 kg, 3 x 10, sans dépasser 2/10', 'Travailler 20 min bras en l’air', 'Reprendre les échanges au tennis, sans service'],
        ajustementPlan: 'Une séance tous les 8 jours. Charges lourdes et lentes au-dessus de l’épaule.', nouvellesPriorites: 'Force en élévation, endurance bras levé, préparation au tennis.', nouveauxExercices: 'Développé au-dessus de la tête 4 kg, élévation dans le plan de la scapula 3 kg.',
      },
    },
  },
  fin: {
    notes: 'Continue seul à la maison avec deux haltères réglables.',
    data: {
      motif: 'Amélioration suffisante', motifDetails: 'travail sans limite, tennis repris avec services dosés',
      tests: { bearHug: t('-', 'symétrique'), bellyPress: t('-', 'symétrique'), externalRotLagSign: t('-', 'position tenue'), internalRotLagSign: t('-', 'position tenue'), apprehensionRelocation: t('-', 'pas d’appréhension'), signeSulcus: t('-', 'moins de 1 cm'), jerkTest: t('-', 'pas de ressaut') },
      resumePEC: '12 séances en 13 semaines. Isométriques et conseils d’aménagement du travail les deux premières semaines, puis renforcement progressif de la coiffe et des fixateurs de scapula, enfin charges lentes au-dessus de la tête et reprise graduée du tennis.',
      resultatsObtenus: 'Douleur maximale de 7 à 2/10, nuits complètes. Constant de 54 à 84. Abduction active de 120 à 175°, sans arc douloureux. Rotation externe de 9 à 14 kg, contre 15 kg à gauche. Ibuprofène arrêté depuis 7 semaines.',
      facteursLimitants: 'Chantiers bras en l’air difficiles à étaler. Exercices irréguliers les semaines chargées. Services au tennis encore sensibles au-delà de 20.',
      autoExercices: 'Développé 3 x 8 à 8 kg et élévation 3 x 10 à 5 kg deux fois par semaine, rotation externe avec élastique les jours de chantier, pendant 3 mois au moins.',
      precautions: 'Ajouter 10 services par semaine si l’épaule est calme le lendemain. Étaler les chantiers de plafond sur plusieurs jours.',
      suiviUlterieur: true, suiviDetails: 'contrôle à 3 mois au début de la saison de tennis', infoMedecin: 'Évolution favorable sans nouvelle infiltration. Aucun signe clinique de rupture sur les trois bilans.',
    },
  },
  seances: [
    { j: 3, eva: '6', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Les isométriques calment l’épaule pendant une heure. Sceptique mais motivé.', faits: ['Isométriques', 'Éducation thérapeutique', 'Aménagement du travail'], dosage: 'Rotation externe isométrique 5 x 40 s à 50 %', mesures: [['Abduction', '122°'], ['Arc douloureux', '70-120°']], suite: ['Introduire la charge dynamique'], plan: 'Apporter une photo d’un chantier type.', exos: [isometrique] },
    { j: 7, eva: '6', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'A acheté un escabeau plus haut. Moins mal en fin de journée.', faits: ['Renforcement', 'Mobilisation thoracique'], dosage: 'Rotation externe élastique rouge 3 x 12, extension thoracique sur rouleau 3 x 10', mesures: [['Abduction', '128°'], ['Force RE droite', '9 kg']], suite: ['Travail des fixateurs'], plan: 'Élastique rouge à la maison.', exos: [isometrique, elastique] },
    { j: 14, eva: '5', evolution: 'Amélioré', observance: 'Irrégulièrement', tolerance: 'Bien toléré', note: 'Exercices faits quatre jours sur sept. Une seule nuit avec réveil.', faits: ['Renforcement', 'Contrôle scapulaire'], dosage: 'Rotation externe élastique rouge 3 x 15, glissements au mur 3 x 10', mesures: [['Abduction', '135°'], ['Flexion', '158°']], suite: ['Élastique plus fort'], plan: 'Lier les exercices au café du matin.', exos: [elastique, mur] },
    { j: 21, eva: '7', evolution: 'Aggravé', observance: 'Non fait', tolerance: 'Aggravation transitoire', toleranceDetail: 'sensible pendant la séance, 7 → 5/10 après les isométriques', note: 'Dépannage urgent : deux jours de perçage au plafond. Réveillé trois nuits. A repris de l’ibuprofène.', faits: ['Isométriques', 'Éducation thérapeutique'], dosage: 'Rotation externe isométrique 5 x 45 s', mesures: [['Abduction', '120°'], ['Arc douloureux', '75-120°']], suite: ['Reprendre la charge dans 3 jours'], plan: 'Tests de force inchangés, pas de signe de rupture. Diviser la charge par deux pendant trois jours.', exos: [isometrique] },
    { j: 28, eva: '4', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Revenu au niveau d’avant en quatre jours. Comprend mieux le dosage.', faits: ['Renforcement', 'Contrôle scapulaire'], dosage: 'Élévation plan scapula 2 kg 3 x 10, rotation externe élastique vert 3 x 12', mesures: [['Abduction', '145°'], ['Force RE droite', '11 kg']], suite: ['Augmenter l’élévation'], plan: 'Ajouter l’élévation à 2 kg à la maison.', exos: [elastique, mur, scaption] },
    { j: 35, eva: '4', evolution: 'Amélioré', observance: 'Irrégulièrement', tolerance: 'Bien toléré', note: 'Dort toute la nuit, parfois sur le côté droit.', faits: ['Renforcement', 'Travail fonctionnel'], dosage: 'Élévation 3 kg 3 x 10, simulation de vissage bras levé 4 x 1 min', mesures: [['Abduction', '152°'], ['Flexion', '165°'], ['Force RE droite', '12 kg']], suite: ['Bilan intermédiaire'], plan: 'Ibuprofène arrêté depuis une semaine.', exos: [elastique, scaption] },
    { j: 49, eva: '4', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Partiellement toléré', toleranceDetail: 'douleur 4/10 à la dernière série, retour à 1/10 le lendemain', note: 'Courbatures après la première séance de développé, pas de douleur au tendon.', faits: ['Renforcement lourd et lent'], dosage: 'Développé 5 kg 3 x 8, élévation 4 kg 3 x 8', mesures: [['Développé', '5 kg x 8'], ['Force RE droite', '12 kg']], suite: ['Garder la charge une semaine'], plan: 'Rester à 5 kg, repos de 2 minutes.', exos: [developpe, scaption, elastique] },
    { j: 57, eva: '3', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Un plafond de 12 m² câblé en une matinée, 3/10 au maximum.', faits: ['Renforcement lourd et lent', 'Travail fonctionnel'], dosage: 'Développé 6 kg 3 x 8, perçage simulé 3 x 3 min', mesures: [['Développé', '6 kg x 8'], ['Abduction', '165°']], suite: ['Préparer le tennis'], plan: 'Autorisé à échanger 30 min en fond de court.', exos: [developpe, scaption, elastique] },
    { j: 64, eva: '3', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Première demi-heure de tennis : coup droit sans problème, heureux.', faits: ['Renforcement', 'Pliométrie légère'], dosage: 'Lancers de ballon 1 kg au mur 3 x 15, développé 7 kg 3 x 6', mesures: [['Force RE droite', '13 kg'], ['Abduction', '170°']], suite: ['Gestes de service à vide'], plan: '10 services à vide par séance de tennis.', exos: [developpe, scaption, elastique] },
    { j: 71, eva: '3', evolution: 'Stable', observance: 'Irrégulièrement', tolerance: 'Bien toléré', note: 'Semaine de chantier lourde, un seul entraînement à la maison. Pas de poussée.', faits: ['Renforcement lourd et lent', 'Mobilisation thoracique'], dosage: 'Développé 7 kg 3 x 8, élévation 5 kg 3 x 8', mesures: [['Développé', '7 kg x 8']], suite: ['Services à mi-force'], plan: 'Deux séances courtes valent mieux que zéro.', exos: [developpe, scaption] },
    { j: 78, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: '15 services à mi-force, gêne 2/10 disparue le soir.', faits: ['Pliométrie', 'Renforcement'], dosage: 'Lancers au-dessus de la tête 2 kg 3 x 10, développé 8 kg 3 x 6', mesures: [['Force RE droite', '14 kg'], ['Abduction', '175°']], suite: ['Programme autonome'], plan: 'Espacer de dix jours.', exos: [developpe, scaption, elastique] },
    { j: 88, eva: '2', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Une heure de tennis avec 20 services. Sensible au-delà.', faits: ['Renforcement', 'Éducation thérapeutique'], dosage: 'Programme d’entretien complet, 1 passage', mesures: [['Développé', '8 kg x 8'], ['CKCUEST', '23 touches']], suite: ['Bilan de sortie'], plan: 'Remettre la progression des services par écrit.', exos: [developpe, scaption, elastique] },
  ],
})
