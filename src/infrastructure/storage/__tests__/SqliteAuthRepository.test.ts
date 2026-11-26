import { User } from '../../../domain/entities/User';
import { DuplicateUsernameError } from '../../../domain/errors/DuplicateUsernameError';
import { SqlDatabase } from '.././SqlDatabase';
import { createTestDatabase } from '.././createTestDatabase';
import { SqliteAuthRepository } from '.././SqliteAuthRepository';

// These tests run our real SQL on a real SQLite engine (Node's, in memory), not on a mock.
describe('SqliteAuthRepository', () => {
  let database: SqlDatabase;
  let repository: SqliteAuthRepository;

  beforeEach(async () => {
    database = await createTestDatabase();
    repository = new SqliteAuthRepository(async () => database);
  });

  function user(id: string, username: string): User {
    return User.create({ id, username, passwordHash: `hash-of-${username}` });
  }

  it('finds a saved user by username', async () => {
    await repository.createUser(user('u-1', 'dzmitry'));

    const found = await repository.findByUsername('dzmitry');

    expect(found?.id).toBe('u-1');
    expect(found?.username).toBe('dzmitry');
    expect(found?.passwordHash).toBe('hash-of-dzmitry');
  });

  it('returns null for an unknown username', async () => {
    expect(await repository.findByUsername('nobody')).toBeNull();
  });

  it('keeps several users apart', async () => {
    await repository.createUser(user('u-1', 'first'));
    await repository.createUser(user('u-2', 'second'));

    expect((await repository.findByUsername('second'))?.id).toBe('u-2');
  });

  it('rejects a duplicate username with DuplicateUsernameError', async () => {
    await repository.createUser(user('u-1', 'dzmitry'));

    await expect(repository.createUser(user('u-2', 'dzmitry'))).rejects.toBeInstanceOf(
      DuplicateUsernameError,
    );
  });

  it('does not report a clash on the user id as a taken username', async () => {
    await repository.createUser(user('u-1', 'first'));

    const result = repository.createUser(user('u-1', 'second'));

    await expect(result).rejects.not.toBeInstanceOf(DuplicateUsernameError);
    await expect(result).rejects.toThrow('UNIQUE constraint failed');
  });

  it('does not hide other database errors', async () => {
    const failing: SqlDatabase = {
      ...database,
      runAsync: async () => {
        throw new Error('disk full');
      },
    };

    await expect(
      new SqliteAuthRepository(async () => failing).createUser(user('u-1', 'dzmitry')),
    ).rejects.toThrow('disk full');
  });

  describe('parameterized queries', () => {
    const INJECTION = "x'; DROP TABLE users; --";

    it('treats a hostile username as plain text when searching', async () => {
      await repository.createUser(user('u-1', 'dzmitry'));

      expect(await repository.findByUsername(INJECTION)).toBeNull();
      expect(await repository.findByUsername('dzmitry')).not.toBeNull();
    });

    it('stores a hostile username as plain text and keeps the table', async () => {
      await repository.createUser(user('u-1', INJECTION));

      expect((await repository.findByUsername(INJECTION))?.id).toBe('u-1');
    });
  });
});
