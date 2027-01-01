import { amp, bleus, exo, gd, ia, jaunes, mob, RIEN_DE_NOUVEAU, rouges, type ConstruireCas } from '../kit'

const pompage = exo({ nom: 'Mobilisation active de la cheville', categorie: 'Mobilité · Cheville droite', series: '3', reps: '20 répétitions', repos: '-', freq: '4x par jour', desc: 'Jambe surélevée, tirer puis pousser le pied, sans aller vers l’intérieur.' })
const genouMur = exo({ nom: 'Genou au mur', categorie: 'Mobilité · Cheville droite', series: '3', reps: '12 répétitions', repos: '30 sec', freq: '2x par jour', desc: 'Pied à plat, avancer le genou vers le mur sans décoller le talon.' })
const eversion = exo({ nom: 'Éversion avec élastique', categorie: 'Renforcement · Fibulaires', series: '3', reps: '15 répétitions', repos: '45 sec', freq: '1x par jour', desc: 'Talon au sol, pousser l’avant-pied vers l’extérieur, revenir en 3 secondes.' })
const equilibre = exo({ nom: 'Équilibre sur la jambe droite', categorie: 'Proprioception · Cheville', series: '5', reps: '40 sec', repos: '20 sec', freq: '1x par jour', desc: 'Pieds nus, puis yeux fermés, puis sur un coussin.' })
const pointe = exo({ nom: 'Montées sur pointe unipodales', categorie: 'Renforcement · Triceps sural', series: '3', reps: '12 répétitions', repos: '60 sec', freq: '1 jour sur 2', desc: 'Main au mur, monter haut, descendre en 3 secondes.' })
const saut = exo({ nom: 'Sauts latéraux et réceptions', categorie: 'Pliométrie · Cheville', series: '4', reps: '8 répétitions', repos: '90 sec', freq: '3x par semaine', desc: 'Sauter d’un pied sur l’autre par-dessus une ligne, réception stable 2 secondes.' })

export const cheville: ConstruireCas = ({ d, c, ne }) => ({
  nom: 'BENSALEM', prenom: 'Inès', naissance: ne(21, 5, 14), sexe: 'feminin',
  bilanType: 'cheville', zone: 'Cheville Droite', pathologie: 'Entorse latérale de cheville droite, grade II', finiIlYa: 1,
  jours: { initial: 3, milieu: 24, fin: 65 },
  evn: { pire: ['7', '3', '1'], mieux: ['2', '0', '0'], moy: ['4', '1', '0'] },
  scores: { faam: ['45', '76', '95'], cait: ['11', '18', '26'] },
  psfs: [
    ['Marcher 30 minutes', ['3', '9', '10'], 'boite au bout de 5 minutes'],
    ['Descendre les escaliers', ['3', '8', '10'], 'se tient à la rampe'],
    ['Sauter et se réceptionner au basket', ['0', '3', '9'], 'poste d’ailière'],
  ],
  objectifs: [
    { titre: 'Marcher sans boiter', cible: '30 min', j: 17, statut: 'Atteint', commentaire: 'acquis au 12e jour' },
    { titre: 'Retrouver la dorsiflexion', cible: '11 cm au test genou au mur', j: 42, statut: 'Atteint', commentaire: '11,5 cm contre 12 cm à gauche' },
    { titre: 'Reprendre le basket', cible: 'entraînement complet avec contact', j: 63, statut: 'Atteint', commentaire: 'deux entraînements complets, premier match prévu' },
  ],
  prescriptions: [{ j: 0, nbSeances: 12, prescripteur: 'Dr Colin, service des urgences' }],
  dessin: [{ x: 212, y: 965, rx: 15, ry: 20 }, { x: 203, y: 1010, rx: 15, ry: 16, couleur: '#f59e0b' }],
  initial: {
    diagnosticPhysio: 'Entorse latérale de la cheville droite de grade II, au 5e jour, atteinte du ligament talo-fibulaire antérieur, sur terrain d’instabilité chronique.',
    notes: 'Troisième entorse de la même cheville, jamais rééduquée jusqu’au bout. Étudiante en soins infirmiers, stage debout dans 3 semaines.',
    hypotheses: [
      { texte: 'Entorse du faisceau talo-fibulaire antérieur', statut: 'retenue', faits: [
        { texte: 'Tiroir antérieur positif, douleur élective en avant de la malléole', source: 'Tests spécifiques', sens: 'pour' }] },
      { texte: 'Fracture', statut: 'ecartee', faits: [
        { texte: 'Radiographie normale, critères d’Ottawa négatifs à ce jour', source: 'Imagerie', sens: 'contre' }] },
      { texte: 'Instabilité chronique de cheville', statut: 'retenue', faits: [
        { texte: 'Deux entorses précédentes, CAIT 11/30', source: 'Antécédents et scores', sens: 'pour' }] },
      { texte: 'Atteinte de la syndesmose', statut: 'ecartee', faits: [
        { texte: 'Squeeze et Kleiger négatifs', source: 'Tests spécifiques', sens: 'contre' }] },
    ],
    conclusion: 'Mobiliser et charger tôt avec une chevillère, retrouver la dorsiflexion, puis proprioception et sauts. Reprise du basket sur critères et non sur délai.',
    data: {
      infosGenerales: { profession: 'Étudiante en soins infirmiers', sport: 'Basket en club, 3 entraînements par semaine et un match', famille: 'Aucun antécédent notable', chirurgie: 'Aucune', notes: 'Pied d’appel : gauche. Chaussures de basket montantes.' },
      douleur: { debutSymptomes: `le ${d(-2)}`, facteurDeclenchant: 'réception sur le pied d’une adversaire', mecanismeLesionnel: 'inversion et flexion plantaire, craquement, gonflement immédiat', localisationInitiale: 'devant et sous la malléole latérale droite', localisationActuelle: 'bord antérieur de la malléole latérale et dos du pied', douleurType: 'intermittente', situation: 'ameliore', douleurNocturne: 'oui', douleurNocturneType: 'mouvement', insomniante: 'non', derouillageMatinal: 'oui', derouillageTemps: '15 min', derouillageFrequence: 'toujours', mouvementsEmpirent: 'appui, descente d’escalier, pied vers l’intérieur', mouvementsSoulagent: 'jambe surélevée, glace, chevillère' },
      redFlags: rouges('bas', { tttMedical: 'paracétamol 1 g au besoin', antecedents: 'deux entorses de la cheville droite', comorbidites: 'aucune', sommeilQuantite: '8 h', sommeilQualite: 'réveil quand le pied accroche le drap', imageries: `radiographie du ${d(-2)} : pas de fracture` }, { troublesMarche: 'oui', troublesMarche_detail: 'boiterie, une canne anglaise dehors' }),
      yellowFlags: jaunes({ croyancesOrigine: 'pense avoir « les chevilles fragiles »', croyancesTtt: 'croit qu’il faut attendre que ça dégonfle', attentes: 'rejouer avant la fin de saison sans se retordre la cheville', autoEfficacite: 'moyen', strategieCoping: 'repos et réseaux sociaux, a repris trop tôt les fois précédentes', peurEvitementMouvements: 'réception de saut', flexibilitePsy: 'moyenne' }, ['peurEvitement']),
      blueBlackFlags: bleus(40, ['travailExigeant']),
      ottawa: { malleoleMediale: 'non', malleoleLaterale: 'non', cinquiemeMetatarsien: 'non', naviculaire: 'non', appuiUnipodal: 'non' },
      antecedentsEntorse: { precedentes: 'oui', precedentesMemeCheville: 'oui', precedentesCombien: '2', precedentesType: 'latérales, il y a 1 an et 3 ans', autreCheville: 'non', autreChevilleCombien: '0', autreChevilleType: 'aucune' },
      examClinique: {
        morpho: { rachis: 'équilibré', mi: 'arrière-pied droit en léger varus', corrigeable: 'oui' },
        observation: { boiterie: 'oui', amyotrophie: 'oui', amyotrophieLoc: 'mollet droit, 35 cm contre 36 cm', autre: 'ecchymose du bord latéral du pied, œdème en avant de la malléole' },
        oedeme: { technique8Gauche: '49,5 cm', technique8Droite: '52 cm', malleo5cmGauche: '22 cm', malleo5cmDroite: '23 cm', malleoGauche: '24,5 cm', malleoDroite: '26,5 cm' },
        fonctionnel: { accroupissement: 'Partiellement', accroupissementSympt: 'talon qui décolle, douleur antérieure 4/10', course: 'Impossible', courseSympt: 'douleur à l’appui', sautsBi: 'Impossible', sautsBiSympt: 'appréhension et douleur', sautsUni: 'Impossible', sautsUniSympt: 'appréhension et douleur', autres: 'montée sur pointe bipodale possible, unipodale impossible' },
        wblt: { gauchePiedPlat: '12 cm', gaucheHalluxReleve: '11 cm', droitePiedPlat: '4 cm', droiteHalluxReleve: '3,5 cm' },
        mobiliteCheville: { flexion: amp('15°', '5°', '20°', '8°'), extension: amp('50°', '30°', '55°', '38°'), varus: amp('20°', '8°, douleur', '25°', '12°'), valgus: amp('10°', '8°', '12°', '10°'), inversion: amp('35°', '12°, douleur 6/10', '40°', '18°'), eversion: amp('20°', '12°', '22°', '16°') },
      },
      testsSpecifiques: {
        altd: 'positif', altdRemarques: 'glissement augmenté, arrêt mou', raltd: 'positif', raltdRemarques: 'laxité accrue par rapport à la gauche', talarTiltVarus: 'positif', talarTiltVarusRemarques: 'douleur, bâillement modéré avec arrêt', talarTiltValgus: 'negatif', talarTiltValgusRemarques: 'ligament deltoïde indolore',
        kleiger: 'negatif', kleigerRemarques: 'pas de douleur de la syndesmose', fibularTranslation: 'negatif', fibularTranslationRemarques: 'indolore', tiroirTalienTransversal: 'negatif', tiroirTalienTransversalRemarques: 'symétrique', squeeze: 'negatif', squeezeRemarques: 'indolore', grinding: 'negatif', grindingRemarques: 'pas de crépitement', impaction: 'negatif', impactionRemarques: 'indolore',
        longFlechisseurHallux: 'negatif', longFlechisseurHalluxRemarques: 'indolore', molloy: 'negatif', molloyRemarques: 'pas de conflit antérieur', varusFd: 'negatif', varusFdRemarques: 'ligament calcanéo-fibulaire : douleur faible, pas de bâillement', valgusFd: 'negatif', valgusFdRemarques: 'stable', cisaillementFd: 'negatif', cisaillementFdRemarques: 'stable', neutralHeel: 'negatif', neutralHeelRemarques: 'spring ligament indolore', adductionSupination: 'negatif', adductionSupinationRemarques: 'médio-pied indolore', abductionPronation: 'negatif', abductionPronationRemarques: 'médio-pied indolore', autres: 'palpation : douleur nette du talo-fibulaire antérieur, faible du calcanéo-fibulaire',
      },
      forceMusculaire: {
        force: { ilioPsoas: gd('5/5', '5/5'), quadriceps: gd('5/5', '5/5'), ischios: gd('5/5', '5/5'), abducteurs: gd('5/5', '4/5'), adducteurs: gd('5/5', '5/5'), rotateursExt: gd('5/5', '4+/5'), rotateursInt: gd('5/5', '5/5'), tricepsSural: gd('25 montées', '0 montée unipodale'), tibialAnt: gd('5/5', '4+/5'), tibialPost: gd('5/5', '4/5'), longFibulaire: gd('5/5', '3+/5, douleur'), courtFibulaire: gd('5/5', '3+/5, douleur') },
        abdo: { transverse: 'gainage ventral 60 s', droitsAbdomen: '5/5', obliques: '5/5' }, autresForce: 'intrinsèques du pied : raccourcissement du pied tenu 4 s à droite',
      },
      equilibre: { footLiftGauche: '3 erreurs en 30 s', footLiftDroite: 'non réalisable', bessGauche: '4 erreurs', bessDroite: 'non réalisable', yBalanceGauche: '96 %', yBalanceDroite: 'non réalisable' },
      mvtRepMarqueurs: 'genou au mur à 4 cm, douleur 4/10', mvtRepResultats: 'après 3 x 10 mobilisations avec mouvement : 5,5 cm, 2/10', autresTests: 'pouls pédieux présents, sensibilité du dos du pied normale',
      scores: { autres: 'FAAM sport : 12 %' },
      contrat: { autoReeducation: 'oui', frequenceDuree: '2 fois 10 minutes par jour, puis 3 entraînements par semaine, pendant 9 semaines' },
      conseils: { recos: 'Marcher tôt avec la chevillère aide le ligament à guérir. Surélever le pied et mettre de la glace 15 minutes trois fois par jour pendant une semaine. Abandonner la canne dès que le pas est régulier. Porter la chevillère au basket pendant un an. Consulter si l’appui redevient impossible ou si le mollet gonfle.' },
    },
  },
  milieu: {
    notes: 'Stage hospitalier commencé cette semaine, avec la chevillère.',
    data: {
      troncCommun: {
        localisation: 'Réduite', evolutionGlobale: "S'améliore", douleurNocturne: { actuelle: 'non', initiale: 'oui' }, derouillage: { actuel: '0', initial: '15' },
        flags: { ...RIEN_DE_NOUVEAU, catastrophisme: 'Stable', autoEfficacite: 'Fort', autoEfficaciteInitiale: 'Moyen' },
        suivi: { tolerance: 'Bonne', toleranceDetail: 'petit gonflement le soir après les premières journées de stage', observance: 'Fait régulièrement', observanceDetail: 'fait l’équilibre en se brossant les dents', freins: ['Manque de temps'] },
      },
      moduleSpecifique: {
        mobilite: { Flexion: mob('5°', '12°', '+7°', 'aucun'), Extension: mob('30°', '45°', '+15°', 'aucun'), Varus: mob('8°', '16°', '+8°', 'gêne en fin de course'), Valgus: mob('8°', '10°', '+2°', 'aucun'), Inversion: mob('12°', '28°', '+16°', 'gêne en fin de course'), Éversion: mob('12°', '18°', '+6°', 'aucun') },
        oedeme: '50 cm (initial : 52 cm, gauche : 49,5 cm)', wbLunge: '4 cm → 9 cm (gauche : 12 cm)', yBalanceAct: '86 %', yBalanceInit: 'non réalisable', fonctionnel: 'Partiellement',
        forceMusc: 'Fibulaires 4/5, indolores. 12 montées unipodales.', modifSymptomes: 'Mobilisation avec mouvement : gain immédiat d’1,5 cm au genou au mur.', testsSpec: 'Tiroir antérieur encore un peu augmenté, indolore. Talar tilt indolore. Syndesmose toujours négative.',
        forceCompareMI: { ilioPsoas: ia('5/5', '5/5'), quadriceps: ia('5/5', '5/5'), ischios: ia('5/5', '5/5'), abducteurs: ia('4/5', '4+/5'), adducteurs: ia('5/5', '5/5'), rotateursExt: ia('4+/5', '5/5'), rotateursInt: ia('5/5', '5/5'), tricepsSural: ia('0 montée', '12 montées'), tibialAnt: ia('4+/5', '5/5'), tibialPost: ia('4/5', '4+/5'), longFibulaire: ia('3+/5', '4/5'), courtFibulaire: ia('3+/5', '4/5') },
      },
      synthese: {
        bilanEvolution: 'Marche normale, court 10 minutes en ligne droite. L’équilibre et la dorsiflexion restent en retard.',
        validationObjectifs: 'Partiellement atteints', nouveauxObjectifs: ['Y-Balance droit à 94 %', '20 montées unipodales', 'Réception unipodale stable 8 fois sur 10'],
        ajustementPlan: 'Une séance par semaine, en salle de sport si possible.', nouvellesPriorites: 'Dorsiflexion, équilibre dynamique, sauts et changements de direction.', nouveauxExercices: 'Montées unipodales, sauts latéraux bas, équilibre yeux fermés.',
      },
    },
  },
  fin: {
    notes: 'Reprend la compétition samedi, chevillère et échauffement de prévention adoptés.',
    data: {
      motif: 'Objectifs atteints', motifDetails: 'critères de reprise du basket remplis',
      tests: { altd: 'negatif', raltd: 'negatif', talarTiltVarus: 'negatif', talarTiltValgus: 'negatif', kleiger: 'negatif', squeeze: 'negatif', fibularTranslation: 'negatif' },
      resumePEC: '10 séances en 9 semaines. Mobilisation et mise en charge précoces avec chevillère, récupération de la dorsiflexion, renforcement des fibulaires et du mollet, proprioception, puis sauts et changements de direction spécifiques au basket.',
      resultatsObtenus: 'FAAM de 45 à 95 %, CAIT de 11 à 26/30. Genou au mur de 4 à 11,5 cm, contre 12 cm à gauche. Y-Balance 95 % contre 96 %. 23 montées unipodales contre 25. Deux entraînements complets sans gonflement.',
      facteursLimitants: 'Deux entorses anciennes, risque de récidive à surveiller. Horaires de stage irréguliers.',
      autoExercices: 'Équilibre sur coussin 5 x 40 s, sauts latéraux 4 x 8 et montées unipodales 3 x 15, trois fois par semaine pendant toute la saison.',
      precautions: 'Chevillère à chaque entraînement et match pendant un an. Échauffement de prévention de 10 minutes avant de jouer.',
      suiviUlterieur: false, suiviDetails: 'reprendre contact en cas de nouvelle entorse ou de sensation de dérobement', infoMedecin: 'Cheville stable cliniquement, reprise du basket possible selon les critères mesurés.',
    },
  },
  seances: [
    { j: 7, eva: '5', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Marche dans l’appartement sans canne.', faits: ['Mobilisation', 'Drainage', 'Rééducation de la marche'], dosage: 'Mobilisations talo-crurales grade II-III 4 x 1 min, marche 6 x 20 m', mesures: [['Périmètre en 8', '51,5 cm'], ['Knee-to-wall', '5 cm']], suite: ['Appui unipodal'], plan: 'Canne abandonnée dehors dans deux jours.', exos: [pompage, genouMur] },
    { j: 10, eva: '4', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Plus de canne. Descend l’escalier en posant les deux pieds.', faits: ['Mobilisation', 'Proprioception', 'Renforcement'], dosage: 'Appui unipodal 5 x 20 s, éversion élastique jaune 3 x 15', mesures: [['Périmètre en 8', '51 cm'], ['Knee-to-wall', '6,5 cm']], suite: ['Montées sur pointe'], plan: 'Équilibre pieds nus à la maison.', exos: [pompage, genouMur, eversion, equilibre] },
    { j: 15, eva: '3', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Marche 30 minutes sans boiter.', faits: ['Mobilisation avec mouvement', 'Renforcement', 'Proprioception'], dosage: 'Mobilisation avec ceinture 3 x 10, montées bipodales 3 x 20', mesures: [['Knee-to-wall', '7,5 cm'], ['Heel raise', '5 unipodales']], suite: ['Course en ligne droite'], plan: 'Vélo autorisé.', exos: [genouMur, eversion, equilibre, pointe] },
    { j: 21, eva: '3', evolution: 'Stable', observance: 'Irrégulièrement', tolerance: 'Bien toléré', note: 'Première journée de stage : pied gonflé le soir, dégonflé au réveil.', faits: ['Proprioception', 'Course sur tapis', 'Éducation thérapeutique'], dosage: 'Tapis 5 x 2 min à 8 km/h, planche instable 5 x 30 s', mesures: [['Knee-to-wall', '8,5 cm'], ['Y-Balance', '84 %']], suite: ['Bilan intermédiaire'], plan: 'Bas de contention pendant les gardes si besoin.', exos: [genouMur, equilibre, pointe] },
    { j: 31, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Court 20 minutes à plat. Impatiente de retoucher un ballon.', faits: ['Renforcement', 'Pliométrie', 'Proprioception'], dosage: 'Sauts bipodaux 4 x 8, montées unipodales 3 x 12', mesures: [['Heel raise', '15 unipodales'], ['Knee-to-wall', '9,5 cm']], suite: ['Sauts unipodaux'], plan: 'Tirs au panier sans saut autorisés.', exos: [genouMur, equilibre, pointe, saut] },
    { j: 38, eva: '4', evolution: 'Aggravé', observance: 'Fait régulièrement', tolerance: 'Aggravation transitoire', toleranceDetail: 'sensible aux sauts latéraux, remplacés par du vélo', note: `A joué un match de 20 minutes entre amies le ${c(36)}. Cheville gonflée, pas de nouvelle torsion.`, faits: ['Adaptation de charge', 'Mobilisation', 'Éducation thérapeutique'], dosage: 'Vélo 20 min, équilibre yeux fermés 5 x 30 s', mesures: [['Périmètre en 8', '50,5 cm'], ['Tiroir antérieur', 'inchangé']], suite: ['Reprendre les sauts sous 4 jours'], plan: 'Afficher les critères de reprise et les cocher ensemble.', exos: [genouMur, equilibre, pointe] },
    { j: 43, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Tout est rentré dans l’ordre en trois jours.', faits: ['Pliométrie', 'Renforcement'], dosage: 'Sauts unipodaux avant 4 x 6, sauts latéraux 4 x 8, éversion élastique bleu 3 x 12', mesures: [['Knee-to-wall', '10,5 cm'], ['Y-Balance', '90 %'], ['Heel raise', '18 unipodales']], suite: ['Changements de direction'], plan: 'Entraînement sans opposition la semaine prochaine.', exos: [equilibre, pointe, saut] },
    { j: 50, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Un entraînement sans contact avec la chevillère, cheville calme.', faits: ['Travail fonctionnel', 'Pliométrie'], dosage: 'Parcours en zigzag 8 x 20 m, réceptions de rebond 4 x 6', mesures: [['Y-Balance', '93 %'], ['Réception unipodale', '8 stables sur 10']], suite: ['Travail avec ballon et opposition'], plan: 'Deux entraînements sans contact cette semaine.', exos: [equilibre, pointe, saut] },
    { j: 57, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'N’y pense plus en sautant.', faits: ['Travail fonctionnel', 'Pliométrie'], dosage: 'Duels dosés 6 x 1 min, sauts unipodaux latéraux 4 x 8', mesures: [['Heel raise', '22 unipodales'], ['Hop test', '93 % du côté gauche']], suite: ['Entraînement complet'], plan: 'Entraînement complet autorisé mardi et jeudi.', exos: [equilibre, pointe, saut] },
    { j: 63, eva: '1', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Deux entraînements complets, aucun gonflement.', faits: ['Travail fonctionnel', 'Éducation thérapeutique'], dosage: 'Échauffement de prévention 10 min, parcours complet 4 passages', mesures: [['Knee-to-wall', '11,5 cm'], ['Y-Balance', '95 %'], ['Hop test', '96 % du côté gauche']], suite: ['Bilan de sortie'], plan: 'Fiche d’échauffement remise.', exos: [equilibre, pointe, saut] },
  ],
})
