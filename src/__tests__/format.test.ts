import { HIDDEN_AMOUNT, formatAmount, formatMoney, formatSigned } from '@/lib/format';

const T = ' '; // espace fine insécable
const N = ' '; // espace insécable

describe('formatAmount', () => {
  it('groupe les milliers avec une espace fine', () => {
    expect(formatAmount(850000)).toBe(`850${T}000`);
    expect(formatAmount(1412000)).toBe(`1${T}412${T}000`);
    expect(formatAmount(9500)).toBe(`9${T}500`);
    expect(formatAmount(500)).toBe('500');
    expect(formatAmount(0)).toBe('0');
  });

  it('ignore le signe et arrondit au franc', () => {
    expect(formatAmount(-32500)).toBe(`32${T}500`);
    expect(formatAmount(1999.6)).toBe(`2${T}000`);
  });

  it('résiste aux valeurs invalides', () => {
    expect(formatAmount(Number.NaN)).toBe('0');
    expect(formatAmount(Number.POSITIVE_INFINITY)).toBe('0');
  });
});

describe('formatMoney', () => {
  it('ajoute la devise', () => {
    expect(formatMoney(725500)).toBe(`725${T}500${N}FCFA`);
  });

  it('masque le montant', () => {
    expect(formatMoney(725500, { hidden: true })).toBe(HIDDEN_AMOUNT);
  });
});

describe('formatSigned', () => {
  it('signe les revenus et les dépenses', () => {
    expect(formatSigned(400000)).toBe(`+${N}400${T}000`);
    expect(formatSigned(-32500)).toBe(`−${N}32${T}500`);
    expect(formatSigned(0)).toBe('0');
  });

  it('garde le signe quand le montant est masqué', () => {
    expect(formatSigned(-32500, { hidden: true })).toBe(`−${N}${HIDDEN_AMOUNT}`);
  });
});
