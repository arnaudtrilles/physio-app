import { bleus, exo, jaunes, RIEN_DE_NOUVEAU, rouges, type ConstruireCas } from '../kit'

const isometrique = exo({ nom: 'Extension de poignet isométrique', categorie: 'Renforcement · Extenseurs du poignet', series: '5', reps: '40 sec', repos: '60 sec', freq: '2x par jour', desc: 'Avant-bras posé, poignet droit, tenir une charge de 2 kg. Douleur tolérée jusqu’à 3/10.' })
const excentrique = exo({ nom: 'Extension de poignet lente', categorie: 'Renforcement · Extenseurs du poignet', series: '3', reps: '12 répétitions', repos: '90 sec', freq: '1 jour sur 2', desc: 'Avant-bras posé sur la table, main dans le vide, monter en 2 secondes et descendre en 4 secondes.' })
const supination = exo({ nom: 'Pronation et supination au marteau', categorie: 'Renforcement · Avant-bras', series: '3', reps: '10 répétitions', repos: '60 sec', freq: '1 jour sur 2', desc: 'Coude fléchi à 90°, tenir un marteau par le manche, tourner lentement la paume vers le haut puis vers le bas.' })
const prehension = exo({ nom: 'Serrage de serviette', categorie: 'Renforcement · Préhension', series: '4', reps: '20 sec', repos: '40 sec', freq: '1x par jour', desc: 'Coude plié puis tendu, serrer une serviette roulée à la moitié de la force.' })
const epaule = exo({ nom: 'Rowing avec élastique', categorie: 'Renforcement · Épaule et scapula', series: '3', reps: '12 répétitions', repos: '60 sec', freq: '3x par semaine', desc: 'Tirer l’élastique vers la taille, omoplates serrées, poignet droit.' })

export const coude: ConstruireCas = ({ d, c, ne }) => ({
  nom: 'ROSSI', prenom: 'Marco', naissance: ne(41, 8, 27), sexe: 'masculin',
  bilanType: 'generique', zone: 'Autre', customLabel: 'Coude droit', pathologie: 'Épicondylalgie latérale droite', finiIlYa: 11,
  jours: { initial: 1, milieu: 36, fin: 79 },
  evn: { pire: ['7', '4', '1'], mieux: ['0', '0', '0'], moy: ['4', '2', '0'] },
  scores: { had: ['A:6 / D:4', 'A:5 / D:3', 'A:3 / D:2'], dn4: ['1', '1', '0'], painDetect: ['8', '6', '3'], sensibilisation: ['22', '19', '14'], sf36: ['66', '76', '88'] },
  psfs: [
    ['Soulever une poêle pleine', ['2', '5', '9'], 'geste répété 100 fois par service'],
    ['Dévisser un bocal', ['1', '5', '9'], 'le fait de la main gauche'],
    ['Grimper en salle', ['0', '2', '7'], 'arrêté depuis 3 mois'],
  ],
  objectifs: [
    { titre: 'Travailler un service complet', cible: 'sans dépasser 3/10', j: 43, statut: 'Atteint', commentaire: 'deux services par jour à 1/10' },
    { titre: 'Récupérer la force de préhension', cible: '90 % du côté gauche, coude tendu', j: 78, statut: 'Atteint', commentaire: '42 kg contre 45 kg, soit 93 %' },
    { titre: 'Reprendre l’escalade', cible: '1 h en voies faciles', j: 79, statut: 'Partiellement atteint', commentaire: '45 min en voies faciles, gêne sur les petites prises' },
  ],
  prescriptions: [{ j: -6, nbSeances: 12, prescripteur: 'Dr Lambert, médecin traitant' }],
  dessin: [{ x: 103, y: 385, rx: 15, ry: 20 }, { x: 88, y: 440, rx: 11, ry: 34, angle: 14, couleur: '#f59e0b' }],
  initial: {
    diagnosticPhysio: 'Épicondylalgie latérale droite évoluant depuis 3 mois, liée à une surcharge professionnelle de préhension, sans signe d’atteinte nerveuse.',
    notes: 'Chef de cuisine, deux services par jour, six jours sur sept jusqu’au mois dernier. Une infiltration il y a 6 semaines, soulagé 15 jours puis retour de la douleur. Informé que l’évolution demande souvent plusieurs mois.',
    hypotheses: [
      { texte: 'Tendinopathie des extenseurs du poignet', statut: 'retenue', faits: [
        { texte: 'Douleur exacte à la palpation de l’épicondyle et aux tests de Cozen et de Maudsley', source: 'Examen clinique', sens: 'pour' },
        { texte: 'Préhension sans douleur 18 kg contre 45 kg', source: 'Force', sens: 'pour' }] },
      { texte: 'Compression du nerf radial', statut: 'ecartee', faits: [
        { texte: 'Arcade du supinateur indolore, pas de faiblesse de l’extension des doigts', source: 'Examen clinique', sens: 'contre' }] },
      { texte: 'Douleur venant du cou', statut: 'ecartee', faits: [
        { texte: 'Mobilité cervicale complète, Spurling négatif', source: 'Examen clinique', sens: 'contre' }] },
    ],
    conclusion: 'Adapter les gestes en cuisine, charger progressivement les extenseurs du poignet pendant 12 semaines, suivre la préhension sans douleur comme repère principal.',
    data: {
      infosGenerales: { profession: 'Chef de cuisine, restaurant de 60 couverts', sport: 'Escalade en salle deux fois par semaine, arrêtée', famille: 'Aucun antécédent notable', chirurgie: 'Aucune', notes: 'Droitier. Responsable de quatre personnes.' },
      douleur: { debutSymptomes: `le ${d(-90)}, soit 3 mois`, facteurDeclenchant: 'remplacement d’un commis : découpe et poêles en plus', mecanismeLesionnel: 'préhension répétée poignet en extension', localisationInitiale: 'face externe du coude droit', localisationActuelle: 'épicondyle latéral et dos de l’avant-bras jusqu’à mi-hauteur', douleurType: 'intermittente', situation: 'stationnaire', douleurNocturne: 'non', douleurNocturneType: '', insomniante: '', derouillageMatinal: 'oui', derouillageTemps: '10 min', derouillageFrequence: 'toujours', mouvementsEmpirent: 'serrer, soulever une poêle bras tendu, tourner un torchon', mouvementsSoulagent: 'repos, chaleur, porter paume vers le haut' },
      redFlags: rouges('haut', { tttMedical: 'paracétamol au besoin, une infiltration de corticoïde il y a 6 semaines', antecedents: 'aucun au membre supérieur', comorbidites: 'aucune', sommeilQuantite: '6 h 30', sommeilQualite: 'correct, horaires décalés', imageries: `échographie du ${d(-50)} : tendon commun des extenseurs épaissi, sans rupture` }, { tabagisme: 'oui', tabagisme_detail: '10 cigarettes par jour' }),
      yellowFlags: jaunes({ croyancesOrigine: 'pense que son tendon est déchiré', croyancesTtt: 'attend beaucoup de l’infiltration et du massage', attentes: 'tenir le rythme de la saison, regrimper', autoEfficacite: 'moyen', strategieCoping: 'serre une sangle au coude, continue malgré la douleur', peurEvitementMouvements: 'porter bras tendu', flexibilitePsy: 'moyenne' }, ['hypervigilance']),
      blueBlackFlags: bleus(65, ['travailExigeant', 'travailAggrave', 'conditionsSocioEco', 'manqueControle']),
      examClinique: {
        zoneConcernee: 'Coude droit, épicondyle latéral',
        observation: 'Pas de déformation ni de gonflement. Avant-bras droit 28,5 cm, gauche 28 cm. Garde le coude fléchi et la main en supination pour porter.',
        palpation: 'Douleur précise à l’insertion du court extenseur radial du carpe, 7/10. Arcade du supinateur, interligne huméro-radial et épicondyle médial indolores.',
        mobiliteNotes: 'Coude : flexion 145° des deux côtés, extension 0° avec tension à droite. Pronation 85°, supination 85°. Poignet : extension 70° contre 75°, flexion 65° douloureuse coude tendu contre 80°. Rachis cervical et épaule libres.',
        forceNotes: 'Préhension sans douleur coude tendu : 18 kg à droite, 45 kg à gauche. Préhension maximale : 34 kg contre 46 kg. Extension de poignet 4/5 douloureuse. Supination 4+/5. Rotateurs externes d’épaule 5/5, trapèze inférieur 4/5 à droite.',
      },
      testsSpecifiques: { notes: 'Cozen positif, 6/10. Maudsley positif, 6/10. Mill positif, 4/10. Test de la chaise positif. Mobilisation avec glissement latéral du coude : préhension sans douleur de 18 à 26 kg. Spurling négatif. ULNT radial négatif. Varus et valgus stables.' },
      scores: { autres: 'PRTEE 54/100' },
      contrat: { autoReeducation: 'oui', frequenceDuree: '10 minutes par jour pendant 11 semaines' },
      conseils: { recos: 'Le tendon est surchargé, il n’est pas déchiré : il a besoin de charge dosée, pas de repos complet. Soulever les poêles à deux mains, paume vers le haut, coude près du corps. Déléguer la découpe lourde pendant 4 semaines. Entourer les manches d’un grip plus épais. Une douleur jusqu’à 3/10 est acceptable si elle est calmée le lendemain.' },
    },
  },
  milieu: {
    notes: 'Deux manches de poêle épaissis et un commis embauché pour la saison.',
    data: {
      troncCommun: {
        localisation: 'Réduite', evolutionGlobale: "S'améliore", douleurNocturne: { actuelle: 'non', initiale: 'non' }, derouillage: { actuel: '3', initial: '10' },
        flags: { ...RIEN_DE_NOUVEAU, catastrophisme: 'En baisse', autoEfficacite: 'Fort', autoEfficaciteInitiale: 'Moyen' },
        suivi: { tolerance: 'Bonne', toleranceDetail: 'une poussée après un service de 110 couverts', observance: 'Irrégulièrement', observanceDetail: 'exercices faits 4 jours sur 7, oubliés le week-end', freins: ['Manque de temps'] },
      },
      moduleSpecifique: {
        testsSpec: 'Cozen 3/10, Maudsley 3/10, Mill négatif. Test de la chaise encore sensible à 2/10.', forceMusc: 'Préhension sans douleur coude tendu : 18 → 31 kg, gauche 45 kg. Extension de poignet 4+/5.',
        morpho: 'Porte de nouveau les charges légères sans compensation.', modifSymptomes: 'Glissement latéral du coude : gain réduit à 2 kg, la technique n’est plus nécessaire.',
        neuroMecano: 'ULNT radial négatif, pas de déficit.', mouvementsRepetes: '10 extensions de poignet à 3 kg : 2/10, stable à la fin de la série.',
      },
      synthese: {
        bilanEvolution: 'Un service sur deux sous 3/10. Préhension sans douleur à 69 % du côté gauche.',
        validationObjectifs: 'Partiellement atteints', nouveauxObjectifs: ['Préhension sans douleur à 40 kg', 'Deux services par jour sous 2/10', 'Suspension à la barre 30 s'],
        ajustementPlan: 'Arrêt des techniques manuelles. Une séance par semaine.', nouvellesPriorites: 'Charge lourde et lente, préhension coude tendu, épaule, préparation à l’escalade.', nouveauxExercices: 'Extension lente à 4 kg, supination au marteau, suspensions assistées.',
      },
    },
  },
  fin: {
    notes: 'Invite toute l’équipe au restaurant.',
    data: {
      motif: 'Amélioration suffisante', motifDetails: 'travail sans limite, escalade reprise progressivement', tests: {},
      resumePEC: '11 séances en 11 semaines. Aménagement des gestes en cuisine et isométriques au départ, renforcement lent et progressif des extenseurs du poignet, de la supination et de l’épaule, puis suspensions et reprise graduée de l’escalade.',
      resultatsObtenus: 'Douleur maximale de 7 à 1/10. PRTEE de 54 à 12/100. Préhension sans douleur coude tendu de 18 à 42 kg, contre 45 kg à gauche. Cozen, Maudsley et Mill négatifs.',
      facteursLimitants: 'Charge de travail très variable selon la saison. Gêne persistante sur les petites prises en escalade.',
      autoExercices: 'Extension lente du poignet 3 x 8 à 7 kg, supination au marteau 3 x 10 et rowing 3 x 12, deux fois par semaine pendant 3 mois.',
      precautions: 'Escalade : rester en voies faciles un mois, ajouter 15 minutes par semaine, éviter les petites prises. Poêles lourdes à deux mains les soirs de gros service.',
      suiviUlterieur: false, suiviDetails: 'recontacter si la douleur dépasse 3/10 plus de deux semaines', infoMedecin: 'Évolution favorable sous renforcement. Pas de nouvelle infiltration réalisée.',
    },
  },
  seances: [
    { j: 7, eva: '6', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Les isométriques avant le service aident pendant une heure ou deux.', faits: ['Isométriques', 'Thérapie manuelle', 'Éducation thérapeutique'], dosage: 'Extension isométrique 2 kg 5 x 40 s, glissement latéral du coude 3 x 10', mesures: [['Préhension sans douleur', '20 kg'], ['Cozen', '6/10']], suite: ['Renforcement dynamique'], plan: 'Apporter une photo de son poste.', exos: [isometrique] },
    { j: 9, eva: '5', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Prend les poêles à deux mains. Moins de douleur le soir.', faits: ['Renforcement', 'Ergonomie du poste'], dosage: 'Extension lente 1,5 kg 3 x 12, rowing élastique 3 x 12', mesures: [['Préhension sans douleur', '22 kg']], suite: ['Augmenter la charge'], plan: 'Séries à faire avant la mise en place.', exos: [isometrique, excentrique] },
    { j: 16, eva: '5', evolution: 'Stable', observance: 'Irrégulièrement', tolerance: 'Bien toléré', note: 'Exercices oubliés tout le week-end.', faits: ['Renforcement', 'Éducation thérapeutique'], dosage: 'Extension lente 2 kg 3 x 12, préhension 4 x 20 s', mesures: [['Préhension sans douleur', '25 kg'], ['Maudsley', '4/10']], suite: ['Ajouter la supination'], plan: 'Haltère laissé au restaurant.', exos: [excentrique, prehension] },
    { j: 23, eva: '6', evolution: 'Aggravé', observance: 'Irrégulièrement', tolerance: 'Aggravation transitoire', toleranceDetail: 'sensible aux premières séries, 6 → 4/10 après les isométriques', note: `Service de 110 couverts le ${c(19)}, seul à la plonge. Douleur vive pendant trois jours.`, faits: ['Isométriques', 'Éducation thérapeutique'], dosage: 'Extension isométrique 2 kg 5 x 45 s', mesures: [['Préhension sans douleur', '21 kg'], ['Cozen', '5/10']], suite: ['Reprendre à 2 kg'], plan: 'Isométriques seuls pendant trois jours, puis reprise à la charge précédente.', exos: [isometrique, prehension] },
    { j: 30, eva: '4', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Un commis vient d’arriver. Il souffle.', faits: ['Renforcement'], dosage: 'Extension lente 3 kg 3 x 10, supination au marteau 3 x 10', mesures: [['Préhension sans douleur', '29 kg'], ['Cozen', '3/10']], suite: ['Bilan intermédiaire'], plan: 'Arrêter la sangle de coude au travail.', exos: [excentrique, supination, prehension] },
    { j: 43, eva: '3', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Service complet à 3/10 au maximum, sans sangle.', faits: ['Renforcement lourd et lent'], dosage: 'Extension lente 4 kg 4 x 8, rowing 16 kg 3 x 10', mesures: [['Préhension sans douleur', '33 kg']], suite: ['Préhension coude tendu'], plan: 'Passer à 4 kg à la maison.', exos: [excentrique, supination, epaule] },
    { j: 50, eva: '3', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Partiellement toléré', toleranceDetail: 'gêne 4/10 en suspension, exercice raccourci', note: 'Voudrait déjà regrimper.', faits: ['Renforcement lourd et lent', 'Suspensions assistées'], dosage: 'Extension lente 5 kg 4 x 8, suspension pieds au sol 5 x 10 s', mesures: [['Préhension sans douleur', '35 kg'], ['Suspension', '10 s']], suite: ['Allonger les suspensions'], plan: 'Escalade pas avant 20 s de suspension sans douleur.', exos: [excentrique, supination, epaule] },
    { j: 57, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Ouvre les bocaux de la main droite.', faits: ['Renforcement lourd et lent', 'Suspensions assistées'], dosage: 'Extension lente 5 kg 4 x 10, suspension 5 x 20 s', mesures: [['Préhension sans douleur', '37 kg'], ['Suspension', '20 s']], suite: ['Première voie facile'], plan: '20 minutes de voies faciles, grosses prises.', exos: [excentrique, supination, epaule] },
    { j: 64, eva: '2', evolution: 'Amélioré', observance: 'Irrégulièrement', tolerance: 'Bien toléré', note: 'Première séance d’escalade : 20 minutes, 2/10 le soir, rien le lendemain.', faits: ['Renforcement', 'Travail fonctionnel'], dosage: 'Extension lente 6 kg 4 x 8, tirage vertical 35 kg 3 x 8', mesures: [['Préhension sans douleur', '39 kg'], ['Cozen', 'négatif']], suite: ['30 minutes d’escalade'], plan: 'Un jour de repos entre escalade et exercices lourds.', exos: [excentrique, supination, epaule] },
    { j: 71, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Deux services par jour toute la semaine, n’y pense plus.', faits: ['Renforcement lourd et lent', 'Éducation thérapeutique'], dosage: 'Extension lente 7 kg 3 x 8, suspension 3 x 30 s', mesures: [['Préhension sans douleur', '41 kg'], ['Suspension', '30 s']], suite: ['Programme autonome'], plan: 'Préparer le programme de trois mois.', exos: [excentrique, supination, epaule] },
    { j: 78, eva: '1', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: '45 minutes de voies faciles. Gêne sur les petites prises seulement.', faits: ['Renforcement', 'Éducation thérapeutique'], dosage: 'Programme d’entretien complet, 1 passage', mesures: [['Préhension sans douleur', '42 kg'], ['Maudsley', 'négatif']], suite: ['Bilan de sortie'], plan: 'Fiche de progression remise.', exos: [excentrique, supination, epaule] },
  ],
})
