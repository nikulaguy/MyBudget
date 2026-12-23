# MyBudget

Gestion de budget mensuel, seul ou en ménage partagé, synchronisée entre appareils.

React, TypeScript, Vite, Tailwind CSS et Radix UI. Les comptes et les données passent par une fonction Supabase.

## Démarrer

```sh
npm install
cp .env.example .env.local
npm run dev
```

Renseigner dans `.env.local` l'adresse du projet Supabase et sa clé publique `anon`. Ne jamais utiliser la clé `service_role`.

## Vérifier

```sh
npm run typecheck
npm test
npm run e2e
```

Les parcours `e2e` tournent sur un serveur simulé avec des données fictives : aucun appel au vrai serveur. Ils contrôlent aussi l'accessibilité de chaque écran avec axe.

## Publier

Chaque ajout sur `main` publie le site sur GitHub Pages, après les vérifications. Réglages du dépôt :

- Settings > Pages > Source : GitHub Actions.
- Settings > Secrets and variables > Actions > Variables : `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.

## Organisation

| Dossier          | Contenu                                                  |
| ---------------- | -------------------------------------------------------- |
| `src/domain`     | Règles de calcul et fusion des données, sans interface   |
| `src/api`        | Appels au serveur et session                             |
| `src/sync`       | Sauvegarde, synchronisation et sauvegardes locales       |
| `src/features`   | Écrans                                                   |
| `src/components` | Composants d'interface partagés                          |
| `e2e`            | Parcours complets et accessibilité sur un serveur simulé |
