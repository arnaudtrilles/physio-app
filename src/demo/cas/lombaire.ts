import { bleus, exo, jaunes, mob, perte, RIEN_DE_NOUVEAU, rouges, t, type ConstruireCas } from '../kit'

const extension = exo({ nom: 'Extension lombaire couchée (press-up)', categorie: 'Mobilité · Lombaire', series: '1', reps: '10 répétitions', repos: '-', freq: 'toutes les 3 h', desc: 'À plat ventre, pousser sur les mains en laissant le bassin au sol. Continuer tant que la douleur remonte vers le dos, arrêter si elle redescend dans le mollet.' })
const marche = exo({ nom: 'Marche fractionnée', categorie: 'Endurance · Général', series: '4', reps: '10 min', repos: '-', freq: '1x par jour', desc: 'Terrain plat, allure confortable. Allonger de 5 min par semaine si la jambe reste calme.' })
const nerf = exo({ nom: 'Glissement du nerf sciatique assis', categorie: 'Mobilité neurale · Membre inférieur gauche', series: '2', reps: '10 répétitions', repos: '30 sec', freq: '2x par jour', desc: 'Assis, tendre le genou en relevant la tête, puis plier le genou en baissant la tête. Mouvement souple, sans étirement tenu.' })
const pont = exo({ nom: 'Pont fessier', categorie: 'Renforcement · Fessiers', series: '3', reps: '12 répétitions', repos: '45 sec', freq: '1x par jour', desc: 'Sur le dos, pieds à plat, décoller le bassin jusqu’à l’alignement épaules-genoux, tenir 3 secondes.' })
const mollet = exo({ nom: 'Montées sur pointe unipodales gauche', categorie: 'Renforcement · Triceps sural', series: '3', reps: '8 à 12 répétitions', repos: '60 sec', freq: '1 jour sur 2', desc: 'Main au mur, genou tendu, descendre lentement en 3 secondes.' })
const charniere = exo({ nom: 'Soulevé de terre avec sac', categorie: 'Renforcement · Chaîne postérieure', series: '3', reps: '8 répétitions à 8 kg', repos: '90 sec', freq: '3x par semaine', desc: 'Sac entre les pieds, reculer les hanches, garder le sac contre les jambes, se redresser en poussant dans le sol.' })

export const lombaire: ConstruireCas = ({ d, c, ne }) => ({
  nom: 'GARNIER', prenom: 'Nathalie', naissance: ne(47, 6, 11), sexe: 'feminin',
  bilanType: 'lombaire', zone: 'Rachis Lombaire', pathologie: 'Lombo-radiculalgie gauche S1', finiIlYa: 2,
  jours: { initial: 0, milieu: 28, fin: 79 },
  evn: { pire: ['8', '4', '2'], mieux: ['2', '0', '0'], moy: ['5', '2', '1'] },
  scores: {
    startBack: ['7/9', '3/9', '1/9'], orebro: ['64', '43', '25'], fabq: ['Phys 20/24 · Trav 35/42', 'Phys 13/24 · Trav 30/42', 'Phys 6/24 · Trav 14/42'],
    had: ['A:12 / D:6', 'A:9 / D:5', 'A:6 / D:3'], eifel: ['16', '9', '3'], dn4: ['5', '3', '1'], painDetect: ['20', '12', '6'], sensibilisation: ['36', '30', '22'],
  },
  psfs: [
    ['Mettre ses chaussettes', ['2', '6', '9'], 'se fait aider par sa fille'],
    ['Rester assise pendant un repas', ['3', '6', '9'], 'se lève toutes les 15 minutes'],
    ['Transférer un patient du lit au fauteuil', ['0', '2', '7'], 'non réalisé depuis l’arrêt de travail'],
  ],
  objectifs: [
    { titre: 'Rester assise 45 minutes', cible: 'sans douleur au mollet', j: 42, statut: 'Atteint', commentaire: 'tient 1 h 30 en réunion d’équipe' },
    { titre: 'Retrouver la force du mollet gauche', cible: '20 montées unipodales', j: 70, statut: 'Partiellement atteint', commentaire: '18 à gauche, 24 à droite' },
    { titre: 'Reprendre le travail', cible: 'temps partiel puis temps plein, poste aménagé', j: 77, statut: 'Atteint', commentaire: 'mi-temps depuis 3 semaines, temps plein prévu à la fin du mois' },
    { titre: 'Reprendre la marche nordique', cible: '1 h, deux fois par semaine', j: 77, statut: 'Atteint', commentaire: 'deux sorties d’1 h par semaine' },
  ],
  prescriptions: [{ j: -5, nbSeances: 15, prescripteur: 'Dr Delmas, médecin traitant' }],
  dessin: [{ x: 745, y: 440, rx: 45, ry: 16 }, { x: 722, y: 515, rx: 34, ry: 30 }, { x: 722, y: 650, rx: 20, ry: 75, angle: -4 }, { x: 722, y: 830, rx: 20, ry: 75 }, { x: 716, y: 1000, rx: 9, ry: 34, couleur: '#2563eb' }],
  initial: {
    diagnosticPhysio: 'Lombo-radiculalgie gauche de territoire S1, en phase subaiguë, avec déficit moteur modéré du triceps sural, préférence directionnelle en extension et peur marquée de la flexion du tronc.',
    notes: 'Très inquiète depuis la lecture du compte rendu d’IRM (« hernie exclue » mal comprise). Vit au 3e étage sans ascenseur avec sa fille de 15 ans. Neuf séances ailleurs il y a deux ans, surtout du massage, sans effet durable. Informée des signes qui imposent de consulter en urgence : troubles pour uriner, perte de sensibilité du périnée, perte de force qui s’aggrave.',
    hypotheses: [
      { texte: 'Atteinte radiculaire S1 gauche', statut: 'retenue', faits: [
        { texte: 'Lasègue à 35° à gauche, 80° à droite', source: 'Mécanosensibilité', sens: 'pour' },
        { texte: 'Réflexe achilléen diminué, 6 montées unipodales contre 24', source: 'Examen neurologique', sens: 'pour' },
        { texte: 'Évolution de la force à contrôler à chaque séance', source: 'Examen neurologique', sens: 'verifier' }] },
      { texte: 'Douleur d’origine sacro-iliaque', statut: 'ecartee', faits: [
        { texte: 'Un seul test positif sur cinq au cluster de Laslett', source: 'Tests spécifiques', sens: 'contre' }] },
      { texte: 'La peur du mouvement entretient l’incapacité', statut: 'ouverte', faits: [
        { texte: 'FABQ travail 35/42, évite toute flexion', source: 'Scores', sens: 'pour' },
        { texte: 'Reposer la question à l’approche de la reprise du travail', source: 'Drapeaux jaunes', sens: 'verifier' }] },
    ],
    conclusion: 'Extension répétée en première intention, éducation sur la hernie discale dès la première séance, puis exposition progressive à la flexion et au port de charge. Recontacter le médecin si la force du mollet baisse.',
    data: {
      infosGenerales: { profession: 'Aide-soignante de nuit en EHPAD', sport: 'Marche nordique deux fois par semaine, arrêtée depuis 8 semaines', famille: 'Père opéré d’une hernie discale L4-L5', chirurgie: 'Appendicectomie dans l’enfance, une césarienne', notes: 'Droitière. Permis de conduire, trajet domicile-travail de 25 minutes.' },
      douleur: { debutSymptomes: `le ${d(-55)}, soit environ 8 semaines`, facteurDeclenchant: 'transfert d’un résident du lit au fauteuil', mecanismeLesionnel: 'flexion-rotation du tronc en charge, douleur lombaire immédiate, jambe deux jours après', localisationInitiale: 'barre lombaire basse', localisationActuelle: 'fesse gauche, face postérieure de cuisse et de mollet, fourmillements au bord externe du pied gauche', douleurType: 'intermittente', situation: 'stationnaire', douleurNocturne: 'oui', douleurNocturneType: 'mouvement', insomniante: 'oui', derouillageMatinal: 'oui', derouillageTemps: '20 min', derouillageFrequence: 'toujours', mouvementsEmpirent: 'assise plus de 15 minutes, se pencher en avant, mettre ses chaussettes, tousser', mouvementsSoulagent: 'marcher lentement, rester allongée sur le ventre' },
      redFlags: rouges('bas', { tttMedical: 'paracétamol 1 g trois fois par jour, kétoprofène arrêté pour douleurs d’estomac, prégabaline 75 mg le soir', antecedents: 'deux lumbagos, il y a 2 et 6 ans', comorbidites: 'hypothyroïdie substituée', sommeilQuantite: '5 h par jour', sommeilQualite: 'réveillée deux à trois fois en se retournant', imageries: `IRM du ${d(-18)} : hernie discale L5-S1 postéro-latérale gauche au contact de la racine S1, sans sténose canalaire` }, { troublesMarche: 'oui', tabagisme: 'oui', douleurTouxEternuement: 'oui', troublesMarche_detail: 'boiterie d’esquive à gauche', tabagisme_detail: '8 cigarettes par jour' }),
      yellowFlags: jaunes({ croyancesOrigine: 'pense que son disque est « sorti » et peut lâcher', croyancesTtt: 'pense qu’il faut du repos et éviter de se pencher', attentes: 'retravailler et reprendre la marche nordique, éviter l’opération', autoEfficacite: 'faible', strategieCoping: 'reste allongée, délègue les courses et le ménage', peurEvitementMouvements: 'flexion du tronc, port de charge', flexibilitePsy: 'faible' }, ['hypervigilance', 'catastrophisme', 'peurEvitement', 'anxiete']),
      blueBlackFlags: bleus(70, ['enAt', 'antecedentsAt', 'travailExigeant', 'sousEstimeDirection', 'manqueControle', 'travailAggrave'], 'arrêt de 2 semaines pour lumbago il y a 2 ans'),
      examClinique: {
        morpho: { deformation: 'cyphose', shift: 'droit', corrigeable: 'oui', modifPosture: 'pire' },
        mobiliteLombaire: { flexion: perte('Maj', 'reproduit la douleur du mollet, doigts-sol 48 cm'), extension: perte('Mod', 'douleur lombaire basse, rien dans la jambe'), glissementLatD: perte('Min', 'raideur sans douleur'), glissementLatG: perte('Mod', 'tension dans la fesse gauche'), inclinaisonD: perte('Nulle', 'aucun'), inclinaisonG: perte('Min', 'gêne lombaire'), rotationD: perte('Nulle', 'aucun'), rotationG: perte('Nulle', 'aucun') },
        autresZones: 'hanches libres et indolores, charnière thoraco-lombaire raide en extension',
      },
      neurologique: {
        reflexeQuadriciptal: 'présent et symétrique', reflexeAchilleen: 'diminué à gauche', reflexesAutres: 'médio-plantaire présent des deux côtés',
        sensibilitePinceau: 'diminuée au bord externe du pied gauche', sensibiliteMonofilaments: '4 perceptions sur 10 au bord externe du pied gauche, 10 sur 10 à droite', sensibiliteRoulette: 'hypoesthésie S1 gauche', sensibiliteNeuroPen: 'piqûre émoussée en S1 gauche', sensibiliteChaudFroid: 'symétrique',
        deficitL2: '5/5', deficitL3: '5/5', deficitL4: '5/5', deficitL5: '5/5', deficitS1: '4/5 à gauche, 6 montées unipodales contre 24 à droite', deficitS2: '5/5', deficitS3S4: 'sensibilité périnéale conservée',
        babinski: 'négatif des deux côtés', troublesSensitifsNotes: 'bande de 3 cm au bord externe du pied gauche, de la malléole au 5e orteil',
        reversibiliteStatut: 'oui', reversibiliteForce: '9 montées unipodales après extensions répétées, contre 6', reversibilitePinceau: 'inchangé', comportementStatut: 'inutile', comportementType: 'évitement de toute flexion, y compris légère',
        nerfSousPression: 'oui', nerfMalade: 'oui', nerfPrecisions: 'racine S1 gauche', palpationNerfDouleur: 'oui', palpationNerfLesquels: 'nerf tibial au creux poplité gauche',
      },
      mecanosensibilite: { lasegue: t('+', '35° à gauche avec douleur du mollet, 80° à droite'), pkb: t('-', 'tension de cuisse symétrique'), slump: t('+', 'à gauche, soulagé par l’extension de la tête'), nerfCutaneLateralCuisse: t('-', 'indolore') },
      mouvementsRepetes: [
        { mouvement: 'Extension couchée x10', avant: 'douleur au mollet 5/10', apres: 'douleur à la fesse 3/10, centralisation' },
        { mouvement: 'Flexion couchée x10', avant: 'douleur à la fesse 3/10', apres: 'douleur au mollet 6/10, périphérisation' },
      ],
      testsSpecifiques: { clusterLaslett: JSON.stringify({ subtests: { distraction: '-', compression: '-', thighThrust: '-', sacralThrust: '+', gaenslen: '-' }, notes: '1 test positif sur 5' }), extensionRotation: t('-', 'indolore des deux côtés'), proneInstability: t('-', 'pas de changement à la contraction'), adam: t('-', 'pas de gibbosité'), aslr: t('-', 'effort 1/5 des deux côtés'), autres: 'Sorensen non réalisé à cause de la douleur' },
      scores: { autres: 'Oswestry 48 %' },
      contrat: { autoReeducation: 'oui', frequenceDuree: 'extensions toutes les 3 h, marche quotidienne, pendant 11 semaines' },
      conseils: { recos: 'Une hernie discale diminue le plus souvent toute seule en quelques mois : le mouvement n’est pas dangereux. Extensions couchées toutes les 3 h, marche 10 min quatre fois par jour, pas de repos au lit. Éviter la position assise prolongée pendant deux semaines. Consulter en urgence en cas de trouble pour uriner, de perte de sensibilité entre les jambes ou de perte de force du pied.' },
    },
  },
  milieu: {
    notes: 'Entretien téléphonique prévu avec le médecin du travail avant la reprise.',
    data: {
      troncCommun: {
        localisation: 'Réduite', evolutionGlobale: "S'améliore", douleurNocturne: { actuelle: 'non', initiale: 'oui' }, derouillage: { actuel: '5', initial: '20' },
        flags: { ...RIEN_DE_NOUVEAU, catastrophisme: 'En baisse', autoEfficacite: 'Moyen', autoEfficaciteInitiale: 'Faible' },
        suivi: { tolerance: 'Bonne', toleranceDetail: `une poussée de 48 h après le ménage du ${c(12)}, résolue par les extensions`, observance: 'Fait régulièrement', observanceDetail: 'extensions faites 4 fois par jour, marche 40 min par jour', freins: ['Manque de temps'] },
      },
      moduleSpecifique: {
        mobilite: { Flexion: mob('Maj', 'Mod', 'doigts-sol 48 → 24 cm', 'tension derrière la cuisse'), Extension: mob('Mod', 'Nulle', 'complète', 'aucun'), 'Glissement Lat. D': mob('Min', 'Nulle', 'complet', 'aucun'), 'Glissement Lat. G': mob('Mod', 'Min', 'un degré', 'gêne de fesse en fin de course'), 'Inclinaison D': mob('Nulle', 'Nulle', 'stable', 'aucun'), 'Inclinaison G': mob('Min', 'Nulle', 'complète', 'aucun'), 'Rotation D': mob('Nulle', 'Nulle', 'stable', 'aucun'), 'Rotation G': mob('Nulle', 'Nulle', 'stable', 'aucun') },
        morpho: 'Shift droit disparu depuis la 3e séance. Posture en extension bien tolérée.',
        mouvementsRepetes: 'Centralisation maintenue : douleur limitée à la fesse. Les extensions répétées abolissent la douleur résiduelle.',
        neuroMecano: 'Lasègue 65° à gauche (35° au départ). Slump encore positif en fin de course. Achilléen toujours diminué. 13 montées unipodales à gauche, 24 à droite. Bord externe du pied : 7 perceptions sur 10.',
        testsSpec: 'Lasègue et slump en nette amélioration. Laslett 0/5. Sorensen 42 s.',
      },
      synthese: {
        bilanEvolution: 'Douleur centralisée, sommeil rétabli, marche sans boiterie. La force du mollet remonte mais reste inférieure. Les craintes liées au travail baissent peu.',
        validationObjectifs: 'Partiellement atteints', nouveauxObjectifs: ['20 montées unipodales à gauche', 'Soulever 12 kg du sol à la taille, 8 fois', 'Simuler un transfert de patient sans appréhension'],
        ajustementPlan: 'Passage à une séance par semaine. Réintroduction de la flexion puis du port de charge.', nouvellesPriorites: 'Renforcement du mollet et de la chaîne postérieure, exposition aux gestes du métier, préparation de la reprise à mi-temps.', nouveauxExercices: 'Soulevé de terre avec sac de 5 kg, montées unipodales 3 x 8, glissement du nerf sciatique.',
      },
    },
  },
  fin: {
    notes: 'Reste joignable par téléphone en cas de rechute.',
    data: {
      motif: 'Objectifs atteints', motifDetails: 'douleur résiduelle faible et intermittente, reprise du travail effective',
      tests: { clusterLaslett: JSON.stringify({ subtests: { distraction: '-', compression: '-', thighThrust: '-', sacralThrust: '-', gaenslen: '-' }, notes: '0 test positif sur 5' }), proneInstability: t('-', 'indolore'), aslr: t('-', 'effort 0/5') },
      resumePEC: '14 séances en 11 semaines. Extensions répétées et éducation sur la hernie discale au départ, réintroduction de la flexion à partir de la 5e semaine, puis renforcement de la chaîne postérieure et simulation des gestes professionnels. Une poussée de 48 h à la 2e semaine et une appréhension marquée à la première reprise de charge, toutes deux dépassées.',
      resultatsObtenus: 'Douleur maximale de 8 à 2/10. Lasègue à 80° des deux côtés. Doigts-sol à 6 cm contre 48 cm. 18 montées unipodales à gauche contre 6. Oswestry de 48 % à 12 %. Soulève 15 kg du sol à la taille, 8 fois. Reprise du travail à mi-temps depuis 3 semaines.',
      facteursLimitants: 'Réflexe achilléen encore diminué et petite différence de force au mollet gauche. Travail de nuit et effectif réduit dans le service. Tabagisme maintenu à 5 cigarettes par jour.',
      autoExercices: 'Soulevé de terre 3 x 8 à 12 kg deux fois par semaine, montées unipodales gauches 3 x 12 un jour sur deux, marche nordique deux fois par semaine, extensions couchées en cas de raideur.',
      precautions: 'Utiliser le lève-personne ou travailler à deux pour les transferts lourds. Consulter si la douleur redescend sous le genou plus d’une semaine ou si le pied perd de la force.',
      suiviUlterieur: true, suiviDetails: 'contact téléphonique à 6 semaines, après le passage à temps plein', infoMedecin: 'Récupération fonctionnelle complète. Achilléen gauche encore diminué, sans retentissement à la marche. Accord du médecin du travail pour un poste aménagé pendant 2 mois.',
    },
  },
  seances: [
    { j: 2, eva: '7', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'A relu l’IRM avec nous : moins peur depuis qu’elle sait que la hernie peut diminuer. Dort toujours mal.', faits: ['Extensions répétées', 'Éducation thérapeutique', 'Correction du shift'], dosage: 'Glissement latéral correctif 3 x 10, press-up 4 x 10', mesures: [['Lasègue', '40° à gauche'], ['Doigts-sol', '45 cm'], ['Montées unipodales gauche', '6']], suite: ['Vérifier la centralisation', 'Contrôler la force du mollet'], plan: 'Garder la même charge si la douleur reste au-dessus du genou.', exos: [extension, marche] },
    { j: 7, eva: '6', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'La douleur du mollet vient moins souvent. A pu dîner assise 20 minutes.', faits: ['Extensions répétées avec surpression', 'Mobilisation thoraco-lombaire', 'Éducation thérapeutique'], dosage: 'Press-up 4 x 10 dont 2 avec surpression', mesures: [['Lasègue', '48° à gauche'], ['Doigts-sol', '40 cm'], ['Montées unipodales gauche', '8']], suite: ['Progresser vers l’extension debout'], plan: 'Marche à allonger de 5 min.', exos: [extension, marche] },
    { j: 10, eva: '5', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Shift corrigé au réveil. Prend les escaliers sans pause.', faits: ['Extensions répétées', 'Renforcement', 'Marche sur tapis'], dosage: 'Pont fessier 3 x 10, tapis 12 min à 4 km/h', mesures: [['Lasègue', '52° à gauche'], ['Montées unipodales gauche', '9']], suite: ['Introduire le glissement neural'], plan: 'Ajouter le pont fessier à la maison.', exos: [extension, marche, pont] },
    { j: 14, eva: '7', evolution: 'Aggravé', observance: 'Irrégulièrement', tolerance: 'Aggravation transitoire', toleranceDetail: 'douleur du mollet réapparue pendant la flexion de contrôle, calmée en fin de séance', note: `Grand ménage le ${c(12)} : douleur du mollet revenue, n’a pas osé faire les extensions. Craint d’avoir « tout cassé ».`, faits: ['Extensions répétées', 'Éducation thérapeutique'], dosage: 'Press-up 5 x 10, décubitus ventral 5 min', mesures: [['Lasègue', '45° à gauche'], ['Doigts-sol', '42 cm'], ['Montées unipodales gauche', '9']], suite: ['Revoir la conduite à tenir en cas de poussée'], plan: 'Force stable, pas de nouveau signe neurologique. Reprendre les extensions toutes les 2 h pendant 48 h.', exos: [extension, marche] },
    { j: 17, eva: '4', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Poussée passée en deux jours. « J’ai compris que je pouvais la gérer. »', faits: ['Extensions répétées', 'Mobilisation neurale', 'Renforcement'], dosage: 'Glissement sciatique 3 x 10, pont fessier 3 x 12', mesures: [['Lasègue', '58° à gauche'], ['Montées unipodales gauche', '11']], suite: ['Commencer la flexion couchée'], plan: 'Flexion seulement si la centralisation tient.', exos: [extension, nerf, pont, marche] },
    { j: 21, eva: '4', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Dort 7 h sans se réveiller. Prégabaline arrêtée avec son médecin.', faits: ['Réintroduction de la flexion', 'Mobilisation neurale', 'Renforcement'], dosage: 'Flexion couchée 2 x 10 suivie de press-up 2 x 10, montées bipodales 3 x 15', mesures: [['Doigts-sol', '30 cm'], ['Lasègue', '62° à gauche'], ['Montées unipodales gauche', '12']], suite: ['Flexion assise'], plan: 'Toujours finir par des extensions.', exos: [extension, nerf, pont, marche] },
    { j: 25, eva: '3', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Met sa chaussette gauche seule, lentement. Marche 40 minutes par jour.', faits: ['Flexion assise', 'Renforcement', 'Éducation thérapeutique'], dosage: 'Flexion assise 3 x 10, squat au poids du corps 3 x 10', mesures: [['Doigts-sol', '26 cm'], ['Montées unipodales gauche', '13']], suite: ['Bilan intermédiaire'], plan: 'Parler de la reprise du travail au prochain rendez-vous.', exos: [nerf, pont, mollet, marche] },
    { j: 31, eva: '4', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Partiellement toléré', toleranceDetail: 'retient son souffle et se crispe dès 5 kg, sans douleur ajoutée', note: 'Première charge depuis l’accident : « j’ai peur que ça recommence ».', faits: ['Port de charge progressif', 'Éducation thérapeutique', 'Renforcement'], dosage: 'Soulevé de terre 5 kg 3 x 8, appréhension 6/10 puis 3/10', mesures: [['Appréhension au port de charge', '6/10 puis 3/10'], ['Montées unipodales gauche', '13']], suite: ['Même charge, moins de consignes'], plan: 'Ne pas augmenter la charge tant que l’appréhension dépasse 4/10.', exos: [nerf, mollet, pont] },
    { j: 37, eva: '3', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'A porté ses courses, 4 kg par sac, sans y penser.', faits: ['Port de charge progressif', 'Renforcement'], dosage: 'Soulevé de terre 8 kg 3 x 8, montées unipodales 3 x 8', mesures: [['Doigts-sol', '18 cm'], ['Montées unipodales gauche', '14'], ['Sorensen', '55 s']], suite: ['Gestes du métier sur table basse'], plan: 'Ajouter le soulevé de terre à la maison.', exos: [charniere, mollet, pont] },
    { j: 44, eva: '3', evolution: 'Amélioré', observance: 'Irrégulièrement', tolerance: 'Bien toléré', note: 'Semaine chargée, exercices faits trois fois. Première sortie en marche nordique, 30 minutes, sans douleur.', faits: ['Travail fonctionnel', 'Renforcement'], dosage: 'Soulevé de terre 10 kg 3 x 8, fentes avant 2 x 10 par côté', mesures: [['Lasègue', '74° à gauche'], ['Montées unipodales gauche', '15']], suite: ['Simulation de transfert'], plan: 'Préparer le courrier pour le médecin du travail.', exos: [charniere, mollet] },
    { j: 51, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Rendez-vous fait avec le médecin du travail : reprise à mi-temps, lève-personne obligatoire, pas de nuit pendant 2 mois.', faits: ['Simulation de transferts', 'Renforcement'], dosage: 'Transfert lit-fauteuil simulé 6 passages, soulevé de terre 12 kg 3 x 8', mesures: [['Appréhension au transfert', '4/10'], ['Doigts-sol', '12 cm'], ['Sorensen', '72 s']], suite: ['Répéter les transferts avec charge'], plan: 'Revoir après la première semaine de travail.', exos: [charniere, mollet] },
    { j: 58, eva: '3', evolution: 'Stable', observance: 'Irrégulièrement', tolerance: 'Bien toléré', note: 'Reprise lundi. Fatiguée, dos raide en fin de poste, rien dans la jambe. Fière d’y être retournée.', faits: ['Extensions répétées', 'Thérapie manuelle', 'Travail fonctionnel'], dosage: 'Press-up 3 x 10, mobilisations L4-L5 grade III, transferts simulés 4 passages', mesures: [['Lasègue', '76° à gauche'], ['Montées unipodales gauche', '16']], suite: ['Micro-pauses au travail'], plan: 'Extensions debout à chaque pause.', exos: [extension, charniere, mollet] },
    { j: 65, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Le corps s’habitue. Plus de raideur le matin.', faits: ['Renforcement', 'Simulation de transferts'], dosage: 'Soulevé de terre 15 kg 3 x 6, montées unipodales 3 x 12', mesures: [['Montées unipodales gauche', '17'], ['Doigts-sol', '8 cm'], ['Appréhension au transfert', '2/10']], suite: ['Programme d’entretien'], plan: 'Espacer, dernière séance dans une semaine.', exos: [charniere, mollet] },
    { j: 72, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Deux sorties d’une heure en marche nordique cette semaine. Veut garder son programme.', faits: ['Renforcement', 'Éducation thérapeutique'], dosage: 'Circuit complet du programme à domicile, 2 passages', mesures: [['Montées unipodales gauche', '18'], ['Lasègue', '80° à gauche'], ['Sorensen', '88 s']], suite: ['Bilan de sortie'], plan: 'Remettre la fiche d’exercices d’entretien.', exos: [charniere, mollet, extension] },
  ],
})
