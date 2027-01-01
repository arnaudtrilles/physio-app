import { amp, bleus, exo, gd, ia, jaunes, mob, perte, RIEN_DE_NOUVEAU, rouges, t, type ConstruireCas } from '../kit'

const chaise = exo({ nom: 'Chaise au mur', categorie: 'Renforcement · Quadriceps', series: '5', reps: '40 sec', repos: '60 sec', freq: '1x par jour', desc: 'Dos au mur, genoux à 60°, tenir. Descendre plus bas quand 5 x 45 secondes passent sous 3/10.' })
const hanche = exo({ nom: 'Abduction de hanche avec élastique', categorie: 'Renforcement · Moyen fessier', series: '3', reps: '15 répétitions', repos: '45 sec', freq: '1 jour sur 2', desc: 'Sur le côté, élastique au-dessus des genoux, monter la jambe légèrement en arrière, descendre en 3 secondes.' })
const descente = exo({ nom: 'Descente de marche', categorie: 'Renforcement · Contrôle du genou', series: '3', reps: '10 répétitions', repos: '60 sec', freq: '1 jour sur 2', desc: 'Debout sur une marche, descendre le talon opposé jusqu’au sol en 3 secondes devant un miroir, bassin horizontal.' })
const bulgare = exo({ nom: 'Fente pied arrière surélevé', categorie: 'Renforcement · Quadriceps', series: '3', reps: '8 répétitions', repos: '90 sec', freq: '2x par semaine', desc: 'Pied arrière sur une chaise, haltère dans chaque main, descendre en 3 secondes.' })
const course = exo({ nom: 'Course fractionnée', categorie: 'Endurance · Course à pied', series: '1', reps: 'selon le plan de la semaine', repos: '-', freq: '3x par semaine', desc: 'Cadence de 172 pas par minute avec métronome. Douleur sous 3/10 pendant la course et revenue à zéro le lendemain.' })

export const femoroPatellaire: ConstruireCas = ({ d, c, ne }) => ({
  nom: 'MOREAU', prenom: 'Camille', naissance: ne(29, 11, 8), sexe: 'feminin',
  bilanType: 'genou', zone: 'Genou Droit', pathologie: 'Syndrome fémoro-patellaire droit', finiIlYa: 13,
  jours: { initial: 2, milieu: 30, fin: 72 },
  evn: { pire: ['6', '3', '1'], mieux: ['0', '0', '0'], moy: ['3', '1', '0'] },
  scores: {
    koos: ['64', '78', '92'], fakps: ['68', '82', '95'], ikdc: ['58', '73', '89'], aclRsi: ['55', '70', '88'], sf36: ['70', '80', '90'], had: ['A:7 / D:3', 'A:5 / D:2', 'A:4 / D:1'], dn4: ['0', '0', '0'],
  },
  psfs: [
    ['Courir plus de 3 km', ['2', '6', '10'], 'douleur à partir de 2,5 km'],
    ['Descendre les escaliers', ['4', '8', '10'], 'travaille au 4e étage'],
    ['Rester assise au cinéma', ['4', '8', '9'], 'doit étendre la jambe après 40 minutes'],
  ],
  objectifs: [
    { titre: 'Descendre les escaliers', cible: '4 étages à 1/10 maximum', j: 28, statut: 'Atteint', commentaire: 'sans douleur' },
    { titre: 'Courir 10 km', cible: 'sans dépasser 2/10', j: 70, statut: 'Atteint', commentaire: `10 km en 58 min le ${c(68)}` },
    { titre: 'Préparer un semi-marathon', cible: 'reprendre un plan de 12 semaines', j: 77, statut: 'Atteint', commentaire: 'plan commencé cette semaine' },
  ],
  prescriptions: [{ j: -4, nbSeances: 10, prescripteur: 'Dr Benali, médecin du sport' }],
  dessin: [{ x: 215, y: 712, rx: 25, ry: 30 }],
  initial: {
    diagnosticPhysio: 'Douleur fémoro-patellaire droite chez une coureuse, liée à une augmentation rapide du volume, avec faiblesse du quadriceps et des abducteurs de hanche.',
    notes: 'Passée de 20 à 42 km par semaine en un mois, avec beaucoup de descentes. Chaussures de 900 km. Motivée, suit un plan trouvé sur internet.',
    hypotheses: [
      { texte: 'Douleur fémoro-patellaire par surcharge', statut: 'retenue', faits: [
        { texte: 'Douleur reproduite à l’accroupissement et à la descente de marche', source: 'Tests fonctionnels', sens: 'pour' },
        { texte: 'Volume de course doublé en un mois', source: 'Anamnèse', sens: 'pour' }] },
      { texte: 'Syndrome de la bandelette ilio-tibiale', statut: 'ecartee', faits: [
        { texte: 'Noble et Renne négatifs, douleur antérieure et non latérale', source: 'Tests spécifiques', sens: 'contre' }] },
      { texte: 'Tendinopathie patellaire', statut: 'ecartee', faits: [
        { texte: 'Pointe de la rotule indolore, douleur diffuse derrière la rotule', source: 'Palpation', sens: 'contre' }] },
    ],
    conclusion: 'Réduire la course sans l’arrêter, renforcer quadriceps et hanche, augmenter la cadence de 7 %, puis remonter le volume par paliers.',
    data: {
      infosGenerales: { profession: 'Graphiste, bureau au 4e étage sans ascenseur', sport: 'Course à pied 4 fois par semaine, yoga', famille: 'Aucun antécédent notable', chirurgie: 'Dents de sagesse', notes: 'Droitière. Objectif : semi-marathon au printemps.' },
      douleur: { debutSymptomes: `le ${d(-45)}, soit 6 à 7 semaines`, facteurDeclenchant: 'sortie longue de 16 km avec 400 m de descente', mecanismeLesionnel: 'surcharge progressive, sans traumatisme', localisationInitiale: 'devant le genou droit', localisationActuelle: 'derrière et autour de la rotule droite', douleurType: 'intermittente', situation: 'stationnaire', douleurNocturne: 'non', douleurNocturneType: '', insomniante: '', derouillageMatinal: 'non', derouillageTemps: '', derouillageFrequence: '', mouvementsEmpirent: 'descente, accroupissement, assise prolongée genou plié', mouvementsSoulagent: 'étendre la jambe, marcher à plat' },
      redFlags: rouges('bas', { tttMedical: 'aucun', antecedents: 'périostite tibiale il y a 2 ans', comorbidites: 'aucune', sommeilQuantite: '7 h 30', sommeilQualite: 'bon', imageries: 'aucune, non nécessaire à ce stade' }),
      yellowFlags: jaunes({ croyancesOrigine: 'pense que son cartilage s’use', croyancesTtt: 'hésite entre repos complet et semelles', attentes: 'courir un semi-marathon au printemps', autoEfficacite: 'fort', strategieCoping: 'a essayé une genouillère, continue à courir malgré la douleur', peurEvitementMouvements: 'descentes', flexibilitePsy: 'forte' }, ['peurEvitement']),
      blueBlackFlags: bleus(30),
      examClinique: {
        morpho: { rachis: 'équilibré', mi: 'genoux dans l’axe, pied droit un peu pronateur', corrigeable: 'oui', modifPosture: 'pareil' },
        observation: { amyotrophie: 'non', amyotrophieLoc: 'aucune, 49 cm à droite et 49,5 cm à gauche', autre: 'pas d’épanchement, rotule centrée' },
        mobiliteGenou: { flexion: amp('145°', '142°', '150°', '148°, tension antérieure'), extension: amp('0°', '0°', '+3°', '+3°'), riTibiale: amp('25°', '25°', '30°', '30°'), reTibiale: amp('35°', '35°', '40°', '40°') },
        mobiliteHanche: { flexion: amp('120°', '120°', '125°', '125°'), abduction: amp('45°', '45°', '50°', '50°'), adduction: amp('25°', '25°', '30°', '30°'), extension: amp('15°', '10°', '20°', '15°'), re: amp('45°', '45°', '50°', '50°'), ri: amp('40°', '42°', '45°', '48°') },
        mobiliteLombaire: { flexion: perte('Nulle', 'aucun'), extension: perte('Nulle', 'aucun'), glissementLatD: perte('Nulle', 'aucun'), glissementLatG: perte('Nulle', 'aucun'), inclinaisonD: perte('Nulle', 'aucun'), inclinaisonG: perte('Nulle', 'aucun'), rotationD: perte('Nulle', 'aucun'), rotationG: perte('Nulle', 'aucun') },
        mobAutres: { chevilles: 'dorsiflexion au mur : 10 cm à droite, 11 cm à gauche', autresZones: 'droit fémoral droit un peu court' },
        fonctionnel: { accroupissement: 'Partiellement', accroupissementSympt: 'douleur 5/10 à partir de 80°', course: 'Partiellement', courseSympt: 'douleur 4/10 après 2,5 km', sauts: 'Possible', sautsSympt: 'gêne 2/10 à la réception unipodale', autres: 'descente de marche de 20 cm : douleur 5/10, bassin qui tombe à gauche' },
      },
      forceMusculaire: {
        force: { ilioPsoas: gd('5/5', '5/5'), quadriceps: gd('42 kg', '33 kg, douleur 3/10'), ischios: gd('26 kg', '25 kg'), abducteurs: gd('19 kg', '14 kg'), adducteurs: gd('5/5', '5/5'), rotateursExt: gd('15 kg', '12 kg'), rotateursInt: gd('5/5', '5/5'), tricepsSural: gd('28 montées', '26 montées'), tibialAnt: gd('5/5', '5/5') },
        abdo: { transverse: 'gainage ventral 75 s', droitsAbdomen: '5/5', obliques: 'gainage latéral droit 32 s, gauche 48 s' }, autresForce: 'cadence de course 160 pas par minute, pose du talon loin devant', marqueursAvant: 'descente de marche douloureuse à 5/10', resultats: 'après chaise au mur 5 x 45 s : 3/10',
      },
      testsLigamentaires: { lachman: t('-', 'arrêt ferme'), tiroirAnt: t('-', 'symétrique'), tiroirPost: t('-', 'symétrique'), lcl: t('-', 'stable'), lcm: t('-', 'stable'), autres: 'appréhension rotulienne négative' },
      neurologique: { reflexes: 'présents et symétriques', force: 'pas de déficit', sensibilite: 'normale', babinski: 'négatif', troublesSensitifsNotes: 'aucun trouble', reversibilite: 'sans objet', comportement: 'étend la jambe en position assise', palpationNerfs: 'indolore', nerfSousPression: 'non', nerfMalade: 'non' },
      mecanosensibilite: { lasegue: t('-', '85° des deux côtés'), pkb: t('-', 'tension du droit fémoral droit'), slump: t('-', 'symétrique'), nerfCutaneLateralCuisse: t('-', 'indolore') },
      testsSpecifiques: { thessaly: t('-', 'indolore à 20°'), renne: t('-', 'indolore'), noble: t('-', 'indolore'), vague: t('-', 'genou sec'), hoffa: t('-', 'indolore'), autres: 'compression fémoro-patellaire sensible, peu spécifique' },
      scores: { autres: 'Kujala repris dans le score de douleur antérieure' },
      contrat: { autoReeducation: 'oui', frequenceDuree: '4 entraînements courts par semaine pendant 10 semaines' },
      conseils: { recos: 'Le cartilage n’est pas en cause : la rotule est surchargée par l’augmentation trop rapide du volume. Courir 3 fois 20 minutes à plat cette semaine, sans descente. Changer de chaussures. Règle : douleur sous 3/10 pendant l’effort et genou calme le lendemain matin. Se lever toutes les 40 minutes au bureau.' },
    },
  },
  milieu: {
    notes: 'Nouvelles chaussures achetées, suit son volume dans un tableau.',
    data: {
      troncCommun: {
        localisation: 'Idem', evolutionGlobale: "S'améliore", douleurNocturne: { actuelle: 'non', initiale: 'non' }, derouillage: { actuel: '0', initial: '0' },
        flags: { ...RIEN_DE_NOUVEAU, catastrophisme: 'En baisse', autoEfficacite: 'Fort', autoEfficaciteInitiale: 'Fort' },
        suivi: { tolerance: 'Excellente', toleranceDetail: 'courbatures attendues, pas de poussée liée aux séances', observance: 'Fait régulièrement', observanceDetail: 'un écart : sortie de 9 km au lieu de 5', freins: [] },
      },
      moduleSpecifique: {
        mobilite: { Flexion: mob('142°', '145°', '+3°', 'aucun'), Extension: mob('0°', '0°', 'stable', 'aucun'), 'RI tibiale': mob('25°', '25°', 'stable', 'aucun'), 'RE tibiale': mob('35°', '35°', 'stable', 'aucun') },
        fonctionnel: 'Possible', forceMusc: 'Quadriceps droit 33 → 38 kg. Abducteurs 14 → 17 kg.', modifSymptomes: 'Cadence à 172 pas par minute : douleur de course 4 → 1/10. Taping rotulien testé, effet court.',
        testsSpec: 'Accroupissement 2/10 à 100°. Descente de marche 2/10, bassin stable. Noble et Renne toujours négatifs.',
        forceCompareMI: { ilioPsoas: ia('5/5', '5/5'), quadriceps: ia('33 kg', '38 kg'), ischios: ia('25 kg', '26 kg'), abducteurs: ia('14 kg', '17 kg'), adducteurs: ia('5/5', '5/5'), rotateursExt: ia('12 kg', '14 kg'), rotateursInt: ia('5/5', '5/5'), tricepsSural: ia('26 montées', '28 montées'), tibialAnt: ia('5/5', '5/5') },
      },
      synthese: {
        bilanEvolution: 'Escaliers presque indolores, 5 km possibles sous 2/10. La force progresse des deux côtés de la hanche et du genou.',
        validationObjectifs: 'Partiellement atteints', nouveauxObjectifs: ['Courir 8 km avec dénivelé léger', 'Quadriceps droit à 41 kg', '10 descentes de marche sans douleur'],
        ajustementPlan: 'Une séance par semaine puis tous les dix jours.', nouvellesPriorites: 'Charge lourde, retour des descentes, hausse du volume de 10 à 15 % par semaine.', nouveauxExercices: 'Fente pied arrière surélevé avec haltères, course avec dénivelé progressif.',
      },
    },
  },
  fin: {
    notes: 'Donne son accord pour un point rapide par téléphone avant le semi-marathon.',
    data: {
      motif: 'Objectifs atteints', motifDetails: '10 km sans douleur gênante, escaliers libres',
      tests: { thessaly: t('-', 'indolore'), noble: t('-', 'indolore'), hoffa: t('-', 'indolore'), renne: t('-', 'indolore'), vague: t('-', 'genou sec'), lachman: t('-', 'symétrique'), tiroirAnt: t('-', 'symétrique') },
      resumePEC: '9 séances en 10 semaines. Réduction du volume de course sans arrêt complet, renforcement du quadriceps et des abducteurs de hanche, passage de la cadence de 160 à 172 pas par minute, puis remontée progressive du volume et du dénivelé.',
      resultatsObtenus: 'Douleur maximale de 6 à 1/10. KOOS de 64 à 92. Quadriceps droit de 33 à 42 kg, symétrique. Abducteurs de 14 à 19 kg. Accroupissement complet indolore. 10 km courus sans dépasser 1/10.',
      facteursLimitants: 'Tendance à augmenter le volume trop vite quand tout va bien.',
      autoExercices: 'Fente pied arrière surélevé 3 x 8 à 2 x 10 kg et abduction de hanche 3 x 15, deux fois par semaine pendant toute la préparation.',
      precautions: 'Pas plus de 15 % de volume en plus par semaine, une semaine allégée sur quatre. Revenir au palier précédent si la douleur dépasse 3/10 ou persiste le lendemain.',
      suiviUlterieur: false, suiviDetails: 'contact téléphonique à la demande', infoMedecin: 'Évolution favorable sans imagerie ni traitement médicamenteux.',
    },
  },
  seances: [
    { j: 7, eva: '5', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Trois sorties de 20 minutes à plat, 3/10 au maximum.', faits: ['Renforcement', 'Éducation thérapeutique'], dosage: 'Chaise au mur 5 x 40 s, abduction élastique 3 x 15', mesures: [['Descente de marche', '5/10'], ['Course', '20 min à 3/10']], suite: ['Travail de cadence'], plan: 'Apporter les chaussures de course.', exos: [chaise, hanche, course] },
    { j: 11, eva: '4', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Surprise de moins souffrir en raccourcissant la foulée.', faits: ['Analyse de la course', 'Renforcement'], dosage: 'Tapis 4 x 4 min à 170 pas par minute, descente de marche 15 cm 3 x 8', mesures: [['Cadence', '160 puis 170 pas/min'], ['Douleur de course', '4 puis 2/10']], suite: ['Cadence en extérieur'], plan: 'Métronome sur la montre.', exos: [chaise, hanche, course] },
    { j: 16, eva: '4', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Descend les 4 étages du bureau à 2/10.', faits: ['Renforcement'], dosage: 'Presse unipodale 40 kg 4 x 10, descente de marche 20 cm 3 x 10', mesures: [['Descente de marche', '3/10'], ['Force abducteurs', '15 kg']], suite: ['Augmenter la presse'], plan: 'Course : 4 km en continu.', exos: [chaise, hanche, descente, course] },
    { j: 23, eva: '5', evolution: 'Aggravé', observance: 'Irrégulièrement', tolerance: 'Bien toléré', note: `Se sentait bien : 9 km en groupe le ${c(20)} au lieu de 5, avec des descentes. 5/10 pendant deux jours.`, faits: ['Éducation thérapeutique', 'Renforcement'], dosage: 'Chaise au mur 5 x 45 s, vélo 15 min, pas de course', mesures: [['Descente de marche', '4/10'], ['Épanchement', 'absent']], suite: ['Reprendre à 4 km'], plan: 'Écrire le plan de la semaine et s’y tenir.', exos: [chaise, hanche, course] },
    { j: 37, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: '6 km à plat sans rien sentir.', faits: ['Renforcement lourd', 'Course en légère descente'], dosage: 'Fente pied arrière surélevé 2 x 6 kg 3 x 8, tapis à -3 % 3 x 3 min', mesures: [['Force quadriceps', '39 kg'], ['Course', '6 km à 1/10']], suite: ['Dénivelé en extérieur'], plan: 'Une sortie avec 50 m de dénivelé.', exos: [bulgare, hanche, descente, course] },
    { j: 44, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Cinéma de deux heures sans tendre la jambe.', faits: ['Renforcement lourd', 'Pliométrie'], dosage: 'Fente 2 x 8 kg 3 x 8, sauts sur boîte 4 x 6', mesures: [['Descente de marche', '1/10'], ['Course', '7 km à 2/10']], suite: ['Sauts unipodaux'], plan: 'Volume de la semaine : 18 km.', exos: [bulgare, hanche, course] },
    { j: 52, eva: '2', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Semaine allégée à cause du travail, tout est calme.', faits: ['Renforcement lourd', 'Pliométrie'], dosage: 'Fente 2 x 10 kg 3 x 6, bonds unipodaux 3 x 10', mesures: [['Force quadriceps', '41 kg'], ['Force abducteurs', '18 kg']], suite: ['Sortie de 8 km vallonnée'], plan: 'Espacer à dix jours.', exos: [bulgare, hanche, course] },
    { j: 60, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: '8 km avec 120 m de dénivelé, 1/10 dans la dernière descente.', faits: ['Course avec dénivelé', 'Renforcement'], dosage: 'Tapis à -6 % 4 x 3 min, fente 2 x 10 kg 3 x 8', mesures: [['Course', '8 km à 1/10'], ['Cadence', '172 pas/min']], suite: ['Test de 10 km'], plan: '10 km à allure libre la semaine prochaine.', exos: [bulgare, hanche, course] },
    { j: 70, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: `10 km en 58 minutes le ${c(68)}. Rien le lendemain.`, faits: ['Éducation thérapeutique', 'Renforcement'], dosage: 'Relecture du plan semi-marathon, fente 2 x 10 kg 3 x 8', mesures: [['Course', '10 km à 1/10'], ['Force quadriceps', '42 kg']], suite: ['Bilan de sortie'], plan: 'Programme d’entretien remis.', exos: [bulgare, hanche, course] },
  ],
})
