import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const SRC = join(__dirname, '..');
const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.tsx') && !f.includes('__tests__'))
  .map((f) => ({ name: f.replace(/\\/g, '/'), code: readFileSync(join(SRC, f), 'utf8') }));
const withField = files.filter((f) => /<(TextField|TextInput|CodeInput)\b(?!>)/.test(f.code));

/** Seule exception : la recherche, placée en haut de sa liste. */
const SEARCH = 'app/(tabs)/transactions.tsx';

describe('clavier : aucun champ ne doit rester caché', () => {
  it('trouve les écrans de saisie', () => {
    expect(withField.length).toBeGreaterThanOrEqual(14);
  });

  it.each(withField.filter((f) => f.name !== SEARCH).map((f) => [f.name, f.code]))('%s suit le clavier', (_, code) => {
    expect(code).toMatch(/<(FormScroll|Page|AuthScreen)\b/);
    expect(code).not.toMatch(/<(ScrollView|KeyboardAvoidingView|FlatList|SectionList)\b/);
  });

  it('Page et AuthScreen défilent avec FormScroll', () => {
    for (const name of ['components/page.tsx', 'components/form.tsx']) {
      expect(files.find((f) => f.name === name)?.code).toMatch(/<FormScroll\b/);
    }
  });
});
