# Vérification sur simulateur iPhone

Le workflow `iPhone` ajoute l'app à l'écran d'accueil depuis Safari, dans un vrai
simulateur iOS, l'ouvre par son icône et photographie les écrans principaux.
Playwright ne voit ni la barre d'état ni les zones de sécurité : tout changement
de l'ossature de la page se contrôle ici. Captures : artefact `captures`.

Deux icônes sont testées : `Neuve` (balises actuelles) et `Ancienne` (barre
d'état translucide, comme les icônes posées avant décembre 2026).
