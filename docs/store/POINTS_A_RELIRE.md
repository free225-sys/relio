# RELIO — points à relire avant publication

État au 2026-12-25. **Aucun texte n'est validé juridiquement.** Pages proposées (non publiées) :
[PR relaisit n° 3](https://github.com/free225-sys/relaisit/pull/3).

## Décisions de Relais IT ou du juriste

1. ~~Délais~~ : réponse et suppression par e-mail sous 30 jours maximum (décidé par Relais IT le 2026-12-25). À respecter dans les faits.
2. E-mails échangés avec les utilisateurs : conservés 12 mois après le dernier échange (choisi par Relais IT le 2026-12-27) ; **à confirmer par le juriste**.
3. Accès à la base de production : une seule personne chez Relais IT (déclaré le 2026-12-27). À vérifier dans Supabase, page Team de l'organisation, et à mettre à jour si cela change.
4. Fondements juridiques, formalités ARTCI, hébergement hors de Côte d'Ivoire, contrats avec Supabase et Hostinger.
5. Sauvegardes et journaux Supabase : contenu et durée, à lire dans le tableau de bord et le contrat.
6. Données de connexion (adresse IP, appareil) du service d'authentification : liste et durée à confirmer.
7. Conditions d'utilisation : relecture. L'appli annonce 18 ans et plus sans vérifier l'âge.
8. Soutien facultatif par Google Play (ajouté le 2026-12-30) : traitement comptable et fiscal des sommes reçues, droit de rétractation et remboursement, mention à ajouter aux pages du site.

## Écarts entre l'appli et ses textes actuels

| Constat dans le code | Conséquence |
|---|---|
| Supprimer une **transaction** seule : corrigé le 2026-12-27 (branche `fix/ecarts-confidentialite`). Montant, date, libellé, commerçant et note sont effacés ; un marqueur avec le type, le compte et la catégorie reste jusqu'à la suppression du compte, pour prévenir les autres appareils | Textes du site à ajuster (PR n° 3) |
| Supprimer seul un compte, un budget, un objectif, un versement, un récurrent ou une catégorie pose seulement `deleted_at` ; le contenu reste sur le serveur jusqu'à la suppression du compte | Absent des textes de l'appli |
| « Vous seul puissiez les lire » (`settings/privacy.tsx`, `legal.tsx`) | Corrigé le 2026-12-27 : l'appli dit qu'une seule personne chez Relais IT peut techniquement accéder à la base |
| L'export CSV du cache : corrigé le 2026-12-27. Effacé avant un nouvel export, à la déconnexion, à la suppression du compte, au lancement et au retour dans l'appli 10 minutes après le partage | Textes du site à ajuster (PR n° 3) ; à vérifier sur Android |
| Hostinger achemine les e-mails de codes | Cité dans l'appli depuis le 2026-12-27 |
| L'export ne couvre que les transactions | Ne pas annoncer un export complet |
| La base SQLite locale n'est pas chiffrée par l'appli (espace privé d'Android) | Ne pas annoncer de chiffrement local |

## Parcours de suppression vérifié

Aperçu web de l'appli, serveur factice, données fictives : le mot SUPPRIMER est exigé ; en cas de panne du
serveur, le compte et la session sont gardés ; en cas de succès, `delete_my_account` est appelé, la session,
le PIN et la biométrie sont effacés, et aucune donnée locale ne réapparaît à la reconnexion.
Fonction serveur vérifiée sur relio-prod le 2026-12-25. Reste à refaire sur un téléphone Android.

## Captures

`assets/store/captures-test/` : 6 captures de 1 080 × 2 160, données inventées, sans marque de Mobile Money.
Elles viennent de l'aperçu web : **à refaire sur Android** pour la fiche.
Défauts vus puis corrigés le 2026-12-27 : dates tronquées sous le graphique d'Analyse ; « Dépassé » affiché à
exactement 100 % du budget. Les captures 03 et 04 montrent encore l'ancien affichage.
