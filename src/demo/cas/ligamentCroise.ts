import { amp, bleus, exo, gd, ia, jaunes, mob, perte, RIEN_DE_NOUVEAU, rouges, t, type ConstruireCas } from '../kit'

const quadri = exo({ nom: 'Contraction du quadriceps genou tendu', categorie: 'Renforcement · Quadriceps gauche', series: '5', reps: '10 répétitions de 5 sec', repos: '30 sec', freq: '4x par jour', desc: 'Jambe allongée, écraser une serviette sous le genou et décoller le talon.' })
const extensionPassive = exo({ nom: 'Extension passive talon surélevé', categorie: 'Mobilité · Genou gauche', series: '3', reps: '5 min', repos: '-', freq: '3x par jour', desc: 'Talon posé sur un coussin, genou dans le vide, laisser descendre sans forcer.' })
const squat = exo({ nom: 'Squat sur chaise', categorie: 'Renforcement · Quadriceps', series: '3', reps: '12 répétitions', repos: '60 sec', freq: '1 jour sur 2', desc: 'Descendre en 3 secondes jusqu’à effleurer la chaise, poids réparti sur les deux pieds.' })
const fente = exo({ nom: 'Fente arrière avec haltères', categorie: 'Renforcement · Quadriceps gauche', series: '4', reps: '8 répétitions', repos: '90 sec', freq: '3x par semaine', desc: 'Jambe gauche devant, reculer la droite, garder le genou au-dessus du pied.' })
const ischios = exo({ nom: 'Pont fessier pieds surélevés', categorie: 'Renforcement · Ischio-jambiers', series: '3', reps: '10 répétitions', repos: '60 sec', freq: '3x par semaine', desc: 'Talons sur une chaise, décoller le bassin, descendre en 4 secondes.' })
const velo = exo({ nom: 'Vélo d’appartement', categorie: 'Endurance · Général', series: '1', reps: '25 min', repos: '-', freq: '3x par semaine', desc: 'Selle haute, résistance légère, cadence de 80 tours par minute.' })
const sauts = exo({ nom: 'Sauts et réceptions sur deux jambes', categorie: 'Pliométrie · Membres inférieurs', series: '4', reps: '6 répétitions', repos: '2 min', freq: '2x par semaine', desc: 'Sauter en avant, réception silencieuse, genoux dans l’axe, tenir 2 secondes.' })

export const ligamentCroise: ConstruireCas = ({ d, ne }) => ({
  nom: 'NGUYEN', prenom: 'Hugo', naissance: ne(23, 1, 17), sexe: 'masculin',
  bilanType: 'genou', zone: 'Genou Gauche', pathologie: 'Ligamentoplastie du LCA gauche', finiIlYa: 4,
  jours: { initial: 1, milieu: 50, fin: 127 },
  evn: { pire: ['6', '3', '1'], mieux: ['1', '0', '0'], moy: ['3', '1', '0'] },
  scores: {
    koos: ['42', '66', '86'], fakps: ['38', '68', '91'], ikdc: ['34', '58', '82'], aclRsi: ['28', '47', '71'], sf36: ['48', '66', '84'], had: ['A:8 / D:7', 'A:6 / D:4', 'A:5 / D:2'], dn4: ['1', '1', '0'],
  },
  psfs: [
    ['Marcher sans béquilles', ['2', '9', '10'], 'deux cannes anglaises, appui complet autorisé'],
    ['Descendre les escaliers', ['1', '6', '10'], 'une marche à la fois'],
    ['Courir et changer de direction', ['0', '1', '6'], 'objectif de la saison prochaine'],
  ],
  objectifs: [
    { titre: 'Récupérer l’extension complète', cible: '0° en passif et en actif', j: 29, statut: 'Atteint', commentaire: 'acquise à la 5e semaine' },
    { titre: 'Courir', cible: '20 min en continu sans gonflement', j: 99, statut: 'Atteint', commentaire: '30 min en continu, genou sec le lendemain' },
    { titre: 'Retrouver la force du quadriceps', cible: '90 % du côté droit', j: 127, statut: 'Partiellement atteint', commentaire: '84 % à ce jour' },
    { titre: 'Reprendre le football', cible: 'retour à l’entraînement collectif, pas avant 9 mois', j: 260, statut: 'Partiellement atteint', commentaire: 'préparation physique seule, sans contact ni pivot libre' },
  ],
  prescriptions: [{ j: -10, nbSeances: 20, prescripteur: 'Dr Keller, chirurgien orthopédiste' }, { j: 70, nbSeances: 20, prescripteur: 'Dr Keller, chirurgien orthopédiste' }],
  dessin: [{ x: 322, y: 712, rx: 30, ry: 34 }, { x: 318, y: 655, rx: 24, ry: 18, couleur: '#2563eb' }],
  initial: {
    diagnosticPhysio: 'Suite de reconstruction du LCA gauche au tendon des ischio-jambiers, à 11 jours : épanchement modéré, déficit d’extension de 8° et inhibition du quadriceps.',
    notes: 'Étudiant, vit chez ses parents au rez-de-chaussée. Accompagné en voiture. Consigne du chirurgien : appui complet autorisé, attelle la nuit 3 semaines, pas de renforcement isolé des ischio-jambiers avant 6 semaines. Surveillance du mollet et de la cicatrice expliquée.',
    hypotheses: [
      { texte: 'Inhibition du quadriceps liée à l’épanchement', statut: 'retenue', faits: [
        { texte: 'Choc rotulien positif, périmètre +3 cm', source: 'Observation', sens: 'pour' },
        { texte: 'Retard d’extension active de 8°', source: 'Mobilité', sens: 'pour' }] },
      { texte: 'Phlébite', statut: 'ecartee', faits: [
        { texte: 'Mollet souple, indolore, même périmètre des deux côtés', source: 'Drapeaux rouges', sens: 'contre' }] },
      { texte: 'Peur de se blesser à nouveau', statut: 'ouverte', faits: [
        { texte: 'ACL-RSI à 28/100', source: 'Scores', sens: 'pour' },
        { texte: 'Refaire l’ACL-RSI à chaque bilan', source: 'Scores', sens: 'verifier' }] },
    ],
    conclusion: 'Priorités : extension complète, genou sec, réveil du quadriceps. Passage d’une phase à l’autre sur critères mesurés. Pas de retour au football avant 9 mois.',
    data: {
      infosGenerales: { profession: 'Étudiant en école de commerce', sport: 'Football en club, niveau régional, 3 entraînements par semaine', famille: 'Sœur opérée du LCA il y a 4 ans', chirurgie: `Reconstruction du LCA gauche au tendon des ischio-jambiers le ${d(-10)}, suture du ménisque interne non nécessaire`, notes: 'Pied de frappe : droit. Poste : milieu de terrain.' },
      douleur: { debutSymptomes: `entorse le ${d(-73)}, opération le ${d(-10)}`, facteurDeclenchant: 'changement de direction pied bloqué, sans contact', mecanismeLesionnel: 'valgus et rotation externe, craquement, gonflement dans l’heure', localisationInitiale: 'genou gauche en entier', localisationActuelle: 'face antérieure du genou et zone de prélèvement à la face médiale', douleurType: 'intermittente', situation: 'ameliore', douleurNocturne: 'oui', douleurNocturneType: 'mouvement', insomniante: 'non', derouillageMatinal: 'oui', derouillageTemps: '20 min', derouillageFrequence: 'toujours', mouvementsEmpirent: 'flexion au-delà de 80°, rester debout plus de 15 minutes', mouvementsSoulagent: 'jambe surélevée, glace' },
      redFlags: rouges('bas', { tttMedical: 'paracétamol 1 g trois fois par jour, enoxaparine 0,4 ml par jour jusqu’au 15e jour', antecedents: 'entorse de cheville droite il y a 3 ans', comorbidites: 'aucune', sommeilQuantite: '7 h', sommeilQualite: 'gêné par l’attelle', imageries: `IRM du ${d(-60)} : rupture complète du LCA, contusion du condyle latéral, ménisques intacts` }, { traumatismeRecent: 'oui', troublesMarche: 'oui', traumatismeRecent_detail: 'opération récente', troublesMarche_detail: 'deux cannes anglaises' }),
      yellowFlags: jaunes({ croyancesOrigine: 'pense que le terrain synthétique est en cause', croyancesTtt: 'confiance totale dans la rééducation', attentes: 'rejouer au football en club au même niveau', autoEfficacite: 'fort', strategieCoping: 'note ses exercices dans une application, très impatient', peurEvitementMouvements: 'pivot et réception sur la jambe gauche', flexibilitePsy: 'forte' }, ['peurEvitement', 'anxiete']),
      blueBlackFlags: bleus(35),
      examClinique: {
        morpho: { rachis: 'équilibré', mi: 'genu varum léger bilatéral, flessum antalgique à gauche', corrigeable: 'oui', modifPosture: 'pareil' },
        observation: { amyotrophie: 'oui', amyotrophieLoc: 'quadriceps gauche, 47 cm contre 50 cm à 15 cm au-dessus de la rotule', autre: 'cicatrices propres et sèches, hématome de la face médiale, périmètre du genou 41 cm contre 38 cm' },
        mobiliteGenou: { flexion: amp('75°', '140°', '82°', '145°'), extension: amp('-8°', '0°', '-3°', '+3°'), riTibiale: amp('non testée', '25°', 'non testée', '30°'), reTibiale: amp('non testée', '35°', 'non testée', '40°') },
        mobiliteHanche: { flexion: amp('115°', '120°', '120°', '125°'), abduction: amp('40°', '45°', '45°', '45°'), adduction: amp('25°', '25°', '30°', '30°'), extension: amp('10°', '15°', '15°', '20°'), re: amp('40°', '45°', '45°', '50°'), ri: amp('30°', '30°', '35°', '35°') },
        mobiliteLombaire: { flexion: perte('Nulle', 'aucun'), extension: perte('Nulle', 'aucun'), glissementLatD: perte('Nulle', 'aucun'), glissementLatG: perte('Nulle', 'aucun'), inclinaisonD: perte('Nulle', 'aucun'), inclinaisonG: perte('Nulle', 'aucun'), rotationD: perte('Nulle', 'aucun'), rotationG: perte('Nulle', 'aucun') },
        mobAutres: { chevilles: 'dorsiflexion droite un peu limitée, séquelle d’entorse : 9 cm contre 12 cm au mur', autresZones: 'rotule gauche mobile, glissement inférieur un peu freiné' },
        fonctionnel: { accroupissement: 'Impossible', accroupissementSympt: 'flexion insuffisante, tension antérieure', course: 'Impossible', courseSympt: 'contre-indiquée à ce stade', sauts: 'Impossible', sautsSympt: 'contre-indiqués à ce stade', autres: 'se lève d’une chaise en s’appuyant sur la jambe droite' },
      },
      forceMusculaire: {
        force: { ilioPsoas: gd('4/5', '5/5'), quadriceps: gd('3-/5, verrouillage incomplet', '5/5'), ischios: gd('non testé, prélèvement récent', '5/5'), abducteurs: gd('4/5', '5/5'), adducteurs: gd('4/5', '5/5'), rotateursExt: gd('4/5', '5/5'), rotateursInt: gd('4/5', '5/5'), tricepsSural: gd('4/5', '5/5'), tibialAnt: gd('5/5', '5/5') },
        abdo: { transverse: 'contraction tenue 10 s', droitsAbdomen: '5/5', obliques: '5/5' }, autresForce: 'élévation jambe tendue : retard d’extension de 8°', marqueursAvant: 'extension active à -8°', resultats: 'après 3 x 10 contractions avec électrostimulation : -5°',
      },
      testsLigamentaires: { lachman: t('-', 'arrêt ferme, 2 mm de différence'), tiroirAnt: 'non interprétable, flexion limitée', tiroirPost: t('-', 'pas de recul'), lcl: t('-', 'stable à 0 et 30°'), lcm: t('-', 'stable, sensible à l’insertion basse'), autres: 'pivot shift non réalisé, greffe récente' },
      neurologique: { reflexes: 'présents et symétriques', force: 'pas de déficit d’origine nerveuse', sensibilite: 'petite zone endormie en dessous et en dehors de la cicatrice', babinski: 'négatif', troublesSensitifsNotes: 'branche infra-patellaire du nerf saphène, 4 x 3 cm', reversibilite: 'sans objet', comportement: 'aucune position antalgique', palpationNerfs: 'nerf fibulaire indolore', nerfSousPression: 'non', nerfMalade: 'non' },
      mecanosensibilite: { lasegue: t('-', 'tension des ischio-jambiers à 70°'), pkb: 'non interprétable, flexion limitée', slump: t('-', 'symétrique'), nerfCutaneLateralCuisse: t('-', 'indolore') },
      testsSpecifiques: { thessaly: 'non réalisé, appui unipodal instable', renne: t('-', 'indolore'), noble: t('-', 'indolore'), vague: t('+', 'épanchement modéré, 2+'), hoffa: t('-', 'sensible sans douleur vive'), autres: 'mollet souple, périmètre 37 cm des deux côtés' },
      scores: { autres: 'Lysholm non pertinent à ce stade' },
      contrat: { autoReeducation: 'oui', frequenceDuree: '4 séances courtes par jour pendant 4 semaines, puis 3 entraînements par semaine' },
      conseils: { recos: 'Glace 15 minutes quatre fois par jour, jambe surélevée au repos. Ne jamais dormir avec un coussin sous le genou. Béquilles jusqu’à une marche sans boiterie. Pas de flexion contre résistance avant 6 semaines. Appeler aussitôt en cas de fièvre, de cicatrice rouge ou qui coule, de mollet dur et douloureux ou d’essoufflement.' },
    },
  },
  milieu: {
    notes: 'Revu par le chirurgien à 6 semaines : évolution conforme, renforcement des ischio-jambiers autorisé.',
    data: {
      troncCommun: {
        localisation: 'Réduite', evolutionGlobale: "S'améliore", douleurNocturne: { actuelle: 'non', initiale: 'oui' }, derouillage: { actuel: '5', initial: '20' },
        flags: { ...RIEN_DE_NOUVEAU, catastrophisme: 'Stable', autoEfficacite: 'Fort', autoEfficaciteInitiale: 'Fort' },
        suivi: { tolerance: 'Bonne', toleranceDetail: 'un gonflement de deux jours après avoir trop marché', observance: 'Fait régulièrement', observanceDetail: 'en fait parfois plus que prévu', freins: [] },
      },
      moduleSpecifique: {
        mobilite: { Flexion: mob('75°', '128°', '+53°', 'tension en fin de course'), Extension: mob('-8°', '0°', '+8°', 'aucun'), 'RI tibiale': mob('non testée', '22°', '-', 'aucun'), 'RE tibiale': mob('non testée', '32°', '-', 'aucun') },
        fonctionnel: 'Partiellement', forceMusc: 'Quadriceps au dynamomètre : 62 % du côté droit. Plus de retard d’extension.', modifSymptomes: 'Taping rotulien sans effet sur la gêne antérieure.',
        testsSpec: 'Lachman : arrêt ferme. Signe de la vague : trace. Périmètre du genou 38,5 cm contre 38 cm.',
        forceCompareMI: { ilioPsoas: ia('4/5', '5/5'), quadriceps: ia('3-/5', '4/5, 62 %'), ischios: ia('non testé', '4-/5'), abducteurs: ia('4/5', '4+/5'), adducteurs: ia('4/5', '5/5'), rotateursExt: ia('4/5', '5/5'), rotateursInt: ia('4/5', '5/5'), tricepsSural: ia('4/5', '4+/5'), tibialAnt: ia('5/5', '5/5') },
      },
      synthese: {
        bilanEvolution: 'Extension complète, genou presque sec, marche normale sans canne depuis la 4e semaine. Le quadriceps reste le frein principal.',
        validationObjectifs: 'Partiellement atteints', nouveauxObjectifs: ['Quadriceps à 75 % pour débuter la course', 'Squat unipodal à 60° sans valgus', '20 min de course sans gonflement'],
        ajustementPlan: 'Passage au renforcement lourd deux fois par semaine, dont une en salle.', nouvellesPriorites: 'Force du quadriceps, contrôle unipodal, réveil des ischio-jambiers.', nouveauxExercices: 'Presse unipodale, fente arrière, pont fessier pieds surélevés.',
      },
    },
  },
  fin: {
    notes: 'Seconde phase prévue avec le préparateur physique du club, compte rendu à lui transmettre avec l’accord du patient.',
    data: {
      motif: 'Autre', motifDetails: 'fin de la phase de rééducation au cabinet à 4 mois et demi, relais en réathlétisation',
      tests: { thessaly: t('-', 'indolore à 20°'), noble: t('-', 'indolore'), hoffa: t('-', 'indolore'), renne: t('-', 'indolore'), vague: t('-', 'genou sec'), lachman: t('-', 'arrêt ferme'), tiroirAnt: t('-', 'symétrique') },
      resumePEC: '16 séances en 18 semaines. Extension, drainage de l’épanchement et réveil du quadriceps au départ, renforcement lourd à partir de la 7e semaine, course fractionnée à partir de la 13e semaine, puis sauts et réceptions.',
      resultatsObtenus: 'Mobilité complète, 0-140°. Genou sec. KOOS de 42 à 86, IKDC de 34 à 82, ACL-RSI de 28 à 71. Quadriceps à 84 % et ischio-jambiers à 88 % du côté droit. Saut unipodal à 86 %. Court 30 minutes en continu.',
      facteursLimitants: 'Force et sauts encore sous le seuil de 90 %. Impatience du patient et pression du club pour une reprise plus rapide.',
      autoExercices: 'Salle deux fois par semaine : presse unipodale 4 x 6, fente arrière 4 x 8, leg curl 3 x 8. Course deux fois par semaine. Sauts et réceptions une fois par semaine.',
      precautions: 'Pas de match ni d’entraînement avec contact avant 9 mois et sans 90 % de symétrie en force et en sauts. Réduire la charge si le genou gonfle le lendemain.',
      suiviUlterieur: true, suiviDetails: 'tests de force et de sauts à 6 et à 9 mois', infoMedecin: 'Évolution conforme. Critères de retour au pivot non remplis à ce jour : quadriceps 84 %, saut unipodal 86 %. Tests à refaire avant toute décision de reprise.',
    },
  },
  seances: [
    { j: 3, eva: '5', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Exercices faits quatre fois par jour. Attelle supportée la nuit.', faits: ['Électrostimulation du quadriceps', 'Mobilisation de la rotule', 'Cryothérapie'], dosage: 'Stimulation 15 min, 10 s / 20 s, contraction volontaire associée', mesures: [['Extension', '-7°'], ['Flexion', '80°'], ['Périmètre', '41 cm']], suite: ['Extension passive'], plan: 'Appeler si le mollet durcit.', exos: [quadri, extensionPassive] },
    { j: 7, eva: '5', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Marche avec une seule canne à la maison.', faits: ['Électrostimulation du quadriceps', 'Rééducation de la marche', 'Mobilisation'], dosage: 'Stimulation 15 min, marche 4 x 20 m, flexion active aidée 3 x 15', mesures: [['Extension', '-5°'], ['Flexion', '90°'], ['Périmètre', '40,5 cm']], suite: ['Sevrage des cannes'], plan: 'Garder une canne dehors.', exos: [quadri, extensionPassive] },
    { j: 14, eva: '4', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Décolle la jambe tendue sans que le genou plie.', faits: ['Renforcement', 'Rééducation de la marche'], dosage: 'Mini-squat 0-45° 3 x 12, montées bipodales 3 x 15', mesures: [['Extension', '-2°'], ['Flexion', '102°'], ['Choc rotulien', '1+']], suite: ['Vélo sans résistance'], plan: 'Arrêt de l’attelle de nuit demain comme prévu.', exos: [quadri, extensionPassive, squat] },
    { j: 21, eva: '5', evolution: 'Aggravé', observance: 'Fait régulièrement', tolerance: 'Aggravation transitoire', toleranceDetail: 'genou gonflé en arrivant, dégonflé d’un centimètre après drainage et glace', note: 'A marché 9 km samedi dans un salon étudiant. Genou gonflé depuis.', faits: ['Drainage et cryothérapie', 'Éducation thérapeutique', 'Électrostimulation du quadriceps'], dosage: 'Compression et glace 20 min, stimulation 15 min, aucune charge', mesures: [['Périmètre', '40,5 cm'], ['Extension', '-2°'], ['Flexion', '100°']], suite: ['Reprendre la charge si le genou est sec'], plan: 'Pas plus de 6 000 pas par jour cette semaine.', exos: [quadri, extensionPassive] },
    { j: 28, eva: '3', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Extension complète pour la première fois. Plus de cannes depuis deux jours.', faits: ['Renforcement', 'Proprioception', 'Vélo'], dosage: 'Presse bipodale 60 kg 3 x 12, vélo 15 min, appui unipodal 5 x 30 s', mesures: [['Extension', '0°'], ['Flexion', '115°'], ['Périmètre', '39 cm']], suite: ['Presse unipodale légère'], plan: 'Vélo à la maison trois fois par semaine.', exos: [squat, extensionPassive, velo] },
    { j: 36, eva: '3', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Monte les escaliers normalement, descend encore lentement.', faits: ['Renforcement', 'Proprioception'], dosage: 'Presse bipodale 80 kg 4 x 10, step de 15 cm 3 x 10', mesures: [['Flexion', '122°'], ['Périmètre', '38,5 cm']], suite: ['Descente de marche contrôlée'], plan: 'Rendez-vous du chirurgien avant la prochaine séance.', exos: [squat, velo] },
    { j: 44, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Chirurgien satisfait, peut travailler les ischio-jambiers.', faits: ['Renforcement'], dosage: 'Presse unipodale 30 kg 4 x 8, pont fessier 3 x 12, squat gobelet 12 kg 3 x 10', mesures: [['Flexion', '126°'], ['Lachman', 'arrêt ferme']], suite: ['Mesure de force au dynamomètre'], plan: 'Bilan intermédiaire à la prochaine venue.', exos: [squat, ischios, velo] },
    { j: 58, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Inscrit en salle. Courbatures dans la cuisse, genou calme.', faits: ['Renforcement lourd'], dosage: 'Presse unipodale 45 kg 4 x 8, fente arrière 2 x 8 kg 3 x 8, leg curl 15 kg 3 x 10', mesures: [['Presse unipodale', '45 kg x 8'], ['Périmètre', '38 cm']], suite: ['Augmenter de 5 kg'], plan: 'Une séance au cabinet, une en salle.', exos: [fente, ischios, velo] },
    { j: 65, eva: '3', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Partiellement toléré', toleranceDetail: 'douleur sous la rotule 3/10 à la presse au-delà de 70° de flexion', note: 'Gêne devant le genou en descendant les escaliers depuis les fentes.', faits: ['Renforcement', 'Adaptation de charge'], dosage: 'Presse unipodale 45 kg 4 x 8 limitée à 60°, fente arrière sans charge 3 x 8', mesures: [['Squat unipodal', '45°, léger valgus']], suite: ['Retrouver l’amplitude complète'], plan: 'Réduire l’amplitude une semaine, garder la charge.', exos: [fente, ischios, velo] },
    { j: 72, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Gêne antérieure partie.', faits: ['Renforcement lourd', 'Proprioception'], dosage: 'Presse unipodale 55 kg 4 x 6, leg curl 20 kg 3 x 8, réception de marche 3 x 6', mesures: [['Quadriceps', '70 % du côté droit'], ['Squat unipodal', '55°, axe correct']], suite: ['Préparer la course'], plan: 'Course à partir de 75 %.', exos: [fente, ischios, velo] },
    { j: 79, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Demande tous les jours quand il pourra courir.', faits: ['Renforcement lourd', 'Éducation thérapeutique'], dosage: 'Presse unipodale 60 kg 4 x 6, sauts à la corde 5 x 30 s', mesures: [['Quadriceps', '76 % du côté droit'], ['Périmètre', '38 cm']], suite: ['Course fractionnée'], plan: 'Critères de course remplis, début la semaine prochaine.', exos: [fente, ischios, sauts] },
    { j: 86, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Premières minutes de course sur tapis. Très ému.', faits: ['Course fractionnée', 'Renforcement'], dosage: '8 x 1 min à 9 km/h, 1 min de marche', mesures: [['Course', '8 min au total'], ['Périmètre le lendemain', '38 cm']], suite: ['Allonger à 2 min'], plan: 'Un jour de repos entre deux courses.', exos: [fente, ischios, sauts] },
    { j: 94, eva: '2', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Un peu raide après la deuxième course de la semaine, faite sur route.', faits: ['Course fractionnée', 'Renforcement'], dosage: '6 x 3 min à 10 km/h, presse unipodale 65 kg 4 x 6', mesures: [['Course', '18 min au total'], ['Quadriceps', '79 % du côté droit']], suite: ['Course continue'], plan: 'Rester sur sol souple deux semaines.', exos: [fente, ischios, sauts] },
    { j: 101, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: '20 minutes en continu sans douleur ni gonflement.', faits: ['Pliométrie', 'Renforcement lourd'], dosage: 'Sauts bipodaux 4 x 6, réceptions unipodales 3 x 5, leg curl 25 kg 3 x 8', mesures: [['Hop test', '78 % du côté droit'], ['Squat unipodal', '70°, axe correct']], suite: ['Sauts unipodaux'], plan: 'Filmer les réceptions pour le retour visuel.', exos: [fente, ischios, sauts] },
    { j: 113, eva: '1', evolution: 'Amélioré', observance: 'Irrégulièrement', tolerance: 'Bien toléré', note: 'Période d’examens, une seule séance de salle par semaine.', faits: ['Pliométrie', 'Course avec changements d’allure'], dosage: 'Sauts unipodaux 4 x 5, accélérations 8 x 20 m à 70 %', mesures: [['Hop test', '82 % du côté droit'], ['Quadriceps', '82 % du côté droit']], suite: ['Virages larges'], plan: 'Reprendre deux séances de salle après les examens.', exos: [fente, ischios, sauts] },
    { j: 120, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Le club l’appelle pour un match amical. Accepte d’attendre les tests des 9 mois.', faits: ['Pliométrie', 'Éducation thérapeutique'], dosage: 'Sauts latéraux 4 x 6, slalom large 6 x 30 m', mesures: [['Hop test', '86 % du côté droit'], ['Course', '30 min en continu']], suite: ['Bilan de sortie'], plan: 'Expliquer par écrit les critères de reprise.', exos: [fente, ischios, sauts] },
  ],
})
