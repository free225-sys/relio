import { EXPORT_KEEP_MS, purgeExports, purgeOldExports, writeExport } from '@/data/exportFiles';

const mockFiles = new Map<string, string>();
let mockBroken = false;

jest.mock('expo-file-system', () => {
  class File {
    name: string;
    constructor(_dir: unknown, name: string) {
      this.name = name;
    }
    get uri() {
      return `file:///cache/${this.name}`;
    }
    get exists() {
      return mockFiles.has(this.name);
    }
    create() {
      mockFiles.set(this.name, '');
    }
    write(text: string) {
      mockFiles.set(this.name, text);
    }
    delete() {
      mockFiles.delete(this.name);
    }
  }
  const cache = {
    list: () => {
      if (mockBroken) throw new Error('cache');
      return [...mockFiles.keys()].map((n) => new File(null, n));
    },
  };
  return { File, Paths: { cache } };
});

describe('fichiers d’export', () => {
  beforeEach(() => {
    mockBroken = false;
    mockFiles.clear();
    purgeExports();
    mockFiles.set('autre.png', 'x');
  });

  it('ne garde que le dernier export et ne touche pas aux autres fichiers', async () => {
    await writeExport('2026-11', 'a');
    expect(await writeExport('2026-12', 'b')).toBe('file:///cache/RELIO-transactions-2026-12.csv');
    expect([...mockFiles.keys()]).toEqual(['autre.png', 'RELIO-transactions-2026-12.csv']);
    purgeExports();
    expect([...mockFiles.keys()]).toEqual(['autre.png']);
  });

  it('laisse le temps au partage, puis efface au retour dans l’appli', async () => {
    await writeExport('complet', 'a', 1000);
    purgeOldExports(1000 + EXPORT_KEEP_MS - 1);
    expect(mockFiles.size).toBe(2);
    purgeOldExports(1000 + EXPORT_KEEP_MS);
    expect(mockFiles.size).toBe(1);
  });

  it('efface au lancement un export laissé par une session précédente', () => {
    mockFiles.set('RELIO-transactions-2026-10.csv', 'vieux');
    purgeOldExports(0);
    expect([...mockFiles.keys()]).toEqual(['autre.png']);
  });

  it('ne bloque pas la déconnexion si le cache est illisible', () => {
    mockBroken = true;
    expect(() => purgeExports()).not.toThrow();
  });
});
