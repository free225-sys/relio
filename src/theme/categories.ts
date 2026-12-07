import type { IconName } from '@/theme/catalog';

/** Icône et couleur d'une catégorie, d'après sa clé `icon_key` (noms Lucide du serveur). */
const STYLES: Record<string, { icon: IconName; color: string }> = {
  utensils: { icon: 'restaurant', color: '#4D5B7A' },
  car: { icon: 'directions-car', color: '#2C6E8F' },
  home: { icon: 'cottage', color: '#7A5A1E' },
  'shopping-bag': { icon: 'shopping-bag', color: '#8B4A6B' },
  receipt: { icon: 'receipt-long', color: '#20263C' },
  'heart-pulse': { icon: 'favorite', color: '#B3402F' },
  'graduation-cap': { icon: 'school', color: '#5A4A8B' },
  ticket: { icon: 'confirmation-number', color: '#6B7A2C' },
  repeat: { icon: 'autorenew', color: '#5A4A8B' },
  plane: { icon: 'flight', color: '#2C8F7E' },
  'circle-ellipsis': { icon: 'more-horiz', color: '#646D6B' },
  'briefcase-business': { icon: 'work', color: '#4D5B7A' },
  laptop: { icon: 'laptop', color: '#2C6E8F' },
  store: { icon: 'storefront', color: '#7A5A1E' },
  'rotate-ccw': { icon: 'undo', color: '#4A5A7A' },
  gift: { icon: 'redeem', color: '#8B4A6B' },
  'circle-plus': { icon: 'add-circle-outline', color: '#646D6B' },
};

const TRANSFER = { icon: 'swap-horiz' as IconName, color: '#646D6B' };
const FALLBACK = { icon: 'label' as IconName, color: '#646D6B' };

export function categoryStyle(iconKey: string | null, kind?: 'expense' | 'income' | 'transfer') {
  const s = kind === 'transfer' ? TRANSFER : (iconKey && STYLES[iconKey]) || FALLBACK;
  return { ...s, tint: `${s.color}15` };
}

/** Clés d'icône proposées pour une catégorie personnelle. */
export const CATEGORY_ICON_KEYS = Object.keys(STYLES);
