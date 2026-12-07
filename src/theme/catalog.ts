import type { ComponentProps } from 'react';
import type MaterialIcons from '@expo/vector-icons/MaterialIcons';

export type IconName = ComponentProps<typeof MaterialIcons>['name'];

export type CategoryKey =
  | 'food'
  | 'transport'
  | 'housing'
  | 'shopping'
  | 'bills'
  | 'health'
  | 'fun'
  | 'subs'
  | 'travel'
  | 'income'
  | 'transfer'
  | 'other';

export type Category = { label: string; icon: IconName; color: string };

/** Catégories par défaut, reprises du prototype. */
export const CATEGORIES: Record<CategoryKey, Category> = {
  food: { label: 'Alimentation', icon: 'restaurant', color: '#4D5B7A' },
  transport: { label: 'Transport', icon: 'directions-car', color: '#2C6E8F' },
  housing: { label: 'Logement', icon: 'cottage', color: '#7A5A1E' },
  shopping: { label: 'Shopping', icon: 'shopping-bag', color: '#8B4A6B' },
  bills: { label: 'Factures', icon: 'receipt-long', color: '#4A5A7A' },
  health: { label: 'Santé', icon: 'favorite', color: '#B3402F' },
  fun: { label: 'Loisirs', icon: 'confirmation-number', color: '#6B7A2C' },
  subs: { label: 'Abonnements', icon: 'autorenew', color: '#5A4A8B' },
  travel: { label: 'Voyage', icon: 'flight', color: '#2C8F7E' },
  income: { label: 'Revenu', icon: 'payments', color: '#4D5B7A' },
  transfer: { label: 'Transfert', icon: 'swap-horiz', color: '#5F687F' },
  other: { label: 'Autre', icon: 'more-horiz', color: '#5F687F' },
};

export type AccountType = 'cash' | 'mobile_money' | 'bank';

export type AccountPreset = { label: string; type: AccountType; icon: IconName; color: string };

/**
 * Comptes proposés à la création. Moyens de paiement et comptes sont fusionnés
 * (règle 3 du document de revue) : chaque transaction est rattachée à un compte.
 */
export const ACCOUNT_PRESETS: AccountPreset[] = [
  { label: 'Espèces', type: 'cash', icon: 'payments', color: '#7A5A1E' },
  { label: 'Wave', type: 'mobile_money', icon: 'bolt', color: '#2C6E8F' },
  { label: 'Orange Money', type: 'mobile_money', icon: 'smartphone', color: '#B4741C' },
  { label: 'MTN Money', type: 'mobile_money', icon: 'sim-card', color: '#8A6D12' },
  { label: 'Moov Money', type: 'mobile_money', icon: 'smartphone', color: '#2C5A8F' },
  { label: 'Compte bancaire', type: 'bank', icon: 'account-balance', color: '#4D5B7A' },
];
