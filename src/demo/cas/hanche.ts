import { amp, bleus, exo, gd, ia, jaunes, mob, perte, RIEN_DE_NOUVEAU, rouges, t, type ConstruireCas } from '../kit'

const fessiers = exo({ nom: 'Contraction des fessiers et du quadriceps', categorie: 'Renforcement · Hanche droite', series: '3', reps: '10 répétitions de 5 sec', repos: '30 sec', freq: '4x par jour', desc: 'Allongée, serrer les fesses et écraser le genou dans le matelas.' })
const marche = exo({ nom: 'Marche', categorie: 'Endurance · Général', series: '3', reps: '10 min', repos: '-', freq: '1x par jour', desc: 'Pas réguliers, sans boiter. Garder la canne dans la main gauche tant que le bassin bascule.' })
const lever = exo({ nom: 'Lever de chaise sans les mains', categorie: 'Renforcement · Membres inférieurs', series: '3', reps: '10 répétitions', repos: '60 sec', freq: '1x par jour', desc: 'Chaise de 45 cm, poids sur les deux pieds, redescendre en 3 secondes.' })
const abduction = exo({ nom: 'Abduction de hanche debout', categorie: 'Renforcement · Moyen fessier droit', series: '3', reps: '12 répétitions', repos: '45 sec', freq: '1x par jour', desc: 'Main sur le plan de travail, écarter la jambe droite sans pencher le tronc.' })
const marchePied = exo({ nom: 'Montée de marche', categorie: 'Renforcement · Membres inférieurs', series: '3', reps: '8 répétitions', repos: '60 sec', freq: '1 jour sur 2', desc: 'Monter le pied droit sur une marche de 18 cm, pousser dans le talon, descendre lentement.' })
const equilibre = exo({ nom: 'Appui sur la jambe droite', categorie: 'Équilibre · Hanche droite', series: '5', reps: '20 sec', repos: '20 sec', freq: '1x par jour', desc: 'Près d’un appui, garder le bassin horizontal.' })

export const hanche: ConstruireCas = ({ d, c, ne }) => ({
  nom: 'DUMAS', prenom: 'Monique', naissance: ne(68, 4, 2), sexe: 'feminin',
  bilanType: 'hanche', zone: 'Hanche Droite', pathologie: 'Prothèse totale de hanche droite', finiIlYa: 7,
  jours: { initial: 0, milieu: 30, fin: 84 },
  evn: { pire: ['6', '3', '1'], mieux: ['1', '0', '0'], moy: ['4', '1', '0'] },
  scores: {
    hoos: ['38', '66', '88'], oxfordHip: ['18', '32', '43'], hagos: ['30', '58', '80'], efmi: ['22', '46', '68'], had: ['A:8 / D:6', 'A:6 / D:4', 'A:3 / D:2'], dn4: ['1', '0', '0'], sensibilisation: ['26', '21', '15'],
  },
  psfs: [
    ['Monter son escalier', ['2', '7', '10'], '14 marches, chambre à l’étage'],
    ['Mettre sa chaussette droite', ['0', '5', '9'], 'utilise un enfile-bas'],
    ['Jardiner une heure', ['0', '3', '8'], 'grand potager'],
  ],
  objectifs: [
    { titre: 'Marcher sans canne', cible: '30 min sans boiter', j: 42, statut: 'Atteint', commentaire: 'marche 1 h sans canne' },
    { titre: 'Monter l’escalier', cible: 'en alternant les pieds, sans la rampe', j: 56, statut: 'Atteint', commentaire: 'acquis à la 7e semaine' },
    { titre: 'Jardiner', cible: '1 h avec passages au sol', j: 84, statut: 'Atteint', commentaire: 'se relève du sol en prenant appui sur une main' },
  ],
  prescriptions: [{ j: -14, nbSeances: 15, prescripteur: 'Dr Armand, chirurgien orthopédiste' }],
  dessin: [{ x: 205, y: 525, rx: 26, ry: 34 }, { x: 842, y: 530, rx: 22, ry: 44 }, { x: 205, y: 610, rx: 18, ry: 40, couleur: '#f59e0b' }],
  initial: {
    diagnosticPhysio: 'Suite de prothèse totale de hanche droite par voie antérieure, à 14 jours : faiblesse des abducteurs, boiterie et flessum de 5°.',
    notes: 'Mari présent et aidant. Maison avec chambre à l’étage, lit installé provisoirement au salon. Consigne du chirurgien : appui complet, éviter l’extension forcée avec rotation externe pendant 6 semaines.',
    hypotheses: [
      { texte: 'Boiterie par faiblesse du moyen fessier', statut: 'retenue', faits: [
        { texte: 'Trendelenburg positif, abducteurs à 3/5', source: 'Force', sens: 'pour' },
        { texte: 'Boiterie corrigée par la canne à gauche', source: 'Observation', sens: 'pour' }] },
      { texte: 'Inégalité de longueur réelle', statut: 'ecartee', faits: [
        { texte: 'Différence de 3 mm sur la radiographie de contrôle', source: 'Imagerie', sens: 'contre' }] },
      { texte: 'Complication infectieuse ou thrombose', statut: 'ecartee', faits: [
        { texte: 'Cicatrice sèche, pas de fièvre, mollets souples et symétriques', source: 'Drapeaux rouges', sens: 'contre' }] },
    ],
    conclusion: 'Retrouver une marche sans boiterie, renforcer les abducteurs et les extenseurs, puis travailler l’équilibre et les passages au sol.',
    data: {
      infosGenerales: { profession: 'Retraitée, ancienne institutrice', sport: 'Jardinage, marche, aquagym une fois par semaine avant la douleur', famille: 'Mère opérée des deux hanches', chirurgie: `Prothèse totale de hanche droite par voie antérieure le ${d(-14)}, cholécystectomie il y a 20 ans`, notes: 'Droitière. 71 kg pour 1,62 m.' },
      douleur: { debutSymptomes: `coxarthrose depuis 4 ans, opération le ${d(-14)}`, facteurDeclenchant: 'intervention chirurgicale programmée', mecanismeLesionnel: 'arthrose de hanche évoluée, marche limitée à 300 m avant l’opération', localisationInitiale: 'pli de l’aine droit', localisationActuelle: 'face latérale de la hanche et avant de la cuisse droite', douleurType: 'intermittente', situation: 'ameliore', douleurNocturne: 'oui', douleurNocturneType: 'mouvement', insomniante: 'oui', derouillageMatinal: 'oui', derouillageTemps: '15 min', derouillageFrequence: 'toujours', mouvementsEmpirent: 'se lever d’un siège bas, se tourner dans le lit, marcher plus de 10 minutes', mouvementsSoulagent: 'position allongée, glace' },
      redFlags: rouges('bas', { tttMedical: 'paracétamol 1 g trois fois par jour, rivaroxaban 10 mg pendant 35 jours, amlodipine', antecedents: 'fracture du poignet gauche il y a 6 ans', comorbidites: 'hypertension traitée, ostéopénie', sommeilQuantite: '6 h', sommeilQualite: 'réveillée quand elle se tourne', imageries: `radiographie du ${d(-12)} : prothèse en place, pas de fracture, inégalité de 3 mm` }, { traumatismeRecent: 'oui', troublesMarche: 'oui', traumatismeRecent_detail: 'opération récente', troublesMarche_detail: 'boiterie, deux cannes anglaises' }),
      yellowFlags: jaunes({ croyancesOrigine: 'arthrose « de famille »', croyancesTtt: 'confiance dans la rééducation', attentes: 'jardiner et garder ses petits-enfants', autoEfficacite: 'moyen', strategieCoping: 'demande de l’aide, avance par étapes', peurEvitementMouvements: 's’accroupir, croiser les jambes, par peur de la luxation', flexibilitePsy: 'moyenne' }, ['peurEvitement', 'anxiete']),
      blueBlackFlags: bleus(25),
      examClinique: {
        morpho: { rachis: 'lordose lombaire augmentée', mi: 'flessum de hanche droit, appui réduit à droite', corrigeable: 'oui', modifPosture: 'pareil' },
        observation: { amyotrophie: 'oui', amyotrophieLoc: 'fessiers et quadriceps droits, cuisse 45 cm contre 48 cm', autre: 'cicatrice antérieure de 9 cm sèche, ecchymose en voie de disparition, œdème modéré de la cuisse' },
        mobiliteHanche: { flexion: amp('115°', '80°', '120°', '90°'), abduction: amp('40°', '20°', '45°', '25°'), adduction: amp('25°', '10°', '30°', '15°'), extension: amp('10°', '-5°', '15°', '0°'), re: amp('40°', '20°', '45°', 'non forcée'), ri: amp('25°', '10°', '30°', '15°') },
        mobiliteLombaire: { flexion: perte('Min', 'aucun'), extension: perte('Mod', 'gêne lombaire basse'), glissementLatD: perte('Min', 'aucun'), glissementLatG: perte('Min', 'aucun'), inclinaisonD: perte('Min', 'aucun'), inclinaisonG: perte('Min', 'aucun'), rotationD: perte('Nulle', 'aucun'), rotationG: perte('Nulle', 'aucun') },
        mobAutres: { genoux: 'libres, arthrose peu symptomatique', chevilles: 'libres', autresZones: 'épaules et poignets permettent l’usage des cannes' },
        fonctionnel: { accroupissement: 'Impossible', accroupissementSympt: 'appréhension, flexion limitée', course: 'Impossible', courseSympt: 'sans objet à ce stade', sauts: 'Impossible', sautsSympt: 'sans objet à ce stade', autres: 'TUG 21 s avec deux cannes, lever de chaise 30 s : 6 avec les mains, marche 250 m' },
        modifSymp: { positionLomboPelvienne: 'rétroversion légère : marche plus confortable', positionMI: 'pied droit dans l’axe : douleur latérale moindre', activationAbducteurs: 'pression latérale contre un mur : bassin plus stable à l’appui', activationTransverse: 'sans effet', repartitionPoids: 'consigne « même bruit des deux pas » : boiterie réduite', diminutionRom: 'pas plus courts à droite : douleur 4 → 2/10', chaineOuverteFermee: 'appui bipodal mieux toléré que la jambe dans le vide', taping: 'non réalisé, cicatrice récente', chaussage: 'chaussures fermées à semelle souple, plus stables que les mules' },
      },
      forceMusculaire: {
        force: { ilioPsoas: gd('5/5', '3/5'), quadriceps: gd('5/5', '4/5'), ischios: gd('5/5', '4/5'), abducteurs: gd('4+/5', '3/5'), adducteurs: gd('5/5', '4-/5'), rotateursExt: gd('5/5', '3+/5'), rotateursInt: gd('5/5', '4-/5'), tricepsSural: gd('5/5', '4/5') },
        abdo: { transverse: 'contraction tenue 8 s', droitsAbdomen: '4/5', obliques: '4/5' }, autresForce: 'préhension 24 kg à droite, 21 kg à gauche', marqueursAvant: 'appui unipodal droit 2 s avec bascule du bassin', resultats: 'après 3 x 10 poussées latérales contre un mur : 5 s',
      },
      neurologique: { reflexes: 'présents et symétriques', force: 'pas de déficit d’origine nerveuse, releveurs du pied 5/5', sensibilite: 'zone endormie sur l’avant et le côté de la cuisse droite', babinski: 'négatif', troublesSensitifsNotes: 'territoire du nerf cutané latéral de la cuisse, 10 x 6 cm, fréquent après voie antérieure', reversibilite: 'sans objet', comportement: 'aucune position antalgique', palpationNerfs: 'sensible sous l’épine iliaque antéro-supérieure droite', nerfSousPression: 'non', nerfMalade: 'oui' },
      mecanosensibilite: { lasegue: t('-', '70° des deux côtés'), pkb: t('-', 'tension antérieure à droite'), slump: t('-', 'symétrique'), nerfCutaneLateralCuisse: t('+', 'fourmillements sur la face latérale de la cuisse'), leri: 'non réalisé, extension limitée' },
      testsSpecifiques: { clusterLaslett: JSON.stringify({ subtests: { distraction: '-', compression: '-', thighThrust: '-', sacralThrust: '-', gaenslen: '-' }, notes: 'réalisé sans contrainte sur la prothèse' }), ober: t('-', 'limité par la position'), thomas: t('+', 'flessum de 5° à droite'), faddir: 'non réalisé à droite (précaution), négatif à gauche', faber: 'non réalisé à droite (précaution), négatif à gauche', clusterSultive: 'non réalisé, sans intérêt après prothèse', heer: t('-', 'indolore'), abdHeer: t('+', 'douleur 3/10 et faiblesse à droite'), autres: 'Trendelenburg positif à droite' },
      scores: { autres: 'TUG 21 s, périmètre de marche 250 m' },
      contrat: { autoReeducation: 'oui', frequenceDuree: 'exercices quotidiens de 20 minutes pendant 12 semaines' },
      conseils: { recos: 'Marcher trois fois 10 minutes par jour plutôt qu’une longue sortie. Canne dans la main gauche quand une seule suffit. Siège haut et ferme, éviter le canapé bas pendant 6 semaines. Ne pas pivoter sur la jambe opérée. Appeler en cas de fièvre, d’écoulement de la cicatrice, de mollet dur et douloureux ou de douleur brutale à l’appui.' },
    },
  },
  milieu: {
    notes: 'Contrôle chirurgical fait à 6 semaines de l’opération : radiographie normale, précautions levées.',
    data: {
      troncCommun: {
        localisation: 'Réduite', evolutionGlobale: "S'améliore", douleurNocturne: { actuelle: 'non', initiale: 'oui' }, derouillage: { actuel: '5', initial: '15' },
        flags: { ...RIEN_DE_NOUVEAU, catastrophisme: 'En baisse', autoEfficacite: 'Fort', autoEfficaciteInitiale: 'Moyen' },
        suivi: { tolerance: 'Bonne', toleranceDetail: 'douleur latérale pendant trois jours après une trop longue visite de marché', observance: 'Fait régulièrement', observanceDetail: 'tient un carnet, son mari l’encourage', freins: [] },
      },
      moduleSpecifique: {
        mobilite: { Flexion: mob('80°', '102°', '+22°', 'aucun'), Abduction: mob('20°', '32°', '+12°', 'aucun'), Adduction: mob('10°', '20°', '+10°', 'aucun'), Extension: mob('-5°', '5°', '+10°', 'tension antérieure'), RE: mob('20°', '30°', '+10°', 'aucun'), RI: mob('10°', '18°', '+8°', 'aucun') },
        forceMusc: 'Abducteurs 3 → 4/5. Lever de chaise 30 s : 11 sans les mains, contre 6 avec.', modifSymptomes: 'Canne à gauche encore utile au-delà de 20 minutes.',
        testsSpec: 'Trendelenburg discret après 15 s. Thomas : extension à 5°. TUG 12 s sans canne.',
        forceCompareMI: { ilioPsoas: ia('3/5', '4/5'), quadriceps: ia('4/5', '4+/5'), ischios: ia('4/5', '5/5'), abducteurs: ia('3/5', '4/5'), adducteurs: ia('4-/5', '5/5'), rotateursExt: ia('3+/5', '4/5'), rotateursInt: ia('4-/5', '4+/5'), tricepsSural: ia('4/5', '4+/5') },
      },
      synthese: {
        bilanEvolution: 'Marche sans canne à la maison, dort à l’étage. Boiterie légère à la fatigue.',
        validationObjectifs: 'Partiellement atteints', nouveauxObjectifs: ['Appui unipodal droit 20 s, bassin horizontal', 'Marcher 1 h à l’extérieur', 'Se relever du sol seule'],
        ajustementPlan: 'Une séance par semaine.', nouvellesPriorites: 'Moyen fessier en charge, équilibre, endurance de marche, passage au sol.', nouveauxExercices: 'Montée de marche, abduction debout avec élastique, appui unipodal.',
      },
    },
  },
  fin: {
    notes: 'A rapporté des tomates du jardin à l’équipe.',
    data: {
      motif: 'Objectifs atteints', motifDetails: 'marche, escalier et jardinage repris',
      tests: { faber: t('-', 'indolore, un peu plus raide qu’à gauche'), faddir: t('-', 'indolore'), ober: t('-', 'symétrique'), thomas: t('-', 'extension à 10°'), abdHeer: t('-', 'indolore'), heer: t('-', 'indolore') },
      resumePEC: '12 séances en 12 semaines. Rééducation de la marche et mobilité les trois premières semaines, renforcement des abducteurs et des extenseurs en charge, équilibre unipodal, puis passages au sol et gestes du jardinage.',
      resultatsObtenus: 'Oxford Hip Score de 18 à 43/48. TUG de 21 à 8 s. Lever de chaise 30 s : 15 contre 6. Abducteurs de 3 à 4+/5. Appui unipodal droit 24 s. Flexion 115°, extension 10°. Marche 1 h sans canne.',
      facteursLimitants: 'Petite zone endormie persistante sur la cuisse, sans gêne. Fatigue au-delà d’une heure debout.',
      autoExercices: 'Montée de marche 3 x 10, abduction avec élastique 3 x 15 et appui unipodal 5 x 30 s, trois fois par semaine. Marche quotidienne et reprise de l’aquagym.',
      precautions: 'S’agenouiller sur la jambe droite, se relever avec un appui. Fractionner le jardinage par tranches de 30 minutes. Consulter en cas de douleur nouvelle de l’aine ou de fièvre prolongée.',
      suiviUlterieur: false, suiviDetails: 'contrôle chirurgical déjà prévu à un an', infoMedecin: 'Récupération fonctionnelle conforme. Hypoesthésie résiduelle de la face latérale de cuisse, en diminution.',
    },
  },
  seances: [
    { j: 3, eva: '5', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Marche trois fois par jour dans le couloir. Peur de se tourner dans le lit.', faits: ['Rééducation de la marche', 'Mobilisation', 'Éducation thérapeutique'], dosage: 'Marche deux cannes 6 x 20 m, flexion active aidée 3 x 10', mesures: [['Flexion', '84°'], ['TUG', '20 s']], suite: ['Essai avec une canne'], plan: 'Montrer les retournements avec un coussin entre les genoux.', exos: [fessiers, marche] },
    { j: 7, eva: '4', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Se retourne seule avec le coussin. Nuits plus longues.', faits: ['Rééducation de la marche', 'Renforcement'], dosage: 'Marche une canne 6 x 20 m, lever de chaise haute 3 x 8', mesures: [['Flexion', '88°'], ['Extension', '-3°'], ['TUG', '17 s']], suite: ['Escalier'], plan: 'Une canne à la maison.', exos: [fessiers, marche, lever] },
    { j: 11, eva: '4', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Une canne à la maison, deux dehors.', faits: ['Escalier', 'Renforcement'], dosage: 'Escalier 3 x 7 marches avec rampe, abduction debout 3 x 10', mesures: [['Flexion', '92°'], ['Abducteurs (MRC)', '3+/5']], suite: ['Dormir à l’étage'], plan: 'Monter avec la jambe gauche d’abord.', exos: [fessiers, marche, lever, abduction] },
    { j: 17, eva: '3', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'A retrouvé son lit à l’étage.', faits: ['Renforcement', 'Rééducation de la marche'], dosage: 'Lever de chaise 45 cm 3 x 10, marche arrière et latérale 4 x 10 m', mesures: [['TUG', '14 s'], ['Extension', '0°']], suite: ['Marche sans canne'], plan: 'Sans canne dans la maison dès demain.', exos: [marche, lever, abduction] },
    { j: 23, eva: '4', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Partiellement toléré', toleranceDetail: 'douleur latérale 4/10 en appui unipodal, exercice retiré', note: `Deux heures debout au marché le ${c(20)}, hanche douloureuse sur le côté depuis.`, faits: ['Adaptation de charge', 'Mobilisation', 'Éducation thérapeutique'], dosage: 'Abduction isométrique allongée 5 x 30 s, vélo 10 min', mesures: [['Flexion', '98°'], ['Appui unipodal droit', '6 s']], suite: ['Reprendre les appuis'], plan: 'Canne dehors encore deux semaines. Mollets et cicatrice contrôlés, rien d’anormal.', exos: [marche, lever, fessiers] },
    { j: 28, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Douleur latérale passée. Chirurgien content, plus de précaution.', faits: ['Renforcement', 'Équilibre'], dosage: 'Montée de marche 15 cm 3 x 8, appui unipodal 5 x 10 s', mesures: [['Appui unipodal droit', '10 s'], ['Lever de chaise 30 s', '11']], suite: ['Bilan intermédiaire'], plan: 'Canne seulement pour les longues sorties.', exos: [marche, lever, abduction, marchePied] },
    { j: 38, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: '30 minutes de marche sans canne, boite un peu à la fin.', faits: ['Renforcement', 'Équilibre'], dosage: 'Montée de marche 18 cm 3 x 10, pas latéraux élastique 4 x 8 m', mesures: [['Appui unipodal droit', '13 s'], ['Flexion', '106°']], suite: ['Terrain irrégulier'], plan: 'Élastique remis pour la maison.', exos: [marche, abduction, marchePied, equilibre] },
    { j: 45, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Enfile sa chaussette droite sans outil.', faits: ['Renforcement', 'Marche en extérieur'], dosage: 'Marche sur herbe et pente 15 min, lever de chaise avec 4 kg 3 x 10', mesures: [['TUG', '10 s'], ['Lever de chaise 30 s', '12']], suite: ['Escalier sans rampe'], plan: 'Alterner les pieds dans l’escalier à la maison.', exos: [marche, abduction, marchePied, equilibre] },
    { j: 52, eva: '1', evolution: 'Amélioré', observance: 'Irrégulièrement', tolerance: 'Bien toléré', note: 'A gardé ses petits-enfants quatre jours, peu d’exercices mais beaucoup d’escaliers.', faits: ['Escalier', 'Équilibre'], dosage: 'Escalier sans rampe 4 x 14 marches, appui unipodal avec lancer de ballon 5 x 15 s', mesures: [['Appui unipodal droit', '17 s'], ['Abducteurs (MRC)', '4/5']], suite: ['Passage au sol'], plan: 'Apprendre à se relever du sol.', exos: [marche, marchePied, equilibre] },
    { j: 59, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Inquiète à l’idée de s’agenouiller, rassurée après le premier essai.', faits: ['Travail fonctionnel', 'Renforcement'], dosage: 'Passage debout-genoux-sol 6 répétitions avec chaise, pont fessier 3 x 12', mesures: [['Relever du sol', 'avec une chaise'], ['Flexion', '112°']], suite: ['Gestes du jardinage'], plan: 'Coussin de jardin et appui stable.', exos: [marchePied, abduction, equilibre] },
    { j: 70, eva: '1', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: '30 minutes de jardin, fatiguée mais pas douloureuse.', faits: ['Travail fonctionnel', 'Renforcement'], dosage: 'Port d’arrosoir 5 kg 6 x 15 m, fente avant 3 x 8', mesures: [['Lever de chaise 30 s', '14'], ['Appui unipodal droit', '21 s']], suite: ['Programme d’entretien'], plan: 'Espacer de dix jours.', exos: [marchePied, abduction, equilibre] },
    { j: 80, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Une heure de jardin et une heure de marche dans la même journée.', faits: ['Renforcement', 'Éducation thérapeutique'], dosage: 'Programme d’entretien complet, 1 passage', mesures: [['TUG', '8 s'], ['Relever du sol', 'seule, une main']], suite: ['Bilan de sortie'], plan: 'Fiche d’entretien remise, aquagym autorisée.', exos: [marchePied, abduction, equilibre, marche] },
  ],
})
