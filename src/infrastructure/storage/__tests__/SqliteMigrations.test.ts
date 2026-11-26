import { SqlDatabase } from '.././SqlDatabase';
import { createLegacyTestDatabase, createTestDatabase } from '.././createTestDatabase';
import { migrateDatabase } from '.././SqliteMigrations';
import { MIGRATIONS } from '.././SqliteSchema';

const LATEST_VERSION = Math.max(...MIGRATIONS.map((m) => m.version));

// These tests run the real migration on a real SQLite engine (Node's, in memory), starting from
// the database as it is on a phone that ran the first app version.
describe('migrateDatabase', () => {
  let database: SqlDatabase;

  async function columnsOf(table: 'stops' | 'favorites'): Promise<string[]> {
    const columns = await database.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`, []);
    return columns.map((c) => c.name);
  }

  async function versionOf(db: SqlDatabase = database): Promise<number> {
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
    return row?.user_version ?? -1;
  }

  async function insertLegacyData(): Promise<void> {
    await database.runAsync('INSERT INTO users (id, username, passwordHash) VALUES (?, ?, ?)', [
      'u-1',
      'dzmitry',
      'hash',
    ]);
    await database.runAsync(
      'INSERT INTO stops (stopId, stopName, stopDesc, stopLat, stopLon) VALUES (?, ?, ?, ?, ?)',
      [1, 'Cached', null, 54.35, 18.64],
    );
    await database.runAsync(
      'INSERT INTO favorites (userId, stopId, stopName, stopDesc, stopLat, stopLon) VALUES (?, ?, ?, ?, ?, ?)',
      ['u-1', 1, 'Cached', null, 54.35, 18.64],
    );
  }

  beforeEach(() => {
    database = createLegacyTestDatabase();
  });

  it('starts from the old layout, without the new columns', async () => {
    expect(await columnsOf('stops')).not.toContain('stopCode');
    expect(await columnsOf('favorites')).not.toContain('stopType');
    expect(await versionOf()).toBe(0);
  });

  it('adds the post number and the vehicle type to both tables', async () => {
    await migrateDatabase(database);

    for (const table of ['stops', 'favorites'] as const) {
      expect(await columnsOf(table)).toEqual(expect.arrayContaining(['stopCode', 'stopType']));
    }
  });

  it('records the new version', async () => {
    await migrateDatabase(database);

    expect(await versionOf()).toBe(LATEST_VERSION);
  });

  it('keeps the users and their favorites', async () => {
    await insertLegacyData();

    await migrateDatabase(database);

    expect(await database.getAllAsync('SELECT id FROM users', [])).toHaveLength(1);
    const favorites = await database.getAllAsync<{ stopId: number; stopCode: string | null }>(
      'SELECT stopId, stopCode FROM favorites',
      [],
    );
    expect(favorites).toHaveLength(1);
    expect(favorites[0].stopCode).toBeNull();
  });

  it('empties the stop cache, so the list is downloaded again with the new data', async () => {
    await insertLegacyData();

    await migrateDatabase(database);

    expect(await database.getAllAsync('SELECT stopId FROM stops', [])).toEqual([]);
  });

  it('does not run twice: stops saved after the first run are kept', async () => {
    await migrateDatabase(database);
    await database.runAsync(
      'INSERT INTO stops (stopId, stopName, stopCode, stopLat, stopLon) VALUES (?, ?, ?, ?, ?)',
      [2, 'New', '07', 54.35, 18.64],
    );

    await migrateDatabase(database);

    expect(await database.getAllAsync('SELECT stopId FROM stops', [])).toHaveLength(1);
    expect(await versionOf()).toBe(LATEST_VERSION);
  });

  it('is already at the latest version for a database opened the normal way', async () => {
    const fresh = await createTestDatabase();

    expect(await versionOf(fresh)).toBe(LATEST_VERSION);
  });

  it('changes nothing when it fails after the schema change but before the version is saved', async () => {
    await insertLegacyData();
    const failing: SqlDatabase = {
      ...database,
      execAsync: async (source) => {
        await database.execAsync(source);
        // The change itself has run; now the step that records the version fails.
        if (source.startsWith('PRAGMA user_version')) {
          throw new Error('disk full');
        }
      },
    };

    await expect(migrateDatabase(failing)).rejects.toThrow('disk full');

    // Only a transaction can take back what already ran: no new columns, no lost stops.
    expect(await columnsOf('stops')).not.toContain('stopCode');
    expect(await versionOf()).toBe(0);
    expect(await database.getAllAsync('SELECT stopId FROM stops', [])).toHaveLength(1);
  });
});
