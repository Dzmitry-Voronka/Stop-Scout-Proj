import { Stop } from '../../domain/entities/Stop';
import { User } from '../../domain/entities/User';
import { IStopRepository } from '../../domain/repositories/IStopRepository';
import { Coordinates } from '../../domain/value-objects/Coordinates';
import { AppStore, createAppStore } from '../createAppStore';

// The repository is a fake that these tests control, so they prove the store logic (immediate
// update, rollback, messages) and not real SQLite.
function stop(stopId: number, stopName = `Stop ${stopId}`): Stop {
  return Stop.create({ stopId, stopName, coordinates: Coordinates.create(54.35, 18.64) });
}

function user(id: string): User {
  return User.create({ id, username: `name-${id}`, passwordHash: 'secret-hash' });
}

// A promise that the test settles by hand, to stop a "save" halfway.
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function fakeRepository(overrides: Partial<IStopRepository> = {}): IStopRepository {
  return {
    getAllStops: jest.fn(),
    saveStops: jest.fn(),
    getStopsInBoundingBox: jest.fn(),
    getStopsByIds: jest.fn(),
    getFavorites: jest.fn().mockResolvedValue([]),
    saveFavorite: jest.fn().mockResolvedValue(undefined),
    removeFavorite: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('createAppStore', () => {
  let repository: IStopRepository;
  let store: AppStore;

  function logIn(id = 'u-1') {
    store.getState().login(user(id));
  }

  beforeEach(() => {
    repository = fakeRepository();
    store = createAppStore(repository);
  });

  describe('user', () => {
    it('starts with nobody logged in', () => {
      expect(store.getState().user).toBeNull();
      expect(store.getState().favoriteStops).toEqual([]);
    });

    it('keeps the id and username of the user, and not the password hash', () => {
      logIn();

      expect(store.getState().user).toEqual({ id: 'u-1', username: 'name-u-1' });
      expect(JSON.stringify(store.getState())).not.toContain('secret-hash');
    });

    it('clears the user, the favorites and the message on logout', async () => {
      logIn();
      await store.getState().addFavoriteOptimistic(stop(1));

      store.getState().logout();

      expect(store.getState().user).toBeNull();
      expect(store.getState().favoriteStops).toEqual([]);
      expect(store.getState().favoritesError).toBeNull();
    });
  });

  describe('loadFavorites', () => {
    it('loads the favorites of the logged-in user', async () => {
      repository = fakeRepository({
        getFavorites: jest.fn().mockResolvedValue([stop(1), stop(2)]),
      });
      store = createAppStore(repository);
      logIn('u-7');

      await store.getState().loadFavorites();

      expect(repository.getFavorites).toHaveBeenCalledWith('u-7');
      expect(store.getState().favoriteStops.map((s) => s.stopId)).toEqual([1, 2]);
    });

    it('does nothing when nobody is logged in', async () => {
      await store.getState().loadFavorites();

      expect(repository.getFavorites).not.toHaveBeenCalled();
    });

    it('keeps the list and shows a message when loading fails', async () => {
      repository = fakeRepository({ getFavorites: jest.fn().mockRejectedValue(new Error('disk')) });
      store = createAppStore(repository);
      logIn();

      await store.getState().loadFavorites();

      expect(store.getState().favoritesError).toBe('Nie udało się wczytać ulubionych przystanków.');
      expect(store.getState().favoriteStops).toEqual([]);
    });

    it('ignores the answer when the user logged out while it was loading', async () => {
      const pending = deferred<Stop[]>();
      repository = fakeRepository({ getFavorites: jest.fn().mockReturnValue(pending.promise) });
      store = createAppStore(repository);
      logIn();

      const loading = store.getState().loadFavorites();
      store.getState().logout();
      pending.resolve([stop(1)]);
      await loading;

      expect(store.getState().favoriteStops).toEqual([]);
    });
  });

  describe('addFavoriteOptimistic', () => {
    it('shows the favorite at once, before the save has finished', async () => {
      const pending = deferred<void>();
      repository = fakeRepository({ saveFavorite: jest.fn().mockReturnValue(pending.promise) });
      store = createAppStore(repository);
      logIn();

      const saving = store.getState().addFavoriteOptimistic(stop(1));

      expect(store.getState().favoriteStops.map((s) => s.stopId)).toEqual([1]);
      pending.resolve();
      await saving;
    });

    it('saves the favorite for the logged-in user in the background', async () => {
      logIn('u-9');

      await store.getState().addFavoriteOptimistic(stop(5, 'Oliwa'));

      expect(repository.saveFavorite).toHaveBeenCalledWith(
        'u-9',
        expect.objectContaining({ stopId: 5 }),
      );
    });

    it('keeps the favorite and shows no message when the save works', async () => {
      logIn();

      await store.getState().addFavoriteOptimistic(stop(1));

      expect(store.getState().favoriteStops.map((s) => s.stopId)).toEqual([1]);
      expect(store.getState().favoritesError).toBeNull();
    });

    it('rolls back and tells the user when the save fails', async () => {
      repository = fakeRepository({ saveFavorite: jest.fn().mockRejectedValue(new Error('disk')) });
      store = createAppStore(repository);
      logIn();

      await store.getState().addFavoriteOptimistic(stop(1));

      expect(store.getState().favoriteStops).toEqual([]);
      expect(store.getState().favoritesError).toBe(
        'Nie udało się zapisać ulubionego przystanku. Zmiana została cofnięta.',
      );
    });

    it('does not show the raw error text', async () => {
      repository = fakeRepository({
        saveFavorite: jest.fn().mockRejectedValue(new Error('SQLITE_FULL: secret detail')),
      });
      store = createAppStore(repository);
      logIn();

      await store.getState().addFavoriteOptimistic(stop(1));

      expect(store.getState().favoritesError).not.toContain('SQLITE');
    });

    it('undoes only the failed stop when two changes overlap', async () => {
      const first = deferred<void>();
      repository = fakeRepository({
        saveFavorite: jest.fn().mockReturnValueOnce(first.promise).mockResolvedValueOnce(undefined),
      });
      store = createAppStore(repository);
      logIn();

      const savingFirst = store.getState().addFavoriteOptimistic(stop(1));
      await store.getState().addFavoriteOptimistic(stop(2));
      first.reject(new Error('disk'));
      await savingFirst;

      expect(store.getState().favoriteStops.map((s) => s.stopId)).toEqual([2]);
    });

    it('does not add a stop that is already a favorite', async () => {
      logIn();
      await store.getState().addFavoriteOptimistic(stop(1));

      await store.getState().addFavoriteOptimistic(stop(1));

      expect(store.getState().favoriteStops).toHaveLength(1);
      expect(repository.saveFavorite).toHaveBeenCalledTimes(1);
    });

    it('does nothing when nobody is logged in', async () => {
      await store.getState().addFavoriteOptimistic(stop(1));

      expect(store.getState().favoriteStops).toEqual([]);
      expect(repository.saveFavorite).not.toHaveBeenCalled();
    });

    it("leaves the next user's list alone when the failure comes after a logout", async () => {
      const pending = deferred<void>();
      // Only the first save (of the first user) is held back; the second user's save works.
      repository = fakeRepository({
        saveFavorite: jest.fn().mockReturnValueOnce(pending.promise).mockResolvedValue(undefined),
      });
      store = createAppStore(repository);
      logIn('u-1');

      const saving = store.getState().addFavoriteOptimistic(stop(1));
      store.getState().logout();
      logIn('u-2');
      await store.getState().addFavoriteOptimistic(stop(2));
      pending.reject(new Error('disk'));
      await saving;

      expect(store.getState().favoriteStops.map((s) => s.stopId)).toEqual([2]);
      expect(store.getState().favoritesError).toBeNull();
    });

    it('clears an old message when a new change starts', async () => {
      repository = fakeRepository({
        saveFavorite: jest
          .fn()
          .mockRejectedValueOnce(new Error('disk'))
          .mockResolvedValue(undefined),
      });
      store = createAppStore(repository);
      logIn();
      await store.getState().addFavoriteOptimistic(stop(1));
      expect(store.getState().favoritesError).not.toBeNull();

      await store.getState().addFavoriteOptimistic(stop(1));

      expect(store.getState().favoritesError).toBeNull();
    });
  });

  describe('removeFavoriteOptimistic', () => {
    async function withFavorites(...stops: Stop[]) {
      logIn();
      for (const s of stops) {
        await store.getState().addFavoriteOptimistic(s);
      }
    }

    it('removes the favorite at once, before the database has finished', async () => {
      const pending = deferred<void>();
      repository = fakeRepository({ removeFavorite: jest.fn().mockReturnValue(pending.promise) });
      store = createAppStore(repository);
      await withFavorites(stop(1), stop(2));

      const removing = store.getState().removeFavoriteOptimistic(1);

      expect(store.getState().favoriteStops.map((s) => s.stopId)).toEqual([2]);
      pending.resolve();
      await removing;
    });

    it('removes it from the database for the logged-in user', async () => {
      await withFavorites(stop(1));

      await store.getState().removeFavoriteOptimistic(1);

      expect(repository.removeFavorite).toHaveBeenCalledWith('u-1', 1);
    });

    it('puts the favorite back and tells the user when removing fails', async () => {
      repository = fakeRepository({
        removeFavorite: jest.fn().mockRejectedValue(new Error('disk')),
      });
      store = createAppStore(repository);
      await withFavorites(stop(1), stop(2));

      await store.getState().removeFavoriteOptimistic(1);

      expect(
        store
          .getState()
          .favoriteStops.map((s) => s.stopId)
          .sort(),
      ).toEqual([1, 2]);
      expect(store.getState().favoritesError).toBe(
        'Nie udało się usunąć ulubionego przystanku. Zmiana została cofnięta.',
      );
    });

    it('does nothing for a stop that is not a favorite', async () => {
      await withFavorites(stop(1));

      await store.getState().removeFavoriteOptimistic(99);

      expect(repository.removeFavorite).not.toHaveBeenCalled();
      expect(store.getState().favoriteStops).toHaveLength(1);
    });

    it('does nothing when nobody is logged in', async () => {
      await store.getState().removeFavoriteOptimistic(1);

      expect(repository.removeFavorite).not.toHaveBeenCalled();
    });
  });

  describe('clearFavoritesError', () => {
    it('removes the message', async () => {
      repository = fakeRepository({ saveFavorite: jest.fn().mockRejectedValue(new Error('disk')) });
      store = createAppStore(repository);
      logIn();
      await store.getState().addFavoriteOptimistic(stop(1));

      store.getState().clearFavoritesError();

      expect(store.getState().favoritesError).toBeNull();
    });
  });
});
