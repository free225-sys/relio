/** Types du domaine, alignés sur les migrations Supabase 0001 et 0002. Montants : entiers en FCFA. */

export type AccountType = 'cash' | 'mobile_money' | 'bank' | 'card' | 'other';
export type TransactionKind = 'expense' | 'income' | 'transfer';
export type CategoryKind = 'expense' | 'income';
export type EntityType = 'accounts' | 'categories' | 'transactions' | 'budgets' | 'savings_goals' | 'goal_contributions' | 'recurring_templates';
export type Frequency = 'weekly' | 'monthly' | 'yearly';

export type Account = {
  id: string;
  user_id: string;
  name: string;
  account_type: AccountType;
  provider: string | null;
  currency_code: string;
  opening_balance_minor: number;
  is_archived: number;
  sort_order: number;
  revision: number;
  client_updated_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type Category = {
  id: string;
  user_id: string | null;
  name: string;
  category_kind: CategoryKind;
  icon_key: string;
  is_system: number;
  is_archived: number;
  sort_order: number;
  revision: number;
  client_updated_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type Transaction = {
  id: string;
  user_id: string;
  kind: TransactionKind;
  amount_minor: number;
  currency_code: string;
  source_account_id: string | null;
  destination_account_id: string | null;
  category_id: string | null;
  title: string | null;
  merchant: string | null;
  note: string | null;
  payment_method: string | null;
  occurred_at: string;
  revision: number;
  client_updated_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type Budget = {
  id: string;
  user_id: string;
  category_id: string | null;
  /** Premier jour du mois, « AAAA-MM-01 ». */
  month_start: string;
  limit_minor: number;
  currency_code: string;
  /** Seuils d'alerte en %, stockés en JSON localement (tableau côté serveur). */
  alert_thresholds: string;
  revision: number;
  client_updated_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type SavingsGoal = {
  id: string;
  user_id: string;
  name: string;
  target_minor: number;
  currency_code: string;
  /** Date cible « AAAA-MM-JJ », facultative. */
  target_date: string | null;
  icon_key: string | null;
  /** Inutilisé en V1 : un versement est un simple suivi (décision du 2026-12-06). */
  linked_account_id: string | null;
  is_completed: number;
  revision: number;
  client_updated_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type GoalContribution = {
  id: string;
  user_id: string;
  goal_id: string;
  /** Positif : versement ; négatif : retrait (migration 0002). */
  amount_minor: number;
  contributed_at: string;
  note: string | null;
  linked_transaction_id: string | null;
  revision: number;
  client_updated_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type RecurringTemplate = {
  id: string;
  user_id: string;
  kind: 'expense' | 'income';
  amount_minor: number;
  currency_code: string;
  account_id: string;
  category_id: string;
  title: string;
  frequency: Frequency;
  next_due_at: string;
  is_active: number;
  revision: number;
  client_updated_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

/** Colonnes envoyées au serveur pour chaque table (celles que le client contrôle). */
export const SYNC_COLUMNS: Record<EntityType, string[]> = {
  accounts: [
    'id', 'user_id', 'name', 'account_type', 'provider', 'currency_code', 'opening_balance_minor',
    'is_archived', 'sort_order', 'revision', 'client_updated_at', 'deleted_at',
  ],
  categories: [
    'id', 'user_id', 'name', 'category_kind', 'icon_key', 'is_system', 'is_archived', 'sort_order',
    'revision', 'client_updated_at', 'deleted_at',
  ],
  transactions: [
    'id', 'user_id', 'kind', 'amount_minor', 'currency_code', 'source_account_id', 'destination_account_id',
    'category_id', 'title', 'merchant', 'note', 'payment_method', 'occurred_at', 'revision',
    'client_updated_at', 'deleted_at',
  ],
  budgets: [
    'id', 'user_id', 'category_id', 'month_start', 'limit_minor', 'currency_code', 'alert_thresholds', 'revision',
    'client_updated_at', 'deleted_at',
  ],
  savings_goals: [
    'id', 'user_id', 'name', 'target_minor', 'currency_code', 'target_date', 'icon_key', 'linked_account_id', 'is_completed',
    'revision', 'client_updated_at', 'deleted_at',
  ],
  goal_contributions: [
    'id', 'user_id', 'goal_id', 'amount_minor', 'contributed_at', 'note', 'linked_transaction_id', 'revision',
    'client_updated_at', 'deleted_at',
  ],
  recurring_templates: [
    'id', 'user_id', 'kind', 'amount_minor', 'currency_code', 'account_id', 'category_id', 'title', 'frequency', 'next_due_at',
    'is_active', 'revision', 'client_updated_at', 'deleted_at',
  ],
};

/** Colonnes tableau côté serveur, stockées en JSON en SQLite. */
export const ARRAY_COLUMNS = new Set(['alert_thresholds']);

/** Colonnes booléennes côté serveur, stockées 0/1 en SQLite. */
export const BOOLEAN_COLUMNS = new Set(['is_archived', 'is_system', 'is_completed', 'is_active']);

/** Catégories système, identiques à `supabase/seed.sql` : la saisie marche hors ligne dès l'installation. */
export const SYSTEM_CATEGORIES: { id: string; name: string; kind: CategoryKind; icon: string; order: number }[] = [
  { id: '10000000-0000-4000-8000-000000000001', name: 'Alimentation', kind: 'expense', icon: 'utensils', order: 10 },
  { id: '10000000-0000-4000-8000-000000000002', name: 'Transport', kind: 'expense', icon: 'car', order: 20 },
  { id: '10000000-0000-4000-8000-000000000003', name: 'Logement', kind: 'expense', icon: 'home', order: 30 },
  { id: '10000000-0000-4000-8000-000000000004', name: 'Shopping', kind: 'expense', icon: 'shopping-bag', order: 40 },
  { id: '10000000-0000-4000-8000-000000000005', name: 'Factures', kind: 'expense', icon: 'receipt', order: 50 },
  { id: '10000000-0000-4000-8000-000000000006', name: 'Santé', kind: 'expense', icon: 'heart-pulse', order: 60 },
  { id: '10000000-0000-4000-8000-000000000007', name: 'Éducation', kind: 'expense', icon: 'graduation-cap', order: 70 },
  { id: '10000000-0000-4000-8000-000000000008', name: 'Divertissement', kind: 'expense', icon: 'ticket', order: 80 },
  { id: '10000000-0000-4000-8000-000000000009', name: 'Abonnements', kind: 'expense', icon: 'repeat', order: 90 },
  { id: '10000000-0000-4000-8000-000000000010', name: 'Voyage', kind: 'expense', icon: 'plane', order: 100 },
  { id: '10000000-0000-4000-8000-000000000011', name: 'Autre dépense', kind: 'expense', icon: 'circle-ellipsis', order: 110 },
  { id: '20000000-0000-4000-8000-000000000001', name: 'Salaire', kind: 'income', icon: 'briefcase-business', order: 10 },
  { id: '20000000-0000-4000-8000-000000000002', name: 'Freelance', kind: 'income', icon: 'laptop', order: 20 },
  { id: '20000000-0000-4000-8000-000000000003', name: 'Activité / Business', kind: 'income', icon: 'store', order: 30 },
  { id: '20000000-0000-4000-8000-000000000004', name: 'Remboursement', kind: 'income', icon: 'rotate-ccw', order: 40 },
  { id: '20000000-0000-4000-8000-000000000005', name: 'Cadeau', kind: 'income', icon: 'gift', order: 50 },
  { id: '20000000-0000-4000-8000-000000000006', name: 'Autre revenu', kind: 'income', icon: 'circle-plus', order: 60 },
];
