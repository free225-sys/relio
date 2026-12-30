# Formulaire « Sécurité des données » — réponses pour RELIO

> Projet révisé le 2026-12-25 d'après le code, à relire (voir `POINTS_A_RELIRE.md`).

À reporter dans Play Console › Contenu de l'appli › Sécurité des données.

## Collecte et partage

- L'appli collecte-t-elle ou partage-t-elle des données ? **Oui (collecte), non (partage).**
- Toutes les données sont-elles chiffrées en transit ? **Oui** (HTTPS vers Supabase).
- Les utilisateurs peuvent-ils demander la suppression ? **Oui** — dans l'appli (Profil › Confidentialité) et par le lien web.

## Types de données collectées

| Catégorie Google | Donnée | Collectée | Partagée | Obligatoire | Finalité |
|---|---|---|---|---|---|
| Informations personnelles | Nom | Oui | Non | Oui | Fonctionnement de l'appli, gestion du compte |
| Informations personnelles | Adresse e-mail | Oui | Non | Oui | Gestion du compte (connexion, codes) |
| Informations financières | Autres informations financières (transactions, budgets, objectifs saisis) | Oui | Non | Oui | Fonctionnement de l'appli |
| Informations personnelles | Identifiant de compte (UUID) | Oui | Non | Oui | Gestion du compte, synchronisation |
| Activité dans l'appli | Autre contenu généré : libellés, commerçants, notes (**classement à confirmer**) | Oui | Non | Non | Fonctionnement de l'appli |
| Activité dans l'appli (navigation, recherches) | — | Non | — | — | — |
| Appareil / identifiants | — | Non | — | — | — |
| Localisation, contacts, photos, messages | — | Non | — | — | — |

Remarques :
- Aucune donnée n'est transmise à un tiers à des fins publicitaires ou analytiques. Supabase agit comme sous-traitant (hébergement), ce que Google ne compte pas comme un « partage ».
- Le service d'authentification enregistre des données de connexion (adresse IP, appareil) : déclaration à confirmer.
- Hostinger achemine les e-mails de codes, comme sous-traitant.
- Le code PIN et l'empreinte ne quittent jamais le téléphone.
- Les notifications sont calculées sur le téléphone ; aucun service de push n'est utilisé.
- Soutien facultatif (achats intégrés) : le paiement est traité par Google Play. L'appli ne voit pas le moyen de paiement
  et n'envoie rien sur l'achat aux serveurs de Relais IT ; « Historique des achats » : non collecté par l'appli
  (**réponse à confirmer** en remplissant le formulaire). Relais IT voit les commandes dans la Play Console.
