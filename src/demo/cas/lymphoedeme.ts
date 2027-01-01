import { computeIMC, computeKuhnkeVolume, type CircoSet } from '../../components/bilans/drainageLymphatique/dlmTypes'
import { exo, RIEN_DE_NOUVEAU, type ConstruireCas } from '../kit'

const autoDrainage = exo({ nom: 'Auto-drainage', categorie: 'Drainage · Membre supérieur gauche', series: '1', reps: '15 min', repos: '-', freq: '1x par jour', desc: 'Respirations amples, pressions douces au creux de l’aisselle droite et du pli de l’aine gauche, puis du bras vers l’épaule.' })
const pompe = exo({ nom: 'Mouvements de pompe sous contention', categorie: 'Décongestion · Membre supérieur gauche', series: '3', reps: '15 répétitions', repos: '30 sec', freq: '2x par jour', desc: 'Bras surélevé avec bandage ou manchon : ouvrir et fermer la main, plier le poignet, puis le coude.' })
const epaule = exo({ nom: 'Élévation du bras au bâton', categorie: 'Mobilité · Épaule gauche', series: '3', reps: '10 répétitions', repos: '30 sec', freq: '1x par jour', desc: 'Allongée, bâton tenu à deux mains, monter les bras jusqu’à l’étirement sans douleur.' })
const force = exo({ nom: 'Tirage et flexion de coude avec haltère', categorie: 'Renforcement · Membres supérieurs', series: '3', reps: '12 répétitions', repos: '60 sec', freq: '3x par semaine', desc: 'Manchon porté. Commencer à 1 kg, augmenter de 0,5 kg par semaine si le bras n’est pas plus lourd le lendemain.' })
const soins = exo({ nom: 'Soin de la peau', categorie: 'Auto-soin · Membre supérieur gauche', series: '1', reps: '5 min', repos: '-', freq: '1x par jour', desc: 'Crème hydratante le soir, regarder la main et l’avant-bras, désinfecter la moindre plaie.' })

const NIVEAUX = ['0', '4', '8', '12', '16', '20', '24', '28', '32', '36']
const DROIT = ['16', '17.5', '19.8', '22.4', '24', '25', '26.2', '27.6', '29', '30.2']
const GAUCHE = {
  initial: ['16.8', '19', '22.2', '25.2', '27', '27.6', '28.4', '29.6', '30.8', '31.6'],
  milieu: ['16.3', '18.1', '20.8', '23.7', '25.4', '26.2', '27.2', '28.5', '29.8', '30.8'],
  fin: ['16.2', '17.9', '20.5', '23.2', '24.9', '25.8', '26.9', '28.2', '29.5', '30.6'],
}
const REPERES: Record<string, string> = { '0': 'poignet', '12': 'milieu de l’avant-bras', '24': 'pli du coude', '36': 'milieu du bras' }

const serie = (gauche: string[]): CircoSet => ({
  repere: 'Processus styloïde radial',
  niveaux: NIVEAUX.map((niveau, i) => ({ niveau, perimetreD: DROIT[i], perimetreG: gauche[i], note: REPERES[niveau] ?? '' })),
})
const mesurer = (gauche: string[]) => {
  const set = serie(gauche)
  const droite = Math.round(computeKuhnkeVolume(set, 'D')), g = Math.round(computeKuhnkeVolume(set, 'G'))
  return { set, droite, gauche: g, ecart: g - droite, pct: (((g - droite) / droite) * 100).toFixed(1).replace('.', ',') }
}

export const lymphoedeme: ConstruireCas = ({ d, c, ne }) => {
  const debut = mesurer(GAUCHE.initial), milieu = mesurer(GAUCHE.milieu), fin = mesurer(GAUCHE.fin)
  return {
    nom: 'FAURE', prenom: 'Sylviane', naissance: ne(58, 7, 30), sexe: 'feminin',
    bilanType: 'drainage-lymphatique', zone: 'Drainage Lymphatique', pathologie: 'Lymphœdème du bras gauche après cancer du sein', finiIlYa: 8,
    jours: { initial: 0, milieu: 28, fin: 91 },
    evn: { pire: ['4', '2', '1'], mieux: ['1', '0', '0'], moy: ['3', '1', '0'] },
    scores: {},
    psfs: [
      ['Porter un sac de courses du bras gauche', ['2', '5', '8'], 'évite depuis l’opération'],
      ['Enfiler ses vestes habituelles', ['2', '7', '9'], 'manche gauche trop serrée'],
      ['Coudre pendant une heure', ['4', '7', '9'], 'lourdeur de la main en fin de journée'],
    ],
    objectifs: [
      { titre: 'Réduire l’écart de volume', cible: 'moins de 10 % entre les deux bras', j: 28, statut: 'Atteint', commentaire: `${fin.pct} % au bilan final` },
      { titre: 'Être autonome', cible: 'manchon, auto-drainage et auto-bandage de nuit', j: 56, statut: 'Atteint', commentaire: 'gestes vérifiés en séance' },
      { titre: 'Reprendre la natation', cible: 'une fois par semaine', j: 91, statut: 'Atteint', commentaire: 'trois séances faites, bras stable' },
    ],
    prescriptions: [{ j: -7, nbSeances: 20, prescripteur: 'Dr Roche, oncologue' }],
    dessin: [{ x: 438, y: 385, rx: 22, ry: 50, angle: -10 }, { x: 412, y: 290, rx: 20, ry: 50, angle: -6, couleur: '#f59e0b' }],
    initial: {
      diagnosticPhysio: 'Lymphœdème secondaire du membre supérieur gauche, stade II précoce, après chirurgie du sein avec curage axillaire et radiothérapie.',
      notes: 'Très soucieuse de ne pas « abîmer » son bras. Porte une alliance devenue serrée, retirée en séance. Accord de l’oncologue joint à la prescription, surveillance oncologique à jour.',
      hypotheses: [
        { texte: 'Lymphœdème secondaire au curage axillaire', statut: 'retenue', faits: [
          { texte: `Écart de volume de ${debut.pct} %, Stemmer positif à la main gauche`, source: 'Mesures et examen', sens: 'pour' },
          { texte: 'Curage de 14 ganglions et radiothérapie axillaire', source: 'Anamnèse', sens: 'pour' }] },
        { texte: 'Récidive ou thrombose veineuse', statut: 'ecartee', faits: [
          { texte: 'Installation progressive, écho-doppler normal, contrôle oncologique récent sans particularité', source: 'Courrier médical', sens: 'contre' }] },
        { texte: 'La raideur d’épaule gêne le drainage', statut: 'ouverte', faits: [
          { texte: 'Élévation à 140°, cordes axillaires palpables', source: 'Examen', sens: 'pour' },
          { texte: 'Mesurer de nouveau au bilan intermédiaire', source: 'Examen', sens: 'verifier' }] },
      ],
      conclusion: 'Phase intensive de 3 semaines avec drainage et bandages, puis manchon de classe 2 et autonomie. Consulter le jour même en cas de bras rouge, chaud et fébrile.',
      data: {
        infosGenerales: { profession: 'Couturière à domicile', sport: 'Natation avant la maladie, marche trois fois par semaine', famille: 'Sœur traitée pour un cancer du sein', chirurgie: 'Tumorectomie gauche et curage axillaire il y a 16 mois', notes: 'Droitière. Mariée, deux enfants adultes. Ostéopénie liée à l’hormonothérapie.' },
        oedemeTypes: ['lymphoedeme'], cote: 'G', regions: ['brasG', 'avantBrasG', 'mainG'],
        bodyChartAnnotations: 'Gonflement maximal à l’avant-bras, main concernée le soir.', notesComplementaires: 'Alliance retirée. Prise de sang et tension à droite.',
        contreIndications: { thromboseAigue: 'non', insuffisanceCardiaqueDecompensee: 'non', infectionAigue: 'non', cancerActifNonTraite: 'non', hypotensionSevere: 'non', arythmie: 'non', insuffisanceRenaleSevere: 'non', trombopeniePlaquettes: 'non', asthmesevere: 'non', hypothyroidieSevere: 'non', grossesseT1: 'non', plaiesCutaneesOuvertes: 'non', mycoseActive: 'non', douleurInexpliquee: 'non', prescriptionMedicale: 'oui', prescriptionDate: d(-7), notesMedecin: 'Accord de l’oncologue pour drainage manuel et contention.', decision: 'priseEnCharge', motifDecision: 'Aucune contre-indication retrouvée, rémission et écho-doppler normal.' },
        anamnese: {
          ageApparition: '57 ans', delaiDepuisApparition: '4 mois', evolutionDecrite: 'progressive', facteursAggravants: 'début après un été chaud et un vol de 4 h ; chaleur, bras pendant, couture plus d’une heure', facteursAmeliorants: 'bras surélevé, repos de la nuit', douleurEvn: '4', lourdeur: 'oui', tension: 'oui', paresthesies: 'oui', pruritus: 'non', cellulites: 'non', cellulitesEpisodes: '0', ulceres: 'non', ulceresLocalisation: 'aucun',
          atcdChirurgicaux: 'tumorectomie gauche et curage axillaire il y a 16 mois', curageGanglionnaire: 'oui', curageDetail: '14 ganglions retirés, 2 atteints', radiotherapie: 'oui', radiotherapieZones: 'sein gauche, creux axillaire et région sus-claviculaire, 25 séances', cancer: 'oui', cancerType: 'carcinome canalaire infiltrant du sein gauche', cancerStatut: 'rémission, surveillance semestrielle', chimioActuelle: 'non',
          insuffisanceVeineuse: 'non', insuffisanceCardiaque: 'non', insuffisanceRenale: 'non', diabete: 'non', obesite: 'non', imc: computeIMC('70', '165'), thromboseATCD: 'non', filariose: 'non', voyageEndemique: 'non', atcdFamiliauxLymphoedeme: 'non', atcdFamiliauxLipoedeme: 'non',
          traitementsActuels: 'anastrozole, vitamine D', traitementsHormones: 'oui', diuretiques: 'non', professionDebout: 'non', activitePhysique: 'marche 30 min trois fois par semaine', alimentationContexte: 'équilibrée, poids stable depuis un an', vetementsContention: 'non', vetementsContentionDetail: 'aucun manchon à ce jour',
          plaintePatient: 'bras lourd et gonflé le soir, vestes trop serrées', retentissementQdV: 'évite les manches courtes, a réduit ses commandes de couture', attentes: 'réduire le volume et savoir quoi faire seule',
        },
        examenClinique: {
          asymetrie: 'oui', asymetrieDetail: 'bras gauche plus volumineux, surtout à l’avant-bras, relief des veines effacé', posture: 'épaule gauche enroulée vers l’avant, bras gardé contre le corps', troublesTrophiques: 'peau sèche à l’avant-bras, aucune plaie', couleurPeau: 'normale, pas de rougeur', temperatureLocale: 'normale', varices: 'non', varicesDetail: 'aucune', cicatrices: 'cicatrices du sein et de l’aisselle souples, légère adhérence axillaire',
          godetGrade: '2', godetLocalisation: 'face postérieure de l’avant-bras gauche', fibrose: 'oui', fibroseLocalisation: 'début d’induration au tiers moyen de l’avant-bras', consistance: 'mixte', douleurPalpation: 'oui', douleurPalpationLocalisation: 'cordes axillaires gauches, 3/10', stemmer: 'positif', stemmerLocalisation: '2e et 3e doigts de la main gauche', poulsPedieux: 'normal', signeHomans: 'negatif',
          amplitudesArticulaires: 'Épaule gauche : flexion 140°, abduction 125°, rotation externe 60°. Droite : 170°, 170°, 80°. Coude, poignet et doigts complets.', notesExamen: `Écho-doppler veineux du ${d(-15)} : pas de thrombose. Mammographie du ${d(-40)} sans anomalie suspecte. Pouls radial présent des deux côtés. Force de préhension 20 kg à gauche, 26 kg à droite.`,
        },
        mesures: { poids: '70', taille: '165', imc: computeIMC('70', '165'), perimetreOmbilical: '86', perimetreHanche: '102', rapportTH: '0.84', circoMS: debut.set, circoMI: { repere: '', niveaux: [] }, bioImpedance: { appareil: '', lDexScore: '', date: '', note: 'non réalisée, appareil non disponible' }, volumeMSDcm3: String(debut.droite), volumeMSGcm3: String(debut.gauche), volumeMIDcm3: '', volumeMIGcm3: '', ecartVolumiqueMS: `${debut.ecart} cm³ (${debut.pct} %)`, ecartVolumiqueMI: '', notesMesures: 'Mesures prises en fin de matinée, bras posé à 45°. Main gauche 20,2 cm contre 19 cm à droite.' },
        stadeISL: 'IIa', stadeLipo: '', typeLipoDistribution: '', ceap: '',
        icf: { fonctionsCorps: 'œdème du bras gauche, lourdeur, épaule limitée', structuresCorps: 'réseau lymphatique axillaire gauche', activitesLimitees: 'porter, coudre longtemps, lever le bras, s’habiller', participationRestreinte: 'moins de commandes de couture, natation arrêtée', facteursEnvironnementaux: 'mari aidant, atelier à domicile, pièce chaude l’été', facteursPersonnels: 'très impliquée, inquiète d’une récidive', echelleEffortFonctionnel: '5' },
        dxDifferentiel: {
          lymphoedeme: { hypothese: 'lymphœdème secondaire', argumentsPour: 'curage et radiothérapie, Stemmer positif, main atteinte', argumentsContre: 'aucun', retenu: 'oui' },
          lipoedeme: { hypothese: 'lipœdème', argumentsPour: 'aucun', argumentsContre: 'atteinte d’un seul côté, main gonflée', retenu: 'non' },
          phleboedeme: { hypothese: 'œdème veineux', argumentsPour: 'chambre implantable ancienne, retirée', argumentsContre: 'écho-doppler normal, pas de circulation collatérale', retenu: 'non' },
          autres: [], conclusionDx: 'Lymphœdème secondaire du membre supérieur gauche, stade IIa.',
        },
        plan: {
          phase1Active: 'oui', phase1FrequenceHebdo: '3', phase1Duree: '3 semaines', phase1Composantes: { dlm: true, bandesPeu: true, soinsPeau: true, exercicesDecongestifs: true, education: true, pressotherapie: false, bandagesNuit: true }, phase1Objectifs: 'Ramener l’écart de volume sous 10 %, assouplir l’avant-bras.',
          phase2Active: 'oui', phase2Composantes: { contention: true, autoDLM: true, exercices: true, suivi: true, autobandage: true }, phase2FrequenceSuivi: 'une fois par semaine pendant 1 mois, puis toutes les 3 semaines', phase2Objectifs: 'Maintenir le volume avec le manchon, reprendre la natation.',
          lipoSpecifique: { nutritionConseil: false, activitePhysique: true, psyAccompagnement: false, chirurgieLiposuccionEnvisagee: 'non' }, phleboSpecifique: { contentionMedicaleDegre: '', avisAngiologique: 'non', elevation: false, activeMobilisation: false },
          educationAutosoinsItems: 'soin de la peau, auto-drainage, auto-bandage de nuit, pose et entretien du manchon', signesAlerte: 'bras rouge, chaud, douloureux ou fièvre ; gonflement brutal ; fourmillements permanents de la main', prochaineConsultation: d(1), notesPlan: 'Manchon sur mesure de classe 2 à commander à la fin de la phase intensive.',
        },
        photos: [],
        contrat: { autoReeducation: 'oui', frequenceDuree: 'bandage gardé 23 h sur 24 pendant 3 semaines, puis manchon chaque jour' },
        conseils: { recos: 'Le bras peut et doit bouger : la charge progressive n’aggrave pas le lymphœdème. Hydrater la peau chaque soir, porter des gants pour jardiner et un dé pour coudre. Retirer le bandage en cas de fourmillements ou de doigts violets. Éviter la forte chaleur. Consulter le jour même si le bras devient rouge, chaud ou en cas de fièvre.', autres: 'Coordonnées de l’association de patients remises.' },
      },
    },
    milieu: {
      notes: 'Manchon et mitaine de classe 2 livrés et essayés ce jour.',
      data: {
        troncCommun: {
          localisation: 'Réduite', evolutionGlobale: "S'améliore", douleurNocturne: { actuelle: 'non', initiale: 'non' }, derouillage: { actuel: '0', initial: '0' },
          flags: { ...RIEN_DE_NOUVEAU, catastrophisme: 'En baisse', autoEfficacite: 'Moyen', autoEfficaciteInitiale: 'Faible' },
          suivi: { tolerance: 'Bonne', toleranceDetail: 'une irritation de la peau au pli du coude, réglée par un jersey plus épais', observance: 'Fait régulièrement', observanceDetail: 'bandage gardé jour et nuit sauf une journée', freins: ['Douleur'] },
        },
        moduleSpecifique: {
          testsSpec: 'Stemmer douteux au 2e doigt. Godet grade 1 à l’avant-bras.', forceMusc: 'Préhension gauche 20 → 22 kg.', morpho: 'Relief des veines de la main de nouveau visible. Avant-bras souple, petite zone ferme au tiers moyen.',
          oedeme: `Volume du bras gauche ${debut.gauche} → ${milieu.gauche} cm³, droit ${milieu.droite} cm³. Écart ${debut.pct} → ${milieu.pct} %. Avant-bras à 12 cm : 25,2 → 23,7 cm.`,
          modifSymptomes: 'Lourdeur absente le matin, légère le soir.', mouvementsRepetes: 'Épaule gauche : flexion 140 → 155°, abduction 125 → 145°.', neuroMecano: 'Fourmillements de la main disparus.',
        },
        synthese: {
          bilanEvolution: `Écart de volume ramené à ${milieu.pct} %. Fin de la phase intensive.`, validationObjectifs: 'Partiellement atteints', nouveauxObjectifs: ['Porter le manchon tous les jours', 'Auto-bandage de nuit sans aide', 'Lever le bras à 165°'],
          ajustementPlan: 'Passage en phase d’entretien : une séance par semaine puis toutes les 3 semaines.', nouvellesPriorites: 'Autonomie, renforcement progressif, épaule.', nouveauxExercices: 'Renforcement à 1 kg avec manchon, auto-drainage quotidien.',
        },
      },
    },
    fin: {
      notes: 'Accepte de témoigner auprès d’une patiente qui commence les bandages.',
      data: {
        motif: 'Objectifs atteints', motifDetails: 'volume stable depuis 8 semaines et patiente autonome', scores: [], tests: {},
        resumePEC: '15 séances en 13 semaines. Phase intensive de 3 semaines avec drainage manuel, bandages peu élastiques et exercices, puis manchon de classe 2, apprentissage de l’auto-drainage et de l’auto-bandage, récupération de l’épaule et renforcement progressif.',
        resultatsObtenus: `Écart de volume de ${debut.pct} à ${fin.pct} % (${debut.ecart} à ${fin.ecart} cm³). Volume du bras gauche ${debut.gauche} → ${fin.gauche} cm³. Épaule : flexion 168°, abduction 165°. Préhension 25 kg contre 26 kg. Stemmer négatif. Aucun épisode infectieux.`,
        facteursLimitants: 'Affection chronique : le manchon reste nécessaire. Gonflement léger les jours de forte chaleur.',
        autoExercices: 'Manchon chaque jour, auto-drainage 15 minutes, soin de la peau le soir, auto-bandage de nuit si le bras est lourd. Renforcement à 3 kg trois fois par semaine. Natation une fois par semaine.',
        precautions: 'Renouveler le manchon tous les 6 mois. Le porter en avion et pour les charges. Consulter le jour même si le bras devient rouge, chaud ou en cas de fièvre.',
        suiviUlterieur: true, suiviDetails: 'mesures du bras tous les 3 mois la première année', infoMedecin: 'Lymphœdème stabilisé sous manchon de classe 2. Ordonnance de renouvellement du manchon à prévoir dans 3 mois.',
      },
    },
    seances: [
      { j: 2, eva: '4', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Premier bandage gardé toute la nuit, un peu gênée pour dormir.', faits: ['Drainage lymphatique manuel', 'Bandage peu élastique', 'Soin de la peau'], dosage: 'Drainage 45 min, bandage main-aisselle 3 couches', mesures: [['Périmètre avant-bras 12 cm', '25 cm'], ['Signe du godet', '2+']], suite: ['Renouveler le bandage'], plan: 'Retirer en cas de fourmillements.', exos: [pompe, soins] },
      { j: 4, eva: '3', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Bras plus léger dès le matin.', faits: ['Drainage lymphatique manuel', 'Bandage peu élastique', 'Exercices sous bandage'], dosage: 'Drainage 45 min, exercices 15 min', mesures: [['Périmètre avant-bras 12 cm', '24,7 cm']], suite: ['Travailler l’épaule'], plan: 'Garder le bandage tout le week-end.', exos: [pompe, soins] },
      { j: 7, eva: '3', evolution: 'Stable', observance: 'Irrégulièrement', tolerance: 'Partiellement toléré', toleranceDetail: 'rougeur de frottement au pli du coude, sans chaleur ni fièvre', note: `A retiré le bandage dimanche ${c(6)} à cause d’une irritation.`, faits: ['Drainage lymphatique manuel', 'Bandage peu élastique', 'Éducation thérapeutique'], dosage: 'Drainage 40 min, jersey doublé au pli du coude', mesures: [['Périmètre avant-bras 12 cm', '24,8 cm'], ['Température de la peau', 'normale']], suite: ['Surveiller la peau'], plan: 'Signes d’infection revus ensemble.', exos: [pompe, soins] },
      { j: 9, eva: '3', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Irritation presque partie. Plus de fourmillements dans la main.', faits: ['Drainage lymphatique manuel', 'Mobilisation de l’épaule', 'Bandage peu élastique'], dosage: 'Drainage 40 min, mobilisation de l’épaule 10 min', mesures: [['Périmètre avant-bras 12 cm', '24,4 cm'], ['Flexion épaule', '145°']], suite: ['Étirer les cordes axillaires'], plan: 'Ajouter l’exercice au bâton.', exos: [pompe, epaule, soins] },
      { j: 11, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'A cousu une heure bandée, avec des pauses.', faits: ['Drainage lymphatique manuel', 'Travail des cordes axillaires', 'Bandage peu élastique'], dosage: 'Drainage 40 min, étirement doux 6 x 30 s', mesures: [['Périmètre avant-bras 12 cm', '24,2 cm'], ['Signe du godet', '1+']], suite: ['Apprendre l’auto-drainage'], plan: 'Son mari assistera au prochain bandage.', exos: [pompe, epaule, soins] },
      { j: 14, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Son mari a appris à poser les bandes.', faits: ['Drainage lymphatique manuel', 'Auto-drainage', 'Bandage peu élastique'], dosage: 'Drainage 30 min, apprentissage 15 min', mesures: [['Périmètre avant-bras 12 cm', '24 cm']], suite: ['Mesures pour le manchon'], plan: 'Un bandage fait à la maison avant la prochaine séance.', exos: [autoDrainage, pompe, epaule, soins] },
      { j: 16, eva: '2', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Bandage fait à deux, bien tenu.', faits: ['Drainage lymphatique manuel', 'Auto-bandage', 'Exercices sous bandage'], dosage: 'Drainage 30 min, auto-bandage supervisé', mesures: [['Périmètre avant-bras 12 cm', '23,9 cm'], ['Flexion épaule', '150°']], suite: ['Prise de mesures'], plan: 'Rendez-vous pris avec l’orthopédiste.', exos: [autoDrainage, pompe, epaule, soins] },
      { j: 21, eva: '2', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Volume stable sur une semaine. Mesures du manchon faites.', faits: ['Drainage lymphatique manuel', 'Bandage peu élastique'], dosage: 'Drainage 30 min, bandage complet', mesures: [['Périmètre avant-bras 12 cm', '23,7 cm']], suite: ['Essai du manchon'], plan: 'Bandage jusqu’à la livraison du manchon.', exos: [autoDrainage, pompe, epaule, soins] },
      { j: 35, eva: '2', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Manchon porté 12 h par jour. Mitaine gênante pour coudre.', faits: ['Auto-drainage', 'Renforcement', 'Éducation thérapeutique'], dosage: 'Tirage et flexion de coude 1 kg 3 x 12 avec manchon', mesures: [['Périmètre avant-bras 12 cm', '23,7 cm'], ['Flexion épaule', '158°']], suite: ['Augmenter la charge'], plan: 'Mitaine retirée pendant la couture, remise ensuite.', exos: [autoDrainage, epaule, force, soins] },
      { j: 42, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'A porté un sac de 2 kg sans conséquence.', faits: ['Renforcement', 'Mobilisation de l’épaule'], dosage: 'Renforcement 1,5 kg 3 x 12, mobilisation 10 min', mesures: [['Périmètre avant-bras 12 cm', '23,5 cm'], ['Force de préhension', '23 kg']], suite: ['Passer à 2 kg'], plan: 'Noter la lourdeur du lendemain.', exos: [autoDrainage, epaule, force, soins] },
      { j: 49, eva: '2', evolution: 'Aggravé', observance: 'Irrégulièrement', tolerance: 'Bien toléré', note: `Mariage et forte chaleur le ${c(47)}, manchon non porté. Bras plus lourd deux jours.`, faits: ['Drainage lymphatique manuel', 'Auto-bandage', 'Éducation thérapeutique'], dosage: 'Drainage 30 min, auto-bandage de nuit pendant 3 nuits', mesures: [['Périmètre avant-bras 12 cm', '24,2 cm'], ['Température de la peau', 'normale']], suite: ['Contrôler dans une semaine'], plan: 'Plan écrit pour les jours de chaleur.', exos: [autoDrainage, pompe, soins] },
      { j: 56, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Bras revenu à la normale en trois nuits de bandage. Rassurée de savoir réagir.', faits: ['Renforcement', 'Auto-drainage'], dosage: 'Renforcement 2 kg 3 x 12', mesures: [['Périmètre avant-bras 12 cm', '23,4 cm'], ['Flexion épaule', '165°']], suite: ['Espacer les séances'], plan: 'Prochaine séance dans deux semaines.', exos: [autoDrainage, epaule, force, soins] },
      { j: 70, eva: '1', evolution: 'Amélioré', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Première séance de piscine, 20 minutes. Bras léger en sortant.', faits: ['Renforcement', 'Éducation thérapeutique'], dosage: 'Renforcement 2,5 kg 3 x 12, tirage élastique 3 x 15', mesures: [['Périmètre avant-bras 12 cm', '23,3 cm'], ['Force de préhension', '24 kg']], suite: ['Nager 30 minutes'], plan: 'Remettre le manchon après la douche, peau bien sèche.', exos: [autoDrainage, force, soins] },
      { j: 84, eva: '1', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Trois séances de piscine faites. Remet toutes ses vestes.', faits: ['Renforcement', 'Auto-bandage'], dosage: 'Renforcement 3 kg 3 x 12, auto-bandage contrôlé', mesures: [['Périmètre avant-bras 12 cm', '23,2 cm'], ['Flexion épaule', '168°']], suite: ['Bilan de sortie'], plan: 'Vérifier l’état du manchon.', exos: [autoDrainage, force, soins] },
      { j: 88, eva: '1', evolution: 'Stable', observance: 'Fait régulièrement', tolerance: 'Bien toléré', note: 'Récite elle-même les signes qui doivent faire consulter.', faits: ['Éducation thérapeutique', 'Renforcement'], dosage: 'Programme d’entretien complet, 1 passage', mesures: [['Périmètre avant-bras 12 cm', '23,2 cm'], ['Force de préhension', '25 kg']], suite: ['Bilan de sortie'], plan: 'Calendrier de suivi remis.', exos: [autoDrainage, force, soins] },
    ],
  }
}
