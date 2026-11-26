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

  describe('version 3 (the coordinates index)', () => {
    async function indexNames(db: SqlDatabase = database): Promise<string[]> {
      const rows = await db.getAllAsync<{ name: string }>('PRAGMA index_list(stops)', []);
      return rows.map((r) => r.name);
    }

    // The database as it is after version 2 and before version 3.
    async function atVersionTwo(): Promise<void> {
      const versionTwo = MIGRATIONS.find((m) => m.version === 2);
      await database.execAsync(versionTwo?.sql ?? '');
      await database.execAsync('PRAGMA user_version = 2');
    }

    it('creates the index on the stop coordinates', async () => {
      await migrateDatabase(database);

      expect(await indexNames()).toContain('idx_stops_coords');
    });

    it('covers the latitude first and then the longitude', async () => {
      await migrateDatabase(database);

      const columns = await database.getAllAsync<{ seqno: number; name: string }>(
        'PRAGMA index_info(idx_stops_coords)',
        [],
      );

      expect(columns.sort((a, b) => a.seqno - b.seqno).map((c) => c.name)).toEqual([
        'stopLat',
        'stopLon',
      ]);
    });

    it('has no such index before the migration', async () => {
      expect(await indexNames()).not.toContain('idx_stops_coords');
    });

    it('keeps the cached stops when it runs on a version 2 database', async () => {
      await atVersionTwo();
      await database.runAsync(
        'INSERT INTO stops (stopId, stopName, stopCode, stopLat, stopLon) VALUES (?, ?, ?, ?, ?)',
        [7, 'Cached', '03', 54.35, 18.64],
      );

      await migrateDatabase(database);

      expect(await database.getAllAsync('SELECT stopId FROM stops', [])).toHaveLength(1);
      expect(await indexNames()).toContain('idx_stops_coords');
      expect(await versionOf()).toBe(LATEST_VERSION);
    });

    it('can run twice without an error', async () => {
      await migrateDatabase(database);

      await expect(migrateDatabase(database)).resolves.toBeUndefined();
    });

    it('is part of a database opened the normal way', async () => {
      const fresh = await createTestDatabase();

      expect(await indexNames(fresh)).toContain('idx_stops_coords');
    });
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
