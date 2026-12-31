import { colors } from '@/theme/tokens';

const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [light(a), light(b)].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
};

describe('contrastes de la palette', () => {
  const texts = ['text', 'textStrong', 'textSecondary', 'textTertiary', 'primary', 'positive', 'danger', 'warningText', 'info'] as const;
  it.each(texts)('%s se lit sur le fond et sur les cartes', (t) => {
    expect(contrast(colors[t], colors.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors[t], colors.surface)).toBeGreaterThanOrEqual(4.5);
  });
  it('les messages se lisent sur leur fond teinté', () => {
    for (const [fg, bg] of [[colors.positive, colors.positiveTint], [colors.danger, colors.dangerTint], [colors.warningText, colors.warningTint], [colors.info, colors.infoTint], [colors.primaryTintText, colors.primaryTint], [colors.textOnPrimary, colors.primary], [colors.accent, colors.primaryDark]] as const)
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});
