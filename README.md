# Magic Color

Magic Color est un atelier de coloriage par numéros pour iPhone, Android et ordinateur. La version 1.0.0 contient 50 compositions vectorielles originales et 3 310 zones réparties entre dix univers et cinq difficultés.

- [Jouer à Magic Color](https://kbb7359-png.github.io/Magic_color/)
- [Installation sur iPhone et Android](docs/installation.md)
- [Planche des illustrations](https://kbb7359-png.github.io/Magic_color/planche.html)
- [Validation des 50 niveaux](docs/validation-niveaux.md)
- [État du projet](PROJECT_STATE.md)
- [Rapport de tests](TEST_REPORT.md)

## Utiliser le jeu

Ouvre un dessin, sélectionne un numéro dans la palette, puis touche les zones portant le même numéro. Pince ou touche deux fois le dessin pour zoomer. L’indice gratuit recentre le dessin et entoure la zone. L’indice de 10 pièces zoome directement dessus. Tes œuvres restent sur ton appareil et peuvent être exportées en PNG.

Vingt illustrations sont accessibles dès le départ. Chaque première victoire débloque la suivante jusqu’à l’ouverture complète de la bibliothèque. Les récompenses d’un dessin restent acquises si tu recommences ce dessin.

## Développer

Node.js 24 est utilisé en intégration continue. L’application fonctionne avec des modules JavaScript natifs et des ressources statiques. Les dépendances npm servent aux tests.

```sh
npm ci
npm run art
npm run validate
npm run build
npm run check
npm test
npx playwright install chromium webkit
npm run test:e2e
```

`npm start` sert la compilation sur `http://127.0.0.1:4173/magic_color/`. `MAGIC_PREFIX=/Magic_color/` reproduit le chemin public en respectant la casse du dépôt. `dist/` peut être hébergé tel quel sous HTTPS. Le manifeste, les routes et les ressources sont relatives à la racine d’hébergement.

## Architecture

- `art/` contient les compositions et la construction des bordures. La génération produit les niveaux JSON et les aperçus SVG dans `public/`.
- `src/core/` contient les règles de progression, l’économie et la validation de sauvegarde.
- `src/game/` rend les zones SVG, arbitre les gestes et exporte les œuvres en PNG.
- `src/storage/` conserve la sauvegarde courante et la précédente dans une transaction IndexedDB.
- `src/audio/` synthétise la musique et les sons en Web Audio à partir de compositions intégrées.
- `src/pwa/` gère les états du cache, l’installation et la mise à jour. La compilation calcule une empreinte et un identifiant par version.

## Publier

Dans **Settings → Pages**, la source attendue est **GitHub Actions**. Le [workflow de déploiement](.github/workflows/deploy.yml) compile et publie depuis `main` après validation du contenu et réussite des tests. La publication peut aussi être lancée manuellement depuis `main`.

Le dossier compilé, le journal, les rapports et les captures sont joints aux exécutions Actions. L’archive `Magic-Color-v1.0.0.zip` peut être extraite et servie depuis n’importe quel hébergement statique HTTPS.
