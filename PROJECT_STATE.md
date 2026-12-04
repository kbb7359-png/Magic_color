# État du projet

Version applicative **1.0.0**. Dépôt `kbb7359-png/Magic_color`, branche de développement `codex/magic-color-v1`, branche de publication `main`.

## Contenu et fonctionnalités

- 50 œuvres dans dix catégories, cinq par catégorie, dix pour chaque difficulté.
- 3 310 zones visibles et résolues en simulation. Les nombres de zones par difficulté sont 18, 32, 55, 91 et 135.
- Moteur SVG, gestes, indices, effets, quatre ambiances musicales, sauvegarde IndexedDB, galerie, PNG, économie et 30 succès.
- Manifeste, icônes iOS et Android, installation guidée, cache hors connexion et mises à jour proposées après contrôle des ressources.
- 20 dessins ouverts au départ. Chaque première victoire ouvre au plus une nouvelle illustration. Les pièces ne sont jamais nécessaires au déblocage.

## Décisions techniques

- Application statique sans dépendance d’exécution. Le code JavaScript natif, les illustrations SVG et la synthèse Web Audio restent légers et faciles à réhéberger.
- Les fichiers de sauvegarde JSON utilisent le schéma versionné 1. IndexedDB conserve une copie précédente pour la récupération.
- Un ancien cache reste disponible pour les pages ouvertes dans cette version. Le cache est nommé à partir de l’empreinte des fichiers et vérifié avant activation.
- GitHub Pages utilise la casse `/Magic_color/`. La compilation et le routage supportent également le sous-chemin en minuscules.

## Vérification et déploiement

Consulte [TEST_REPORT.md](TEST_REPORT.md) pour les résultats et le lien de publication. Les 50 œuvres et l’économie sont couvertes par [le rapport de validation](docs/validation-niveaux.md). La source Pages de type GitHub Actions est activée.

## Prochaine étape

Vérifier Safari et l’icône installée sur un iPhone physique, puis étendre l’atlas à 100 compositions selon [la feuille de route](ROADMAP.md).
