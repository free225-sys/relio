import { File, Paths } from 'expo-file-system';

/** Fichiers d'export CSV, écrits dans le cache le temps du partage. */
const PREFIX = 'RELIO-transactions-';

/**
 * Sur Android, le partage rend la main avant que l'autre appli ait forcément lu le fichier :
 * l'effacer aussitôt pourrait casser l'envoi. On lui laisse ce délai.
 */
export const EXPORT_KEEP_MS = 10 * 60 * 1000;

let lastExportAt: number | null = null;

/** Efface tous les exports du cache. Une erreur de fichier ne bloque jamais l'appelant. */
export function purgeExports(): void {
  try {
    for (const entry of Paths.cache.list()) {
      if (!(entry instanceof File) || !entry.name.startsWith(PREFIX)) continue;
      try {
        entry.delete();
      } catch {
        // Fichier occupé : nouvel essai à la prochaine ouverture.
      }
    }
    lastExportAt = null;
  } catch {
    // Cache illisible ou absent (aperçu web) : rien à effacer.
  }
}

/** Au lancement et au retour dans l'appli : efface l'export, sauf s'il vient d'être partagé. */
export function purgeOldExports(now: number = Date.now()): void {
  if (lastExportAt !== null && now - lastExportAt < EXPORT_KEEP_MS) return;
  purgeExports();
}

/** Écrit un nouvel export après avoir effacé les précédents ; renvoie son adresse. */
export async function writeExport(slug: string, csv: string, now: number = Date.now()): Promise<string> {
  purgeExports();
  const file = new File(Paths.cache, `${PREFIX}${slug}.csv`);
  if (file.exists) file.delete();
  file.create();
  lastExportAt = now;
  await file.write(csv);
  return file.uri;
}
