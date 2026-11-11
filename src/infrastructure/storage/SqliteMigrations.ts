import { SqlDatabase } from './SqlDatabase';
import { MIGRATIONS } from './SqliteSchema';

// Brings an existing database up to the latest schema. Safe to call on every start: a migration
// that has already run is skipped, so nothing is applied twice.
export async function migrateDatabase(database: SqlDatabase): Promise<void> {
  const row = await database.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  const currentVersion = row?.user_version ?? 0;

  for (const migration of MIGRATIONS) {
    if (migration.version <= currentVersion) {
      continue;
    }
    // The change and the new version number are saved together: either both or neither.
    await database.withTransactionAsync(async () => {
      await database.execAsync(migration.sql);
      // PRAGMA cannot take parameters; the number is our own constant, never user input.
      await database.execAsync(`PRAGMA user_version = ${migration.version}`);
    });
  }
}
