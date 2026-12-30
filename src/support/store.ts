import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { SUPPORT_IDS, settle, type SettleReport, type SupportId, type SupportPurchase, type SupportStore } from '@/support/support';

/** Présent tant qu'un soutien lancé n'est pas clôturé : évite d'appeler Google Play à chaque ouverture. */
const KEY_OPEN = 'relio.support.open';

/** Le module n'est chargé qu'au besoin, et seulement sur Android. */
const iap = () => import('expo-iap');
type Iap = Awaited<ReturnType<typeof iap>>;

export const supportAvailable = Platform.OS === 'android';

const storeOf = (m: Iap): SupportStore => ({
  offers: async () => {
    const products = (await m.fetchProducts({ skus: [...SUPPORT_IDS], type: 'in-app' })) ?? [];
    return products.map((p) => ({ id: p.id, price: p.displayPrice }));
  },
  unfinished: async () =>
    (await m.getAvailablePurchases()).map((p) => ({ productId: p.productId, state: p.purchaseState, raw: p })),
  finish: async (p: SupportPurchase) => {
    await m.finishTransaction({ purchase: p.raw as Parameters<Iap['finishTransaction']>[0]['purchase'], isConsumable: true });
  },
});

async function settleAndRemember(m: Iap): Promise<SettleReport> {
  const report = await settle(storeOf(m));
  if (report.pending === 0) await AsyncStorage.removeItem(KEY_OPEN).catch(() => undefined);
  return report;
}

export type SupportSession = {
  offers: { id: string; price: string }[];
  buy(id: SupportId): Promise<void>;
  close(): void;
};

/** Ouvre Google Play pour l'écran de soutien. Rejette si Google Play est indisponible. */
export async function openSupport(on: { settled(r: SettleReport): void; failed(code: string | undefined): void }): Promise<SupportSession> {
  const m = await iap();
  if (!(await m.initConnection())) throw new Error('Google Play indisponible');
  const updated = m.purchaseUpdatedListener(() => {
    settleAndRemember(m).then(on.settled, (e: { code?: string }) => on.failed(e?.code));
  });
  const failed = m.purchaseErrorListener((e) => on.failed(e.code));
  const close = () => {
    updated.remove();
    failed.remove();
    m.endConnection().catch(() => undefined);
  };
  try {
    await settleAndRemember(m);
    const offers = await storeOf(m).offers();
    return {
      offers,
      close,
      buy: async (id) => {
        await AsyncStorage.setItem(KEY_OPEN, '1').catch(() => undefined);
        await m.requestPurchase({ request: { google: { skus: [id] } }, type: 'in-app' });
      },
    };
  } catch (e) {
    close();
    throw e;
  }
}

/** À l'ouverture de l'appli : clôture un paiement validé après coup. Silencieux. */
export async function settleOpenSupport(): Promise<void> {
  if (!supportAvailable) return;
  try {
    if ((await AsyncStorage.getItem(KEY_OPEN)) !== '1') return;
    const m = await iap();
    if (!(await m.initConnection())) return;
    try {
      await settleAndRemember(m);
    } finally {
      await m.endConnection();
    }
  } catch {
    // Google Play injoignable : nouvel essai à la prochaine ouverture.
  }
}
