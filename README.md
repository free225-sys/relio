# RELIO

Application mobile de gestion de budget personnel, une application **Relais IT**.

## Référence

Le document « RELIO — Revue fonctionnelle et plan de développement » fait foi :
routes, règles métier, décisions et plan en lots
(https://claude.ai/artifact/BecqGrHjzdoCK5wH41k46K, accès privé).
Le prototype de référence est « Relais IT mobile app » (Claude Design).

Les documents de `docs/` (septembre 2026) restent la référence technique pour le
schéma Supabase, les règles d'intégrité et la stratégie hors ligne, sauf là où le
document de revue les contredit. Le journal du projet est `docs/PROJECT_LOG.md`.

## Socle technique

- Expo SDK 58, React Native 0.88, TypeScript strict
- Expo Router : navigation par fichiers dans `src/app`
- Supabase Auth, PostgreSQL et RLS (`supabase/migrations`)
- Expo Build (EAS) : APK de test et publication Google Play
- Identifiant Android : `com.relaisit.relio` (validé le 6 décembre 2026)

## Invariants

- Le FCFA (XOF) est la devise par défaut ; les montants sont des entiers.
- Un transfert n'est ni un revenu ni une dépense.
- Les soldes des comptes sont calculés, jamais saisis à la main.
- Les paiements récurrents ne créent une transaction qu'après confirmation.
- Les données de chaque utilisateur sont protégées par RLS.
- Aucune clé secrète Supabase dans l'appli.

## Démarrer

```bash
npm install
cp .env.example .env.local   # URL et clé publique du projet Supabase de test
npm start                    # puis « a » pour Android, ou scanner le QR code
```

Contrôles avant chaque commit : `npm run check` (types, lint, tests).

## Organisation

```
src/
  app/            routes Expo Router (un fichier = un écran)
    (auth)/       accès : démarrage, connexion, inscription, verrouillage…
    (tabs)/       les 4 onglets ; le bouton + ouvre la feuille /add
  components/     composants partagés (texte, bouton, barre d'onglets…)
  navigation/     catalogue des 39 routes (routes.ts)
  theme/          couleurs, typographie, catégories et comptes par défaut
  lib/            formatage des montants, client Supabase
  __tests__/      tests Jest
supabase/         migrations, données initiales, tests d'intégrité et RLS
docs/             fondation technique, contrats, journal du projet
```

`src/navigation/routes.ts` liste les 39 routes du plan avec leur lot. Tant qu'un écran
n'est pas développé, il affiche un écran provisoire qui décrit son rôle et mène aux
écrans qu'il ouvre. Le test `routes.test.ts` vérifie que chaque route a son fichier
et qu'elle est accessible depuis le démarrage.

## Branches

- `main` : version publiable ; `develop` : intégration.
- Chaque lot sur une branche `feat/<lot>-<nom>`, fusionnée dans `develop` par demande de fusion.

## Builds Android

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview      # APK à installer
npx eas-cli@latest build --platform android --profile production   # pour Google Play
```

Les variables `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` sont
à déclarer dans les environnements `preview` et `production` du projet Expo.

## Points à confirmer

- Icône provisoire reprise du prototype (R + coin citron), en attendant le choix final.
- Les gris de texte du prototype ont été foncés pour un contraste d'au moins 4,5:1.
