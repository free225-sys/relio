import type { AccountType } from '@/data/model';
import type { IconName } from '@/theme/catalog';

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: 'Espèces',
  mobile_money: 'Mobile money',
  bank: 'Banque',
  card: 'Carte',
  other: 'Autre',
};

/** Fournisseurs proposés à la création d'un compte. */
export const ACCOUNT_PRESETS: { name: string; type: AccountType; provider: string | null }[] = [
  { name: 'Espèces', type: 'cash', provider: null },
  { name: 'Wave', type: 'mobile_money', provider: 'wave' },
  { name: 'Orange Money', type: 'mobile_money', provider: 'orange_money' },
  { name: 'MTN Money', type: 'mobile_money', provider: 'mtn_money' },
  { name: 'Moov Money', type: 'mobile_money', provider: 'moov_money' },
  { name: 'Compte bancaire', type: 'bank', provider: null },
];

const PROVIDER_STYLE: Record<string, { icon: IconName; color: string }> = {
  wave: { icon: 'bolt', color: '#2C6E8F' },
  orange_money: { icon: 'smartphone', color: '#B4741C' },
  mtn_money: { icon: 'sim-card', color: '#8A6D12' },
  moov_money: { icon: 'smartphone', color: '#2C5A8F' },
};

const TYPE_STYLE: Record<AccountType, { icon: IconName; color: string }> = {
  cash: { icon: 'payments', color: '#7A5A1E' },
  mobile_money: { icon: 'smartphone', color: '#2C6E8F' },
  bank: { icon: 'account-balance', color: '#4D5B7A' },
  card: { icon: 'credit-card', color: '#4A5A7A' },
  other: { icon: 'account-balance-wallet', color: '#646D6B' },
};

export function accountStyle(type: AccountType, provider: string | null): { icon: IconName; color: string; tint: string } {
  const s = (provider && PROVIDER_STYLE[provider]) || TYPE_STYLE[type];
  return { ...s, tint: `${s.color}15` };
}
