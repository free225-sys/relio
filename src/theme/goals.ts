import type { IconName } from '@/components/Icon';

/** Icônes proposées pour un objectif (clé stockée : nom Material). */
export const GOAL_ICONS: { key: IconName; label: string; color: string }[] = [
  { key: 'savings', label: 'Épargne', color: '#4D5B7A' },
  { key: 'two-wheeler', label: 'Moto', color: '#2C6E8F' },
  { key: 'directions-car', label: 'Voiture', color: '#4A5A7A' },
  { key: 'cottage', label: 'Maison', color: '#7A5A1E' },
  { key: 'school', label: 'Études', color: '#5A4A8B' },
  { key: 'flight', label: 'Voyage', color: '#2C8F7E' },
  { key: 'smartphone', label: 'Téléphone', color: '#8B4A6B' },
  { key: 'health-and-safety', label: 'Urgence', color: '#B3402F' },
];

export function goalStyle(iconKey: string | null) {
  const g = GOAL_ICONS.find((i) => i.key === iconKey) ?? GOAL_ICONS[0]!;
  return { icon: g.key, color: g.color, tint: `${g.color}15` };
}
