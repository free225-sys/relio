import * as SQLite from 'expo-sqlite';

import { migrate, type Db, type SqlValue } from '@/data/db';

type Conn = Pick<SQLite.SQLiteDatabase, 'execAsync' | 'runAsync' | 'getAllAsync' | 'getFirstAsync'>;

function wrap(conn: Conn, root: SQLite.SQLiteDatabase, inTx: boolean): Db {
  return {
    exec: (sql) => conn.execAsync(sql),
    run: async (sql, params: SqlValue[] = []) => {
      await conn.runAsync(sql, params);
    },
    all: <T,>(sql: string, params: SqlValue[] = []) => conn.getAllAsync<T>(sql, params),
    first: <T,>(sql: string, params: SqlValue[] = []) => conn.getFirstAsync<T>(sql, params),
    transaction: async (fn) => {
      if (inTx) return fn(wrap(conn, root, true));
      await root.withExclusiveTransactionAsync((txn) => fn(wrap(txn, root, true)));
    },
  };
}

let opened: Promise<Db> | null = null;

/** Base locale de l'appli, ouverte et migrée une seule fois. */
export function getDb(): Promise<Db> {
  opened ??= (async () => {
    const root = await SQLite.openDatabaseAsync('relio.db');
    await root.execAsync('pragma journal_mode = wal; pragma foreign_keys = off;');
    const db = wrap(root, root, false);
    await migrate(db);
    return db;
  })();
  return opened;
}
