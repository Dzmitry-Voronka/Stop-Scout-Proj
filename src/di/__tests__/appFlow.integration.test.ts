import { Stop } from '../../domain/entities/Stop';
import { User } from '../../domain/entities/User';
import { IIdGenerator } from '../../domain/repositories/IIdGenerator';
import { Coordinates } from '../../domain/value-objects/Coordinates';
import { BcryptPasswordHasher } from '../../infrastructure/security/BcryptPasswordHasher';
import { SqlDatabase } from '../../infrastructure/storage/SqlDatabase';
import { SqliteAuthRepository } from '../../infrastructure/storage/SqliteAuthRepository';
import { SqliteStopRepository } from '../../infrastructure/storage/SqliteStopRepository';
import { createTestDatabase } from '../../infrastructure/storage/createTestDatabase';
import { createAppStore } from '../../store/createAppStore';
import { AuthError } from '../../use-cases/AuthError';
import { LoginUserUseCase } from '../../use-cases/LoginUserUseCase';
import { RegisterUserUseCase } from '../../use-cases/RegisterUserUseCase';

// These tests connect the real pieces behind the account and favorites screens: the use cases, the
// real bcrypt hasher, the real SQL on a real SQLite engine (Node's, in memory) and the store.
// Not covered here: the phone's native SQLite, expo-crypto and the screens themselves.
describe('account and favorites flow', () => {
  let database: SqlDatabase;
  let register: RegisterUserUseCase;
  let login: LoginUserUseCase;
  let stopRepository: SqliteStopRepository;

  function stop(stopId: number, stopName: string): Stop {
    return Stop.create({ stopId, stopName, coordinates: Coordinates.create(54.35, 18.64) });
  }

  beforeEach(async () => {
    database = await createTestDatabase();
    const authRepository = new SqliteAuthRepository(async () => database);
    stopRepository = new SqliteStopRepository(async () => database);
    const hasher = new BcryptPasswordHasher();
    let counter = 0;
    const ids: IIdGenerator = { generate: () => `user-${(counter += 1)}` };
    register = new RegisterUserUseCase(authRepository, hasher, ids);
    login = new LoginUserUseCase(authRepository, hasher);
  });

  describe('registration and login', () => {
    it('lets a registered user log in with the same password', async () => {
      const registered = await register.execute('dzmitry', 'secret');

      const loggedIn = await login.execute('dzmitry', 'secret');

      expect(loggedIn.id).toBe(registered.id);
      expect(loggedIn.username).toBe('dzmitry');
    });

    it('stores a bcrypt hash and never the plain password', async () => {
      await register.execute('dzmitry', 'secret');

      const row = await database.getFirstAsync<{ passwordHash: string }>(
        'SELECT passwordHash FROM users WHERE username = ?',
        ['dzmitry'],
      );

      expect(row?.passwordHash).toMatch(/^\$2[aby]\$10\$/);
      expect(row?.passwordHash).not.toContain('secret');
    });

    it('rejects a wrong password with our message', async () => {
      await register.execute('dzmitry', 'secret');

      const result = login.execute('dzmitry', 'wrong-one');

      await expect(result).rejects.toBeInstanceOf(AuthError);
      await expect(result).rejects.toThrow('Nieprawidłowy login lub hasło.');
    });

    it('gives the same message for a login that does not exist', async () => {
      await expect(login.execute('nobody', 'secret')).rejects.toThrow(
        'Nieprawidłowy login lub hasło.',
      );
    });

    it('rejects a second registration with the same login', async () => {
      await register.execute('dzmitry', 'secret');

      await expect(register.execute('dzmitry', 'other-pass')).rejects.toThrow('już istnieje');

      const rows = await database.getAllAsync('SELECT id FROM users', []);
      expect(rows).toHaveLength(1);
    });

    it('does not let the second registration take over the first account', async () => {
      await register.execute('dzmitry', 'secret');
      await register.execute('dzmitry', 'other-pass').catch(() => undefined);

      await expect(login.execute('dzmitry', 'other-pass')).rejects.toBeInstanceOf(AuthError);
      await expect(login.execute('dzmitry', 'secret')).resolves.toBeDefined();
    });
  });

  describe('favorites of a logged-in user', () => {
    it('are saved in the database and found again by a new store', async () => {
      const user = await register.execute('dzmitry', 'secret');
      const store = createAppStore(stopRepository);
      store.getState().login(user);

      await store.getState().addFavoriteOptimistic(stop(2072, 'Wyspiańskiego'));

      const reopened = createAppStore(stopRepository);
      reopened.getState().login(await login.execute('dzmitry', 'secret'));
      await reopened.getState().loadFavorites();
      expect(reopened.getState().favoriteStops.map((s) => s.stopName)).toEqual(['Wyspiańskiego']);
    });

    it('are removed from the database too', async () => {
      const user = await register.execute('dzmitry', 'secret');
      const store = createAppStore(stopRepository);
      store.getState().login(user);
      await store.getState().addFavoriteOptimistic(stop(1, 'A'));

      await store.getState().removeFavoriteOptimistic(1);

      expect(await stopRepository.getFavorites(user.id)).toEqual([]);
    });

    it('belong to one user only', async () => {
      const first = await register.execute('first', 'secret');
      const second = await register.execute('second', 'secret');
      const store = createAppStore(stopRepository);
      store.getState().login(first);
      await store.getState().addFavoriteOptimistic(stop(1, 'Mine'));

      expect(await stopRepository.getFavorites(second.id)).toEqual([]);
    });

    it('are rolled back, with a message, when the database refuses them', async () => {
      // This user is not in the database, so the foreign key refuses the favorite.
      const ghost = User.create({ id: 'not-in-database', username: 'ghost', passwordHash: 'h' });
      const store = createAppStore(stopRepository);
      store.getState().login(ghost);

      await store.getState().addFavoriteOptimistic(stop(1, 'A'));

      expect(store.getState().favoriteStops).toEqual([]);
      expect(store.getState().favoritesError).toBe(
        'Nie udało się zapisać ulubionego przystanku. Zmiana została cofnięta.',
      );
    });
  });
});
