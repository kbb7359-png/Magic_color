# Rapport de tests

## Validation du contenu

- 50 illustrations, 3 310 géométries visibles, 50 résolutions à 100 % et accès à toute la bibliothèque confirmé.
- Test économique avec le solde remis à zéro avant chaque dessin. L’indice gratuit reste utilisable à chaque étape.
- La [validation détaillée](docs/validation-niveaux.md) consigne les rayons et les nombres de zones.

## Vérification locale

- 5 tests unitaires Node.js réussis.
- Compilation de production réussie. La syntaxe, les icônes, le manifeste et les 171 ressources hors connexion sont vérifiés sous les deux casses du chemin Pages.
- 15 scénarios Playwright réussis. Profils testés sous Chromium en 360 × 780, puis sous WebKit en 375 × 667 et 430 × 932. Ces profils utilisent des tailles de fenêtre représentatives.
- Le serveur d’origine a été coupé pour vérifier les 50 fichiers de niveau, leurs 100 miniatures, la reprise du jeu et la conservation de la sauvegarde après activation d’un nouveau Service Worker. Chromium a aussi été basculé en mode hors connexion par Playwright.
- Les premiers essais ont corrigé un défaut de passage entre les données du catalogue et le moteur, une annonce prématurée du cache et des sélecteurs de tests. L’émulation hors connexion de Playwright WebKit sur Windows renvoyait une erreur interne. La coupure du serveur permet de vérifier le cache sur ce moteur.
- Onze captures réelles sont produites par profil. Les rapports et captures de l’intégration continue sont joints aux exécutions Actions.

## Essais sur appareils

- L’installation depuis Safari, l’ouverture depuis l’icône, la feuille de partage native, le stockage iOS après une longue période et les gestes système nécessitent un appareil physique.
- Aucune mesure de cadence d’images ou de consommation énergétique sur appareil physique.

## Déploiement

La source GitHub Pages de type GitHub Actions est activée. Le workflow `deploy.yml` valide les ressources publiques avant de confirmer l’adresse.

Le premier workflow de compilation a validé le code et l’économie, puis a échoué à l’installation de Playwright. Le runner `ubuntu-latest` utilisait Ubuntu 26.04, que la version épinglée de Playwright ne prend pas en charge. La configuration cible Ubuntu 24.04.

La publication a réussi le 4 décembre 2026 pour la compilation `a0ca19391fe38658`. L’accueil, le manifeste, le Service Worker, le catalogue, l’icône iOS et la planche ont répondu en HTTP 200. Un essai Chromium sur l’adresse HTTPS a rempli une zone par toucher, coupé la connexion et retrouvé le dessin à 6 % après rechargement. [Site public](https://kbb7359-png.github.io/Magic_color/)

- [Validation du contenu sur main](https://github.com/kbb7359-png/Magic_color/actions/runs/47410896672)
- [Compilation et tests](https://github.com/kbb7359-png/Magic_color/actions/runs/47410896342)
- [Déploiement GitHub Pages](https://github.com/kbb7359-png/Magic_color/actions/runs/47412783692)
- [Rapports et captures du déploiement](https://github.com/kbb7359-png/Magic_color/actions/runs/47412783692/artifacts/15882902180)
- [Archive et journal de production](https://github.com/kbb7359-png/Magic_color/actions/runs/47412783692/artifacts/15883296668)
