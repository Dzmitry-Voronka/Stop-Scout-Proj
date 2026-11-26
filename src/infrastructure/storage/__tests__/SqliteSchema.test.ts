import { SqlDatabase } from '.././SqlDatabase';
import { createTestDatabase } from '.././createTestDatabase';
import { SCHEMA_SQL } from '.././SqliteSchema';

// These tests run the real schema on a real SQLite engine (Node's, in memory).
describe('SCHEMA_SQL', () => {
  let database: SqlDatabase;

  beforeEach(async () => {
    database = await createTestDatabase();
  });

  async function insertUser(id: string, username: string): Promise<void> {
    await database.runAsync('INSERT INTO users (id, username, passwordHash) VALUES (?, ?, ?)', [
      id,
      username,
      'hash',
    ]);
  }

  async function insertFavorite(userId: string, stopId: number): Promise<void> {
    await database.runAsync(
      'INSERT INTO favorites (userId, stopId, stopName, stopLat, stopLon) VALUES (?, ?, ?, ?, ?)',
      [userId, stopId, 'Stop', 54.35, 18.64],
    );
  }

  it('creates the three tables', async () => {
    const tables = await database.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
      [],
    );

    expect(tables.map((t) => t.name)).toEqual(
      expect.arrayContaining(['favorites', 'stops', 'users']),
    );
  });

  it('can run again on an existing database without an error', async () => {
    await insertUser('u-1', 'dzmitry');

    await database.execAsync(SCHEMA_SQL);

    const users = await database.getAllAsync('SELECT id FROM users', []);
    expect(users).toHaveLength(1);
  });

  it('rejects a second user with the same username', async () => {
    await insertUser('u-1', 'dzmitry');

    await expect(insertUser('u-2', 'dzmitry')).rejects.toThrow('UNIQUE constraint failed');
  });

  it('rejects a favorite for a user that does not exist (foreign keys are on)', async () => {
    await expect(insertFavorite('nobody', 1)).rejects.toThrow('FOREIGN KEY constraint failed');
  });

  it('deletes the favorites of a deleted user (cascade works)', async () => {
    await insertUser('u-1', 'dzmitry');
    await insertFavorite('u-1', 1);

    await database.runAsync('DELETE FROM users WHERE id = ?', ['u-1']);

    expect(await database.getAllAsync('SELECT stopId FROM favorites', [])).toEqual([]);
  });

  it('rejects the same favorite stop twice for one user', async () => {
    await insertUser('u-1', 'dzmitry');
    await insertFavorite('u-1', 1);

    await expect(insertFavorite('u-1', 1)).rejects.toThrow('UNIQUE constraint failed');
  });
});
