# Lot 7 — Publication sur Google Play

Décisions du 2026-12-07 : compte Google Play Relais IT **à créer** ; base de production
**relio-prod** (nouveau projet Supabase, Paris) ; icône : R à jambe en arc (choisi le 2026-12-31, `scripts/logo.js`) ;
politique de confidentialité publiée **sur relaisit.com**.

## État au 2026-12-07

- **Compte développeur Google Play** : compte Organisation « Relais IT » créé avec contact@relaisit.com,
  inscription payée, site validé (signalé le 2026-12-25). Ne pas créer de second compte ni de profil de paiement.
- **D-U-N-S** : demande déposée le 2026-12-02 via Dun & Bradstreet Afrique (dnbsame.com), procédure
  standard gratuite ; informations complémentaires envoyées le 2026-12-06. **Numéro attribué le 2026-12-18**, dossier clôturé
  (numéro conservé par Relais IT, non versionné ici).
  Ne pas déposer de seconde demande ; ne pas prendre l'option payante. À réception, vérifier que la
  raison sociale et l'adresse correspondent au RCCM avant de les saisir chez Google.

## Qui fait quoi

| # | Étape | Qui | État |
|---|---|---|---|
| 1 | Créer le compte développeur Google Play « Organisation » Relais IT avec contact@relaisit.com (25 $, vérification d'identité) | Wilkam | Compte créé et payé ; identité du représentant en examen chez Google, puis téléphones à valider. « Créer une application » encore désactivé |
| 2 | Créer le projet Supabase `relio-prod` (région Paris) ; saisir soi-même le mot de passe de la base | Wilkam | Créé le 2026-12-25 (organisation Supabase « ubani », Pro) |
| 3 | Appliquer les migrations 0001 → 0003 et `seed.sql` sur relio-prod ; réglages Auth (code à 6 chiffres, mot de passe ≥ 8, confirmation par e-mail) | Wilkam + Claude | Fait le 2026-12-25 |
| 4 | Brancher le serveur d'e-mails Relais IT (SMTP Hostinger) sur relio-prod ; mot de passe de la boîte saisi par Wilkam | Claude + Wilkam | Fait le 2026-12-25 |
| 5 | Renseigner l'URL et la clé publique de relio-prod dans `eas.json` (profil production) | Claude | Fait le 2026-12-25 |
| 6 | Mettre en ligne les pages confidentialité et suppression du compte sur relaisit.com/relio/ | Wilkam (site) | Projet prêt (dépôt relaisit, PR n° 3), non validé. Source du site récupérée d'Emergent (branche emergent-en-ligne) ; textes à relire |
| 7 | Faire relire conditions d'utilisation et politique de confidentialité par un juriste (loi 2013-450, ARTCI) | Relais IT | À faire |
| 8 | Créer la fiche RELIO dans la Play Console avec `docs/store/fiche-google-play.md`, l'icône et l'image de présentation (`assets/store/`) | Claude (navigateur) | Après 1 |
| 9 | Captures d'écran : 4 à 8 sur le téléphone (accueil, saisie, transactions, budgets, objectifs, analyse), avec des données de démonstration | Wilkam | À faire |
| 10 | Formulaires : sécurité des données (`docs/store/securite-des-donnees.md`), classification, public 18+, fonctionnalités financières | Claude (navigateur) | Après 1 |
| 11 | Compte de démonstration pour la revue Google sur relio-prod | Claude | Après 3 |
| 12 | Construire l'AAB de production : commit contenant `[aab]` (workflow « Version Google Play ») | Claude | Après 5 |
| 13 | Clé de compte de service Google pour `eas submit`, ou téléversement manuel de l'AAB dans la Play Console | Wilkam + Claude | Après 1 |
| 14 | Bêta fermée (test interne puis fermé) : 12 testeurs pendant 14 jours, exigé par Google pour les nouveaux comptes personnels ; à vérifier pour un compte Organisation | Wilkam (liste des testeurs) | Après 12 |
| 15 | Corrections issues de la bêta, puis publication en production | Claude | Après 14 |

## Garde-fous

- La clé `service_role` de Supabase ne va jamais dans le dépôt ni dans l'appli : seule la clé publique (publishable) est utilisée.
- La signature Android est gérée par EAS (clé d'upload) et par Google (Play App Signing).
- Le projet de test `relio-dev-lot02` reste branché sur les APK de test (profil preview).
