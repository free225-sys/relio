/**
 * Catalogue des 39 routes de RELIO, tel que fixé dans le document
 * « RELIO — Revue fonctionnelle et plan de développement ».
 *
 * Il sert à deux choses pendant le développement :
 * - afficher un écran provisoire pour chaque route pas encore développée ;
 * - vérifier par un test que chaque route a bien son fichier dans `src/app`.
 */

export type RouteGroup = 'acces' | 'onglets' | 'pages' | 'feuilles';
export type PrototypeStatus = 'pret' | 'partiel' | 'a_creer';
export type Lot = 1 | 2 | 3 | 4 | 5;

export type RouteLink = {
  /** Chemin à ouvrir. Les routes dynamiques utilisent l'identifiant `demo`. */
  href: string;
  label: string;
  /** Remplace l'écran courant au lieu de l'empiler (passage de l'accès à l'appli). */
  replace?: boolean;
  /** Action à exécuter avant la navigation. */
  action?: 'logout';
};

export type RouteSpec = {
  id: string;
  /** Chemin au format Expo Router, groupes compris. */
  file: string;
  /** Chemin vu par l'utilisateur. */
  path: string;
  title: string;
  group: RouteGroup;
  prototype: PrototypeStatus;
  lot: Lot;
  /** Ce que l'écran devra faire, en une phrase. */
  summary: string;
  links: RouteLink[];
};

export const ROUTES: RouteSpec[] = [
  // ── Accès ────────────────────────────────────────────────────────────────
  {
    id: 'splash', file: '(auth)/splash', path: '/splash', title: 'Démarrage', group: 'acces', prototype: 'pret', lot: 1,
    summary: 'Logo RELIO et chargement, puis présentation, connexion ou verrouillage selon la session.',
    links: [
      { href: '/onboarding', label: 'Première ouverture' },
      { href: '/lock', label: 'Session existante' },
    ],
  },
  {
    id: 'onboarding', file: '(auth)/onboarding', path: '/onboarding', title: 'Présentation', group: 'acces', prototype: 'partiel', lot: 1,
    summary: 'Trois étapes qui présentent RELIO, puis création de compte.',
    links: [
      { href: '/register', label: 'Commencer' },
      { href: '/login', label: "J'ai déjà un compte" },
    ],
  },
  {
    id: 'login', file: '(auth)/login', path: '/login', title: 'Connexion', group: 'acces', prototype: 'pret', lot: 1,
    summary: 'E-mail ou téléphone et mot de passe, avec les états erreur, hors ligne et bloqué.',
    links: [
      { href: '/biometric-setup', label: 'Se connecter' },
      { href: '/forgot', label: 'Mot de passe oublié ?' },
      { href: '/register', label: 'Créer un compte' },
    ],
  },
  {
    id: 'register', file: '(auth)/register', path: '/register', title: 'Inscription', group: 'acces', prototype: 'partiel', lot: 1,
    summary: 'Nom, e-mail, téléphone, mot de passe et acceptation des conditions.',
    links: [
      { href: '/verify', label: 'Créer mon compte' },
      { href: '/login', label: 'Se connecter' },
      { href: '/legal', label: 'Conditions d’utilisation' },
    ],
  },
  {
    id: 'verify', file: '(auth)/verify', path: '/verify', title: 'Vérification du compte', group: 'acces', prototype: 'a_creer', lot: 1,
    summary: 'Saisie du code reçu par SMS ou par e-mail, avec renvoi du code.',
    links: [{ href: '/biometric-setup', label: 'Valider le code' }],
  },
  {
    id: 'forgot', file: '(auth)/forgot/index', path: '/forgot', title: 'Mot de passe oublié', group: 'acces', prototype: 'pret', lot: 1,
    summary: 'E-mail ou téléphone pour recevoir les instructions de réinitialisation.',
    links: [{ href: '/forgot/sent', label: 'Continuer' }],
  },
  {
    id: 'forgot-sent', file: '(auth)/forgot/sent', path: '/forgot/sent', title: 'Instructions envoyées', group: 'acces', prototype: 'pret', lot: 1,
    summary: 'Confirmation de l’envoi, puis saisie du nouveau mot de passe.',
    links: [
      { href: '/reset-password', label: 'J’ai reçu le code' },
      { href: '/login', label: 'Retour à la connexion' },
    ],
  },
  {
    id: 'reset-password', file: '(auth)/reset-password', path: '/reset-password', title: 'Nouveau mot de passe', group: 'acces', prototype: 'a_creer', lot: 1,
    summary: 'Saisie et confirmation du nouveau mot de passe.',
    links: [{ href: '/login', label: 'Enregistrer' }],
  },
  {
    id: 'biometric-setup', file: '(auth)/biometric-setup', path: '/biometric-setup', title: 'Activation de la biométrie', group: 'acces', prototype: 'pret', lot: 1,
    summary: 'Proposition d’activer l’empreinte ou la reconnaissance faciale, ou un code PIN.',
    links: [
      { href: '/home', label: 'Activer', replace: true },
      { href: '/home', label: 'Plus tard', replace: true },
    ],
  },
  {
    id: 'lock', file: '(auth)/lock', path: '/lock', title: 'Verrouillage', group: 'acces', prototype: 'partiel', lot: 1,
    summary: 'Déverrouillage par biométrie ou code PIN ; montants masqués avant déverrouillage.',
    links: [
      { href: '/home', label: 'Déverrouiller', replace: true },
      { href: '/login', label: 'Utiliser mon mot de passe' },
    ],
  },

  // ── Onglets ──────────────────────────────────────────────────────────────
  {
    id: 'home', file: '(tabs)/home', path: '/home', title: 'Accueil', group: 'onglets', prototype: 'partiel', lot: 3,
    summary: 'Disponible, revenus et dépenses du mois, budget, répartition, conseil et dernières transactions.',
    links: [
      { href: '/notifications', label: 'Notifications' },
      { href: '/analytics', label: 'Voir l’analyse' },
      { href: '/budgets', label: 'Gérer le budget' },
      { href: '/budgets/edit', label: 'Créer un budget' },
      { href: '/accounts', label: 'Ajouter un compte' },
      { href: '/transactions', label: 'Tout voir' },
      { href: '/transactions/demo', label: 'Une transaction récente' },
    ],
  },
  {
    id: 'transactions', file: '(tabs)/transactions', path: '/transactions', title: 'Transactions', group: 'onglets', prototype: 'partiel', lot: 2,
    summary: 'Liste par jour, recherche, filtres et totaux du mois.',
    links: [
      { href: '/transactions/demo', label: 'Ouvrir une transaction' },
      { href: '/transactions/filters', label: 'Filtres avancés' },
    ],
  },
  {
    id: 'budgets', file: '(tabs)/budgets', path: '/budgets', title: 'Budgets', group: 'onglets', prototype: 'partiel', lot: 3,
    summary: 'Budget global et budgets par catégorie avec leur statut.',
    links: [{ href: '/budgets/edit', label: 'Créer ou modifier un budget' }],
  },
  {
    id: 'profile', file: '(tabs)/profile', path: '/profile', title: 'Profil', group: 'onglets', prototype: 'partiel', lot: 5,
    summary: 'Carte utilisateur, réglages, à propos et déconnexion.',
    links: [
      { href: '/settings/profile', label: 'Informations personnelles' },
      { href: '/accounts', label: 'Mes comptes et moyens de paiement' },
      { href: '/settings/security', label: 'Sécurité' },
      { href: '/biometric-setup', label: 'Connexion biométrique' },
      { href: '/notifications', label: 'Notifications' },
      { href: '/settings/categories', label: 'Catégories' },
      { href: '/recurring', label: 'Paiements récurrents' },
      { href: '/goals', label: 'Objectifs d’épargne' },
      { href: '/settings/appearance', label: 'Apparence' },
      { href: '/settings/export', label: 'Export des données' },
      { href: '/settings/privacy', label: 'Confidentialité' },
      { href: '/settings/help', label: 'Aide et support' },
      { href: '/legal', label: 'Conditions d’utilisation' },
      { href: '/login', label: 'Se déconnecter', replace: true, action: 'logout' },
    ],
  },
  {
    id: 'add', file: 'add/index', path: '/add', title: 'Ajouter', group: 'onglets', prototype: 'partiel', lot: 2,
    summary: 'Menu du bouton + : dépense, revenu ou transfert entre comptes.',
    links: [
      { href: '/add/expense', label: 'Ajouter une dépense', replace: true },
      { href: '/add/income', label: 'Ajouter un revenu', replace: true },
      { href: '/add/transfer', label: 'Transfert entre comptes', replace: true },
    ],
  },

  // ── Pages empilées ───────────────────────────────────────────────────────
  {
    id: 'transaction-detail', file: 'transactions/[id]/index', path: '/transactions/[id]', title: 'Détail d’une transaction', group: 'pages', prototype: 'partiel', lot: 2,
    summary: 'Montant, catégorie, compte, date, note ; modifier, dupliquer, supprimer, rendre récurrent.',
    links: [
      { href: '/transactions/demo/edit', label: 'Modifier' },
      { href: '/recurring/new', label: 'Créer une dépense récurrente' },
    ],
  },
  {
    id: 'transaction-edit', file: 'transactions/[id]/edit', path: '/transactions/[id]/edit', title: 'Modifier une transaction', group: 'pages', prototype: 'a_creer', lot: 2,
    summary: 'Même formulaire que la saisie, prérempli.',
    links: [],
  },
  {
    id: 'accounts', file: 'accounts/index', path: '/accounts', title: 'Mes comptes', group: 'pages', prototype: 'partiel', lot: 2,
    summary: 'Solde total et solde de chaque compte, calculés à partir des transactions.',
    links: [{ href: '/accounts/demo', label: 'Ouvrir un compte' }],
  },
  {
    id: 'account-detail', file: 'accounts/[id]', path: '/accounts/[id]', title: 'Détail d’un compte', group: 'pages', prototype: 'a_creer', lot: 2,
    summary: 'Solde, solde initial, historique du compte, ajustement et archivage.',
    links: [{ href: '/transactions/demo', label: 'Ouvrir une transaction' }],
  },
  {
    id: 'analytics', file: 'analytics', path: '/analytics', title: 'Analyse', group: 'pages', prototype: 'partiel', lot: 4,
    summary: 'Indicateurs, tendance, revenus et dépenses, répartition et épargne nette, par période.',
    links: [],
  },
  {
    id: 'goals', file: 'goals/index', path: '/goals', title: 'Objectifs', group: 'pages', prototype: 'pret', lot: 4,
    summary: 'Objectifs d’épargne avec progression et échéance.',
    links: [
      { href: '/goals/demo', label: 'Ouvrir un objectif' },
      { href: '/goals/new', label: 'Créer un objectif' },
    ],
  },
  {
    id: 'goal-detail', file: 'goals/[id]', path: '/goals/[id]', title: 'Détail d’un objectif', group: 'pages', prototype: 'a_creer', lot: 4,
    summary: 'Progression, versements et retraits, modification.',
    links: [],
  },
  {
    id: 'recurring', file: 'recurring/index', path: '/recurring', title: 'Paiements récurrents', group: 'pages', prototype: 'partiel', lot: 4,
    summary: 'Total mensuel et prochaines échéances.',
    links: [{ href: '/recurring/new', label: 'Nouveau paiement récurrent' }],
  },
  {
    id: 'notifications', file: 'notifications', path: '/notifications', title: 'Notifications', group: 'pages', prototype: 'partiel', lot: 5,
    summary: 'Alertes de budget, échéances, tendances et objectifs ; lu et non lu.',
    links: [],
  },
  {
    id: 'settings-profile', file: 'settings/profile', path: '/settings/profile', title: 'Informations personnelles', group: 'pages', prototype: 'a_creer', lot: 5,
    summary: 'Nom, téléphone, e-mail.', links: [],
  },
  {
    id: 'settings-security', file: 'settings/security', path: '/settings/security', title: 'Sécurité', group: 'pages', prototype: 'a_creer', lot: 5,
    summary: 'Mot de passe, code PIN, biométrie, délai de verrouillage.', links: [],
  },
  {
    id: 'settings-categories', file: 'settings/categories', path: '/settings/categories', title: 'Catégories', group: 'pages', prototype: 'a_creer', lot: 5,
    summary: 'Catégories par défaut et personnalisées.', links: [],
  },
  {
    id: 'settings-appearance', file: 'settings/appearance', path: '/settings/appearance', title: 'Apparence', group: 'pages', prototype: 'a_creer', lot: 5,
    summary: 'Thème clair, sombre ou automatique ; masquage des montants par défaut.', links: [],
  },
  {
    id: 'settings-export', file: 'settings/export', path: '/settings/export', title: 'Export des données', group: 'pages', prototype: 'a_creer', lot: 5,
    summary: 'Export des transactions par période.', links: [],
  },
  {
    id: 'settings-privacy', file: 'settings/privacy', path: '/settings/privacy', title: 'Confidentialité', group: 'pages', prototype: 'a_creer', lot: 5,
    summary: 'Données collectées, et suppression du compte exigée par les stores.', links: [],
  },
  {
    id: 'settings-help', file: 'settings/help', path: '/settings/help', title: 'Aide et support', group: 'pages', prototype: 'a_creer', lot: 5,
    summary: 'Questions fréquentes et contact Relais IT.', links: [],
  },
  {
    id: 'legal', file: 'legal', path: '/legal', title: 'Conditions et confidentialité', group: 'pages', prototype: 'a_creer', lot: 5,
    summary: 'Conditions d’utilisation et politique de confidentialité.', links: [],
  },

  // ── Feuilles de saisie ───────────────────────────────────────────────────
  {
    id: 'add-expense', file: 'add/expense', path: '/add/expense', title: 'Nouvelle dépense', group: 'feuilles', prototype: 'partiel', lot: 2,
    summary: 'Montant au pavé numérique, catégorie, compte ; date, reçu, commerçant et note en option.',
    links: [],
  },
  {
    id: 'add-income', file: 'add/income', path: '/add/income', title: 'Nouveau revenu', group: 'feuilles', prototype: 'pret', lot: 2,
    summary: 'Montant, source et compte de destination.', links: [],
  },
  {
    id: 'add-transfer', file: 'add/transfer', path: '/add/transfer', title: 'Transfert entre comptes', group: 'feuilles', prototype: 'a_creer', lot: 2,
    summary: 'Montant, compte de départ et compte d’arrivée ; ni dépense ni revenu.', links: [],
  },
  {
    id: 'transaction-filters', file: 'transactions/filters', path: '/transactions/filters', title: 'Filtres avancés', group: 'feuilles', prototype: 'a_creer', lot: 2,
    summary: 'Compte, catégorie, période et montant.', links: [],
  },
  {
    id: 'budget-edit', file: 'budgets/edit', path: '/budgets/edit', title: 'Créer ou modifier un budget', group: 'feuilles', prototype: 'partiel', lot: 3,
    summary: 'Catégorie, montant limite mensuel et seuil d’alerte.', links: [],
  },
  {
    id: 'goal-new', file: 'goals/new', path: '/goals/new', title: 'Nouvel objectif', group: 'feuilles', prototype: 'partiel', lot: 4,
    summary: 'Nom, montant cible, déjà épargné, date cible et effort mensuel suggéré.', links: [],
  },
  {
    id: 'recurring-new', file: 'recurring/new', path: '/recurring/new', title: 'Nouveau paiement récurrent', group: 'feuilles', prototype: 'a_creer', lot: 4,
    summary: 'Libellé, montant, compte, catégorie, fréquence et mode de création.', links: [],
  },
];

export const GROUP_LABELS: Record<RouteGroup, string> = {
  acces: 'Accès',
  onglets: 'Onglets',
  pages: 'Pages empilées',
  feuilles: 'Feuilles de saisie',
};

export const STATUS_LABELS: Record<PrototypeStatus, string> = {
  pret: 'Prêt dans le prototype',
  partiel: 'Partiel dans le prototype',
  a_creer: 'Nouvel écran',
};

export function getRoute(id: string): RouteSpec {
  const route = ROUTES.find((r) => r.id === id);
  if (!route) throw new Error(`Route inconnue : ${id}`);
  return route;
}
