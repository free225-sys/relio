/**
 * Soutien volontaire à RELIO, payé par la facturation de Google Play.
 * Règles pures, sans module natif : le magasin est fourni par `store.ts`.
 *
 * Un soutien ne donne aucun avantage, n'est lié à aucun compte RELIO et n'est
 * enregistré sur aucun serveur de Relais IT.
 */

/** Identifiants des produits à créer dans la Play Console (définitifs une fois créés). */
export const SUPPORT_IDS = ['soutien_petit', 'soutien_moyen', 'soutien_grand'] as const;
export type SupportId = (typeof SUPPORT_IDS)[number];

export const SUPPORT_LABELS: Record<SupportId, string> = {
  soutien_petit: 'Petit coup de pouce',
  soutien_moyen: 'Bon coup de main',
  soutien_grand: 'Grand soutien',
};

/** Le prix affiché vient toujours de Google Play : jamais de montant écrit dans l'appli. */
export type SupportOffer = { id: SupportId; label: string; price: string };

export type SupportPurchase = { productId: string; state: 'purchased' | 'pending' | 'unknown'; raw: unknown };

/** Ce que l'appli attend du magasin. */
export interface SupportStore {
  offers(): Promise<{ id: string; price: string }[]>;
  /** Achats de soutien pas encore clôturés auprès de Google. */
  unfinished(): Promise<SupportPurchase[]>;
  finish(purchase: SupportPurchase): Promise<void>;
}

const isSupportId = (id: string): id is SupportId => (SUPPORT_IDS as readonly string[]).includes(id);

/** Offres connues, dans l'ordre prévu, sans celles que Google ne propose pas. */
export function toOffers(products: { id: string; price: string }[]): SupportOffer[] {
  return SUPPORT_IDS.flatMap((id) => {
    const p = products.find((x) => x.id === id);
    return p?.price ? [{ id, label: SUPPORT_LABELS[id], price: p.price }] : [];
  });
}

export type SettleReport = { finished: number; pending: number };

/**
 * Clôture les soutiens payés. Sans cela, Google rembourse au bout de 3 jours et
 * refuse un nouvel achat identique. Un paiement en attente n'est jamais clôturé.
 */
export async function settle(store: SupportStore): Promise<SettleReport> {
  const report: SettleReport = { finished: 0, pending: 0 };
  for (const p of await store.unfinished()) {
    if (!isSupportId(p.productId)) continue;
    if (p.state === 'purchased') {
      await store.finish(p);
      report.finished += 1;
    } else if (p.state === 'pending') report.pending += 1;
  }
  return report;
}

/** Message pour un achat qui n'aboutit pas ; `null` si la personne a simplement renoncé. */
export function supportErrorMessage(code: string | undefined): string | null {
  switch (code) {
    case 'user-cancelled':
      return null;
    case 'network-error':
    case 'service-disconnected':
    case 'service-timeout':
      return 'Google Play ne répond pas. Vérifiez votre connexion, puis réessayez.';
    case 'already-owned':
      return 'Un soutien précédent est encore en cours de traitement. Réessayez dans un instant.';
    default:
      return 'Le paiement n’a pas abouti. Vérifiez votre historique Google Play avant de réessayer.';
  }
}
