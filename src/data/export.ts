import type { Db } from '@/data/db';
import { listTransactions, type TransactionRow } from '@/data/repo';

/** Export CSV des transactions (décision du 2026-12-07 : CSV seul en V1). */

const TYPE_LABEL = { expense: 'Dépense', income: 'Revenu', transfer: 'Transfert' } as const;

function cell(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function day(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

/**
 * Point-virgule et BOM UTF-8 : le fichier s'ouvre directement dans Excel en français
 * (accents et colonnes corrects) comme dans Google Sheets. Montants entiers, signés.
 */
export function toCsv(rows: TransactionRow[]): string {
  const head = ['Date', 'Type', 'Montant (FCFA)', 'Catégorie', 'Compte débité', 'Compte crédité', 'Libellé', 'Commerçant', 'Note'];
  const lines = rows.map((t) =>
    [
      day(t.occurred_at),
      TYPE_LABEL[t.kind],
      t.kind === 'expense' ? -t.amount_minor : t.amount_minor,
      t.category_name,
      t.source_name,
      t.destination_name,
      t.title,
      t.merchant,
      t.note,
    ]
      .map(cell)
      .join(';'),
  );
  return `﻿${[head.join(';'), ...lines].join('\r\n')}\r\n`;
}

export async function exportRows(db: Db, from: string | undefined, to: string | undefined): Promise<TransactionRow[]> {
  const rows = await listTransactions(db, { from, to, limit: 100_000 });
  return rows.reverse(); // ordre chronologique
}
