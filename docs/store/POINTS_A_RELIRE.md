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

## Écarts entre l'appli et ses textes actuels

| Constat dans le code | Conséquence |
|---|---|
| Supprimer un élément seul pose `deleted_at` ; la ligne reste sur le serveur jusqu'à la suppression du compte | Absent des textes de l'appli |
| « Protégées pour que vous seul puissiez les lire » (`settings/privacy.tsx`, `legal.tsx`) | Inexact : un administrateur de la base peut techniquement y accéder |
| L'export CSV est écrit dans le cache et n'est effacé ni à la déconnexion ni à la suppression du compte (`settings/export.tsx`) | « Effacées de ce téléphone » est inexact ; correction de code conseillée |
| Hostinger achemine les e-mails de codes | Prestataire absent des textes de l'appli |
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
Défauts vus : dates tronquées sous le graphique d'Analyse ; « Dépassé » affiché à exactement 100 % du budget.
