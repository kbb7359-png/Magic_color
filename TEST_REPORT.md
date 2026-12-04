# Rapport de tests

## Validation du contenu

- 50 illustrations, 3 310 géométries visibles, 50 résolutions à 100 % et accès à toute la bibliothèque confirmé.
- Test économique avec le solde remis à zéro avant chaque dessin. L’indice gratuit reste utilisable à chaque étape.
- La [validation détaillée](docs/validation-niveaux.md) consigne les rayons et les nombres de zones.

## Vérification locale

- 5 tests unitaires Node.js réussis.
- La syntaxe, les icônes, le manifeste et les 171 ressources hors connexion sont vérifiés après compilation.
- Les résultats Chromium et WebKit sont publiés avec les captures dans les artefacts du workflow.

## Essais sur appareils

- L’installation depuis Safari, l’ouverture depuis l’icône, la feuille de partage native, le stockage iOS après une longue période et les gestes système nécessitent un appareil physique.
- Aucune mesure de cadence d’images ou de consommation énergétique sur appareil physique.

## Déploiement

La source GitHub Pages de type GitHub Actions a été activée pour le dépôt privé. Le workflow `deploy.yml` valide les ressources publiques avant de confirmer l’adresse.
