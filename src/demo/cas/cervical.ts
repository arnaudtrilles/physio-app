import { bleus, exo, jaunes, mob, perte, RIEN_DE_NOUVEAU, rouges, t, type ConstruireCas } from '../kit'

const retraction = exo({ nom: 'Rétraction cervicale assis', categorie: 'Mobilité · Cervicale', series: '1', reps: '10 répétitions', repos: '-', freq: 'toutes les 2 h', desc: 'Assis grand, reculer le menton à l’horizontale comme pour faire un double menton, tenir 2 secondes, relâcher. Arrêter si les fourmillements descendent dans la main.' })
const median = exo({ nom: 'Glissement du nerf radial', categorie: 'Mobilité neurale · Membre supérieur droit', series: '2', reps: '10 répétitions', repos: '30 sec', freq: '2x par jour', desc: 'Bras le long du corps, paume vers l’arrière, plier le poignet en penchant la tête du même côté, puis relâcher. Aucun étirement tenu.' })
const flechisseurs = exo({ nom: 'Flexion crânio-cervicale', categorie: 'Renforcement · Fléchisseurs profonds du cou', series: '3', reps: '10 répétitions de 10 sec', repos: '30 sec', freq: '1x par jour', desc: 'Sur le dos, faire un petit « oui » en gardant la tête posée, sans contracter les muscles du devant du cou.' })
const tirage = exo({ nom: 'Tirage horizontal avec élastique', categorie: 'Renforcement · Fixateurs de scapula', series: '3', reps: '12 répétitions', repos: '60 sec', freq: '3x par semaine', desc: 'Élastique à hauteur de sternum, tirer les coudes vers l’arrière en rapprochant les omoplates.' })
const triceps = exo({ nom: 'Extension de coude avec élastique', categorie: 'Renforcement · Triceps droit', series: '3', reps: '12 répétitions', repos: '60 sec', freq: '3x par semaine', desc: 'Coude au corps, élastique fixé en hauteur, tendre le coude complètement, revenir en 3 secondes.' })

export const cervical: ConstruireCas = ({ d, c, ne }) => ({
  nom: 'PERRIN', prenom: 'Olivier', naissance: ne(44, 3, 22), sexe: 'masculin',
  bilanType: 'cervical', zone: 'Rachis Cervical', pathologie: 'Névralgie cervico-brachiale C7 droite', finiIlYa: 6,
  jours: { initial: 1, milieu: 29, fin: 64 },
  evn: { pire: ['8', '4', '1'], mieux: ['3', '0', '0'], moy: ['6', '2', '0'] },
  scores: {
    ndi: ['46%', '24%', '8%'], had: ['A:9 / D:5', 'A:7 / D:4', 'A:5 / D:2'], dn4: ['6', '3', '1'], painDetect: ['21', '12', '5'], sensibilisation: ['29', '24', '18'],
  },
  psfs: [
    ['Travailler sur ordinateur plus d’une heure', ['2', '6', '9'], 'pause forcée toutes les 20 minutes'],
    ['Conduire et tourner la tête à droite', ['3', '7', '10'], 'compense avec le tronc'],
    ['Faire des pompes', ['0', '3', '7'], 'bras droit lâche dès la première'],
  ],
  objectifs: [
    { titre: 'Dormir une nuit complète', cible: 'sans réveil par le bras', j: 21, statut: 'Atteint', commentaire: 'acquis dès la 3e semaine' },
    { titre: 'Travailler sur écran', cible: '2 h d’affilée sans fourmillements', j: 43, statut: 'Atteint', commentaire: 'journées complètes avec une pause par heure' },
    { titre: 'Récupérer la force du triceps droit', cible: '5/5 et 15 pompes', j: 64, statut: 'Partiellement atteint', commentaire: '5-/5, 11 pompes' },
  ],
  prescriptions: [{ j: -3, nbSeances: 12, prescripteur: 'Dr Vasseur, médecin traitant' }],
  dessin: [{ x: 790, y: 165, rx: 34, ry: 22 }, { x: 868, y: 215, rx: 24, ry: 24 }, { x: 897, y: 320, rx: 15, ry: 60, angle: -8 }, { x: 935, y: 440, rx: 14, ry: 55, angle: -22 }, { x: 985, y: 540, rx: 14, ry: 24, angle: -20, couleur: '#2563eb' }],
  initial: {
    diagnosticPhysio: 'Névralgie cervico-brachiale droite de territoire C7, avec déficit moteur modéré du triceps et irritabilité élevée.',
    notes: 'Télétravail quatre jours sur cinq sur un ordinateur portable posé sur la table de la cuisine. Dort assis depuis dix jours. Consigne donnée : rappeler sans attendre si la main devient maladroite, si la marche change ou si la force baisse.',
    hypotheses: [
      { texte: 'Atteinte radiculaire C7 droite', statut: 'retenue', faits: [
        { texte: 'Spurling positif, soulagé par la distraction', source: 'Tests spécifiques', sens: 'pour' },
        { texte: 'Rotation droite limitée à 45°, ULNT radial positif', source: 'Mobilité et mécanosensibilité', sens: 'pour' },
        { texte: 'Triceps 4/5, réflexe tricipital diminué', source: 'Examen neurologique', sens: 'pour' }] },
      { texte: 'Atteinte médullaire', statut: 'ecartee', faits: [
        { texte: 'Hoffmann négatif, marche et motricité fine normales', source: 'Examen neurologique', sens: 'contre' }] },
      { texte: 'Le poste de travail entretient les symptômes', statut: 'ouverte', faits: [
        { texte: 'Douleur après 20 minutes d’écran', source: 'Anamnèse', sens: 'pour' },
        { texte: 'Comparer après l’installation d’un écran surélevé', source: 'Drapeaux bleus', sens: 'verifier' }] },
    ],
    conclusion: 'Soulager d’abord : positions de décharge, tractions douces, rétractions. Renforcement des fléchisseurs profonds et du triceps quand l’irritabilité baisse. Contrôle de la force à chaque séance.',
    data: {
      infosGenerales: { profession: 'Développeur informatique, télétravail 4 jours sur 5', sport: 'Musculation deux fois par semaine, vélo le week-end, arrêtés', famille: 'Mère suivie pour arthrose cervicale', chirurgie: 'Aucune', notes: 'Droitier. Deux enfants de 4 et 7 ans qu’il porte souvent.' },
      douleur: { debutSymptomes: `le ${d(-21)}, soit 3 semaines`, facteurDeclenchant: 'réveil avec un torticolis après une journée de bricolage au plafond', mecanismeLesionnel: 'extension et rotation droite prolongées', localisationInitiale: 'base du cou à droite', localisationActuelle: 'cou, omoplate et face postérieure du bras droit jusqu’au majeur', douleurType: 'constante', situation: 'stationnaire', douleurNocturne: 'oui', douleurNocturneType: 'sans_bouger', insomniante: 'oui', derouillageMatinal: 'oui', derouillageTemps: '30 min', derouillageFrequence: 'toujours', mouvementsEmpirent: 'tourner la tête à droite, regarder en haut, écran plus de 20 minutes', mouvementsSoulagent: 'main droite posée sur la tête, position semi-assise' },
      redFlags: rouges('haut', { tttMedical: 'ibuprofène 400 mg trois fois par jour depuis 10 jours, tramadol 50 mg au coucher', antecedents: 'torticolis spontanément résolutif il y a 5 ans', comorbidites: 'aucune', sommeilQuantite: '4 à 5 h', sommeilQualite: 'mauvais, dort semi-assis', imageries: `IRM cervicale du ${d(-6)} : discopathie C6-C7 avec hernie foraminale droite, canal de calibre normal, pas de souffrance médullaire` }, { troublesMotricite: 'oui', numbness: 'oui', troublesMotricite_detail: 'lâche parfois sa tasse', numbness_detail: 'index et majeur droits' }),
      yellowFlags: jaunes({ croyancesOrigine: 'pense à un nerf coincé', croyancesTtt: 'espère une manipulation qui « remette en place »', attentes: 'dormir, retravailler normalement, éviter l’infiltration', autoEfficacite: 'moyen', strategieCoping: 'continue à travailler, serre les dents', peurEvitementMouvements: 'rotation droite et extension du cou', flexibilitePsy: 'moyenne' }, ['hypervigilance', 'peurEvitement', 'anxiete']),
      blueBlackFlags: bleus(60, ['manqueControle', 'travailAggrave', 'politiqueFlexible'], 'aucun arrêt, livraison d’un projet dans 4 semaines'),
      examClinique: {
        morpho: { attitude: 'avachi(e)', teteEnAvant: 'oui', modifPosture: 'mieux', torticolis: 'oui', torticolisCorrigeable: 'oui' },
        mobiliteCervical: { flexion: perte('Min', 'tension entre les omoplates'), extension: perte('Maj', 'douleur du bras jusqu’au coude'), protrusion: perte('Nulle', 'augmente les fourmillements'), retraction: perte('Mod', 'diminue la douleur du bras'), retractionExtension: perte('Maj', 'non tenue'), rotationD: perte('Maj', '45°, douleur du bras'), rotationG: perte('Min', '70°, tension à droite'), inclinaisonD: perte('Mod', 'douleur de l’omoplate'), inclinaisonG: perte('Min', 'étirement du trapèze droit') },
        zones: { rachisThoracique: 'raide en extension de T3 à T7', epauleD: 'amplitudes complètes, tests de coiffe négatifs', epauleG: 'sans particularité', autresZones: 'poignets et coudes libres, Tinel négatif au canal carpien' },
      },
      neurologique: {
        reflexeBicipital: 'normal et symétrique', reflexeBrachioRadial: 'normal et symétrique', reflexeTricipital: 'diminué à droite', reflexesAutres: 'rotuliens et achilléens normaux',
        sensibilitePinceau: 'diminuée à l’index et au majeur droits', sensibiliteMonofilaments: 'seuil augmenté au majeur droit', sensibiliteRoulette: 'hypoesthésie C7 droite', sensibiliteNeuroPen: 'piqûre émoussée au majeur droit', sensibiliteChaudFroid: 'symétrique',
        deficitC4: '5/5', deficitC5: '5/5', deficitC6: '5/5', deficitC7: '4/5 à droite, extension de coude et flexion de poignet', deficitC8: '5/5', deficitT1: '5/5',
        hoffmanTromner: 'négatif des deux côtés', reversibiliteStatut: 'oui', reversibiliteForce: 'triceps 4+/5 après traction manuelle', reversibilitePinceau: 'légèrement mieux au majeur',
        comportementStatut: 'utile', comportementType: 'main sur la tête, soulage la racine', nerfSousPression: 'oui', nerfMalade: 'oui', nerfPrecisions: 'racine C7 droite', palpationNerfs: 'nerf radial sensible dans la gouttière humérale droite', troublesSensitifsNotes: 'pulpe et face dorsale de l’index et du majeur droits',
      },
      mecanosensibilite: { nerfMedian: t('+', 'tension dans l’avant-bras, moins nette que le radial'), nerfRadial: t('+', 'reproduit la douleur du bras, modifié par l’inclinaison du cou'), nerfUlnaire: t('-', 'symétrique') },
      mouvementsRepetes: [
        { mouvement: 'Rétraction assis x10', avant: 'bras jusqu’au coude 6/10', apres: 'omoplate 4/10, centralisation' },
        { mouvement: 'Protrusion x10', avant: 'omoplate 4/10', apres: 'fourmillements du majeur, périphérisation' },
      ],
      testsSpecifiques: { spurling: t('+', 'à droite, douleur jusqu’au majeur'), distraction: t('+', 'soulage nettement le bras'), adson: t('-', 'pouls conservé'), roos: t('-', 'tenu 3 minutes'), ta: t('-', 'tests des artères cervicales sans symptôme'), autres: 'test d’abduction de l’épaule (main sur la tête) : soulage' },
      scores: { autres: 'fléchisseurs profonds du cou : tenue 9 s' },
      contrat: { autoReeducation: 'oui', frequenceDuree: 'rétractions toutes les 2 h et exercices quotidiens pendant 9 semaines' },
      conseils: { recos: 'Dans la grande majorité des cas, cette douleur régresse en quelques semaines à quelques mois. Surélever l’écran à hauteur des yeux avec un clavier séparé, pause toutes les 30 minutes. Dormir sur le côté gauche, bras droit soutenu par un oreiller. Éviter de porter les enfants du bras droit pendant deux semaines. Consulter vite si la main devient maladroite, si la marche change ou si la force baisse.' },
    },
  },
  milieu: {
    notes: 'Écran surélevé et clavier séparé installés depuis deux semaines.',
    data: {
      troncCommun: {
        localisation: 'Réduite', evolutionGlobale: "S'améliore", douleurNocturne: { actuelle: 'non', initiale: 'oui' }, derouillage: { actuel: '5', initial: '30' },
        flags: { ...RIEN_DE_NOUVEAU, catastrophisme: 'Stable', autoEfficacite: 'Fort', autoEfficaciteInitiale: 'Moyen' },
        suivi: { tolerance: 'Bonne', toleranceDetail: 'une séance de traction trop longue a laissé une fatigue du cou pendant une journée', observance: 'Fait régulièrement', observanceDetail: 'rétractions programmées sur son téléphone', freins: ['Manque de temps'] },
      },
      moduleSpecifique: {
        mobilite: { Flexion: mob('Min', 'Nulle', 'complète', 'aucun'), Extension: mob('Maj', 'Min', 'deux degrés', 'gêne à l’omoplate'), Protrusion: mob('Nulle', 'Nulle', 'stable', 'aucun'), Rétraction: mob('Mod', 'Nulle', 'complète', 'aucun'), 'Rotation D': mob('Maj, 45°', 'Min, 68°', '+23°', 'tension du trapèze'), 'Rotation G': mob('Min, 70°', 'Nulle, 78°', '+8°', 'aucun'), 'Inclinaison D': mob('Mod', 'Min', 'un degré', 'gêne locale'), 'Inclinaison G': mob('Min', 'Nulle', 'complète', 'aucun') },
        morpho: 'Torticolis disparu. Tête encore en avant devant l’écran, corrigée à la demande.',
        mouvementsRepetes: 'Centralisation maintenue : plus rien sous le coude depuis 10 jours. Rétraction-extension possible, indolore.',
        neuroMecano: 'Triceps 4+/5. Réflexe tricipital encore diminué. Sensibilité normale à l’index, encore émoussée au majeur. ULNT radial positif seulement en fin de course.',
        testsSpec: 'Spurling : tension locale, ne descend plus dans le bras. Distraction sans effet car peu de douleur de base.',
      },
      synthese: {
        bilanEvolution: 'Sommeil rétabli et douleur du bras limitée à l’omoplate. La force du triceps progresse plus lentement que la douleur.',
        validationObjectifs: 'Partiellement atteints', nouveauxObjectifs: ['Tenir 25 s au test des fléchisseurs profonds', 'Triceps 5/5', 'Reprendre la musculation avec charges adaptées'],
        ajustementPlan: 'Arrêt des tractions. Priorité au renforcement.', nouvellesPriorites: 'Fléchisseurs profonds, fixateurs de scapula, triceps droit.', nouveauxExercices: 'Extension de coude avec élastique, tirage horizontal, pompes inclinées au mur.',
      },
    },
  },
  fin: {
    notes: 'Satisfait, envisage de reprendre la salle avec un programme écrit.',
    data: {
      motif: 'Amélioration suffisante', motifDetails: 'plus de symptôme dans le bras, force presque symétrique',
      tests: { spurling: t('-', 'indolore'), distraction: t('-', 'sans effet, pas de douleur de base') },
      resumePEC: '11 séances en 9 semaines. Positions de décharge, tractions manuelles et rétractions au départ, adaptation du poste de télétravail, puis renforcement des fléchisseurs profonds du cou, des fixateurs de scapula et du triceps droit.',
      resultatsObtenus: 'Douleur maximale de 8 à 1/10, plus de douleur nocturne depuis la 3e semaine. NDI de 46 % à 8 %. Rotation droite de 45° à 80°. Triceps droit de 4/5 à 5-/5. Fléchisseurs profonds : 31 s contre 9 s. Traitements antalgiques arrêtés.',
      facteursLimitants: 'Fourmillements rares au majeur après plusieurs heures d’écran. Charge de travail élevée pendant la livraison du projet.',
      autoExercices: 'Flexion crânio-cervicale 3 x 10 x 10 s trois fois par semaine, tirage horizontal et extension de coude 3 x 12 trois fois par semaine, rétractions en cas de raideur.',
      precautions: 'Reprendre les développés avec la moitié de la charge habituelle et augmenter de 10 % par semaine. Éviter le travail prolongé bras en l’air pendant un mois.',
      suiviUlterieur: false, suiviDetails: 'pas de suivi prévu, recontacter si la douleur redescend sous le coude', infoMedecin: 'Récupération clinique satisfaisante. Réflexe tricipital droit encore un peu faible. Pas d’argument clinique pour une infiltration à ce jour selon l’évolution observée.',
    },
  },
  seances: [
    { j: 3, eva: '8', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Nuit assis dans le canapé. La main sur la tête soulage vraiment.', faits: ['Traction manuelle', 'Éducation thérapeutique', 'Mobilisation douce'], dosage: 'Traction intermittente 8 x 20 s, glissements latéraux C6-C7 grade II', mesures: [['Rotation droite', '45°'], ['Triceps droit (MRC)', '4/5']], suite: ['Vérifier la position de sommeil'], plan: 'Irritabilité élevée, rester court.', exos: [retraction] },
    { j: 7, eva: '7', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'A dormi 5 h sur le côté gauche avec l’oreiller sous le bras.', faits: ['Traction manuelle', 'Rétractions répétées', 'Mobilisation thoracique'], dosage: 'Traction 10 x 20 s, rétractions 4 x 10', mesures: [['Rotation droite', '50°'], ['Triceps droit (MRC)', '4/5']], suite: ['Commencer le glissement neural'], plan: 'Photo du poste de travail demandée.', exos: [retraction] },
    { j: 10, eva: '6', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Aggravation transitoire', toleranceDetail: 'cou fatigué et lourd le lendemain, traction trop longue', note: 'Les fourmillements du majeur sont moins présents le matin.', faits: ['Traction manuelle', 'Mobilisation neurale', 'Ergonomie du poste'], dosage: 'Traction 12 x 30 s, glissement radial 2 x 10', mesures: [['Rotation droite', '55°'], ['Spurling', 'positif jusqu’au coude']], suite: ['Réduire la traction'], plan: 'Revenir à 8 x 20 s.', exos: [retraction, median] },
    { j: 15, eva: '5', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Écran surélevé et clavier séparé installés samedi. Tient 45 minutes.', faits: ['Rétractions répétées', 'Mobilisation neurale', 'Renforcement'], dosage: 'Flexion crânio-cervicale 2 x 8 x 5 s, glissement radial 3 x 10', mesures: [['Fléchisseurs profonds', '12 s'], ['Rotation droite', '60°']], suite: ['Augmenter le temps de tenue'], plan: 'Arrêt du tramadol discuté avec son médecin.', exos: [retraction, median, flechisseurs] },
    { j: 21, eva: '4', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Trois nuits complètes de suite. Plus rien sous le coude.', faits: ['Mobilisation cervicale', 'Renforcement', 'Mobilisation thoracique'], dosage: 'Flexion crânio-cervicale 3 x 10 x 6 s, tirage élastique 3 x 10', mesures: [['Fléchisseurs profonds', '16 s'], ['Rotation droite', '65°'], ['Triceps droit (MRC)', '4+/5']], suite: ['Renforcement du triceps'], plan: 'Bilan intermédiaire la semaine prochaine.', exos: [retraction, median, flechisseurs, tirage] },
    { j: 31, eva: '3', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Conduit deux heures sans gêne. Le bras droit se fatigue vite.', faits: ['Renforcement', 'Pompes au mur'], dosage: 'Extension de coude élastique vert 3 x 12, pompes au mur 3 x 10', mesures: [['Fléchisseurs profonds', '20 s'], ['Pompes au mur', '3 x 10']], suite: ['Pompes inclinées'], plan: 'Charge du triceps à 15 répétitions maximales.', exos: [flechisseurs, tirage, triceps] },
    { j: 36, eva: '4', evolution: 'Stable', observance: 'Irrégulièrement', tolerance: 'Bien toléré', note: 'Livraison du projet : 11 h d’écran par jour, omoplate douloureuse le soir. Rien dans le bras.', faits: ['Thérapie manuelle', 'Ergonomie du poste', 'Rétractions répétées'], dosage: 'Mobilisations T3-T6, rétractions 4 x 10', mesures: [['Rotation droite', '68°'], ['Spurling', 'tension locale']], suite: ['Reprendre la progression'], plan: 'Minuteur de pause toutes les 30 minutes.', exos: [retraction, flechisseurs, tirage] },
    { j: 43, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Projet livré, tout redescend. Porte sa fille de 4 ans sans y penser.', faits: ['Renforcement', 'Travail fonctionnel'], dosage: 'Pompes inclinées sur table 3 x 8, extension de coude 3 x 12', mesures: [['Fléchisseurs profonds', '25 s'], ['Triceps droit (MRC)', '4+/5'], ['Rotation droite', '74°']], suite: ['Pompes au sol sur les genoux'], plan: 'Espacer à une séance par semaine.', exos: [flechisseurs, tirage, triceps] },
    { j: 50, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Reprise du vélo, 1 h 30, sans symptôme.', faits: ['Renforcement', 'Travail fonctionnel'], dosage: 'Pompes sur les genoux 3 x 8, tirage 3 x 12 élastique bleu', mesures: [['Pompes sur les genoux', '12'], ['Rotation droite', '78°']], suite: ['Pompes complètes'], plan: 'Préparer le programme de reprise de la musculation.', exos: [flechisseurs, tirage, triceps] },
    { j: 57, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Quelques fourmillements au majeur après une journée complète d’écran, partis en 5 minutes.', faits: ['Renforcement', 'Éducation thérapeutique'], dosage: 'Pompes complètes 3 x 6, développé haltères 8 kg 3 x 10', mesures: [['Pompes complètes', '9'], ['Triceps droit (MRC)', '5-/5']], suite: ['Programme autonome'], plan: 'Dernière séance avant le bilan de sortie.', exos: [flechisseurs, tirage, triceps] },
    { j: 60, eva: '1', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: `Une séance de salle faite seul le ${c(59)}, charges divisées par deux, sans réaction.`, faits: ['Renforcement', 'Éducation thérapeutique'], dosage: 'Programme d’entretien complet, 1 passage', mesures: [['Pompes complètes', '11'], ['Fléchisseurs profonds', '31 s'], ['Rotation droite', '80°']], suite: ['Bilan de sortie'], plan: 'Fiche d’exercices remise.', exos: [flechisseurs, tirage, triceps, retraction] },
  ],
})
