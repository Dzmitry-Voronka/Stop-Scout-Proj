// tsconfig lists only the jest types, so the Node types are requested here, where they are needed.
/// <reference types="node" />
import { DatabaseSync } from 'node:sqlite';
import { SqlDatabase, SqlParam } from './SqlDatabase';
import { migrateDatabase } from './SqliteMigrations';
import { SCHEMA_SQL } from './SqliteSchema';

// Test helper only (never imported by the app). It runs our real SQL and schema on Node's built-in
// SQLite engine, in memory. It proves the SQL is correct; it does not prove the phone's native
// SQLite behaves the same, which is checked on the device.
function openEngine(): SqlDatabase {
  // Foreign keys start off, like in the phone's SQLite, so only our schema can turn them on.
  const database = new DatabaseSync(':memory:', { enableForeignKeyConstraints: false });
  database.exec(SCHEMA_SQL);

  return {
    execAsync: async (source) => {
      database.exec(source);
    },
    runAsync: async (source, params: SqlParam[]) => database.prepare(source).run(...params),
    getFirstAsync: async <T>(source: string, params: SqlParam[]) =>
      (database.prepare(source).get(...params) as T | undefined) ?? null,
    getAllAsync: async <T>(source: string, params: SqlParam[]) =>
      database.prepare(source).all(...params) as T[],
    withTransactionAsync: async (task) => {
      database.exec('BEGIN');
      try {
        await task();
        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

// The database as the app opens it: the first schema, then every migration.
export async function createTestDatabase(): Promise<SqlDatabase> {
  const database = openEngine();
  await migrateDatabase(database);
  return database;
}

// The database as it is on a phone that ran the first app version: the first schema, no migration.
export function createLegacyTestDatabase(): SqlDatabase {
  return openEngine();
}
