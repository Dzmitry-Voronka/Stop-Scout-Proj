import * as SQLite from 'expo-sqlite';
import { SqlDatabase } from './SqlDatabase';
import { migrateDatabase } from './SqliteMigrations';
import { SCHEMA_SQL } from './SqliteSchema';

const DATABASE_NAME = 'stopscout.db';

// The database is opened inside an async function, never at the top of a file: Hermes does not
// allow top-level await. The promise is kept, so two callers at the same moment open it only once.
let databasePromise: Promise<SqlDatabase> | null = null;

async function openAndSetUp(): Promise<SqlDatabase> {
  const database = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await database.execAsync(SCHEMA_SQL);
  await migrateDatabase(database);
  return database;
}

export function getDatabase(): Promise<SqlDatabase> {
  if (databasePromise === null) {
    databasePromise = openAndSetUp().catch((error: unknown) => {
      // A failed open is not kept, so the next call tries again.
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}
