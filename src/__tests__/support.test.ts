import { SUPPORT_IDS, settle, supportErrorMessage, toOffers, type SupportPurchase, type SupportStore } from '@/support/support';

const purchase = (productId: string, state: SupportPurchase['state']): SupportPurchase => ({ productId, state, raw: {} });
function fakeStore(items: SupportPurchase[]) {
  const finished: string[] = [];
  const store: SupportStore = {
    offers: async () => [],
    unfinished: async () => items,
    finish: async (p) => void finished.push(p.productId),
  };
  return { store, finished };
}

describe('soutien', () => {
  it('garde l’ordre prévu et le prix de Google, sans offre inconnue ni sans prix', () => {
    const offers = toOffers([
      { id: 'soutien_grand', price: '5 000 F CFA' },
      { id: 'autre', price: '1 F CFA' },
      { id: 'soutien_petit', price: '1 000 F CFA' },
      { id: 'soutien_moyen', price: '' },
    ]);
    expect(offers.map((o) => [o.id, o.price])).toEqual([
      ['soutien_petit', '1 000 F CFA'],
      ['soutien_grand', '5 000 F CFA'],
    ]);
  });

  it('clôture les soutiens payés, jamais un paiement en attente ni un autre produit', async () => {
    const { store, finished } = fakeStore([purchase('soutien_petit', 'purchased'), purchase('soutien_moyen', 'pending'), purchase('soutien_grand', 'unknown'), purchase('autre', 'purchased')]);
    expect(await settle(store)).toEqual({ finished: 1, pending: 1 });
    expect(finished).toEqual(['soutien_petit']);
  });

  it('reste silencieux si la personne renonce, et ne promet pas qu’aucun débit n’a eu lieu', () => {
    expect(supportErrorMessage('user-cancelled')).toBeNull();
    expect(supportErrorMessage('network-error')).toMatch(/connexion/);
    expect(supportErrorMessage(undefined)).toMatch(/historique Google Play/);
  });

  it('utilise des identifiants valides pour Google Play', () => {
    for (const id of SUPPORT_IDS) expect(id).toMatch(/^[a-z0-9][a-z0-9_.]*$/);
  });
});
