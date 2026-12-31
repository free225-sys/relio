import { scrollTarget } from '@/lib/reveal';

const base = { offset: 100, top: 200, height: 100, viewport: 500, align: 'auto' as const, lead: 0 };

describe('mise au premier plan', () => {
  it('ne bouge pas si le bloc est déjà entier', () => {
    expect(scrollTarget(base)).toBeNull();
    expect(scrollTarget({ ...base, top: 0 })).toBeNull();
  });
  it('monte juste assez pour montrer un bloc qui dépasse en bas', () => {
    expect(scrollTarget({ ...base, top: 450 })).toBe(100 + 450 + 100 + 16 - 500);
  });
  it('redescend vers un bloc situé au-dessus', () => {
    expect(scrollTarget({ ...base, offset: 600, top: -300 })).toBe(600 - 316);
    expect(scrollTarget({ ...base, offset: 100, top: -90 })).toBe(0);
  });
  it('montre le début d’un bloc plus haut que la page', () => {
    expect(scrollTarget({ ...base, top: 300, height: 900 })).toBe(100 + 284);
  });
  it('place en haut le bloc demandé, avec son titre', () => {
    expect(scrollTarget({ ...base, align: 'top', lead: 50 })).toBe(100 + 200 - 50 - 16);
  });
});
