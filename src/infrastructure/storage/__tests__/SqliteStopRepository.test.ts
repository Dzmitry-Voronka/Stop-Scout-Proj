import { Stop, StopVehicleType } from '../../../domain/entities/Stop';
import { Coordinates } from '../../../domain/value-objects/Coordinates';
import { SqlDatabase } from '.././SqlDatabase';
import { createTestDatabase } from '.././createTestDatabase';
import { SqliteStopRepository } from '.././SqliteStopRepository';

// These tests run our real SQL on a real SQLite engine (Node's, in memory), not on a mock.
function stop(
  stopId: number,
  stopName: string,
  stopDesc?: string,
  stopCode?: string,
  vehicleType?: StopVehicleType,
): Stop {
  return Stop.create({
    stopId,
    stopName,
    stopDesc,
    stopCode,
    vehicleType,
    coordinates: Coordinates.create(54.35 + stopId / 1000, 18.64),
  });
}

describe('SqliteStopRepository', () => {
  let database: SqlDatabase;
  let repository: SqliteStopRepository;

  beforeEach(async () => {
    database = await createTestDatabase();
    repository = new SqliteStopRepository(async () => database);
    await database.runAsync('INSERT INTO users (id, username, passwordHash) VALUES (?, ?, ?)', [
      'u-1',
      'first',
      'hash',
    ]);
    await database.runAsync('INSERT INTO users (id, username, passwordHash) VALUES (?, ?, ?)', [
      'u-2',
      'second',
      'hash',
    ]);
  });

  describe('stops cache', () => {
    it('is empty at the start', async () => {
      expect(await repository.getAllStops()).toEqual([]);
    });

    it('returns the saved stops with all their values', async () => {
      await repository.saveStops([stop(2072, 'Wyspiańskiego', 'Wyspiańskiego 02')]);

      const [saved] = await repository.getAllStops();

      expect(saved.stopId).toBe(2072);
      expect(saved.stopName).toBe('Wyspiańskiego');
      expect(saved.stopDesc).toBe('Wyspiańskiego 02');
      expect(saved.coordinates.equals(Coordinates.create(54.35 + 2.072, 18.64))).toBe(true);
    });

    it('keeps a missing description missing', async () => {
      await repository.saveStops([stop(1, 'No description')]);

      expect((await repository.getAllStops())[0].stopDesc).toBeUndefined();
    });

    it('keeps the post number and the vehicle type of a stop', async () => {
      await repository.saveStops([stop(1, 'Dworzec Główny', undefined, '07', 'bus-and-tram')]);

      const [saved] = await repository.getAllStops();

      expect(saved.stopCode).toBe('07');
      expect(saved.vehicleType).toBe('bus-and-tram');
    });

    it('keeps a stop without a post number and a vehicle type that way', async () => {
      await repository.saveStops([stop(1, 'Plain')]);

      const [saved] = await repository.getAllStops();

      expect(saved.stopCode).toBeUndefined();
      expect(saved.vehicleType).toBeUndefined();
    });

    it('keeps the posts of one stop name apart', async () => {
      await repository.saveStops([
        stop(1013, 'Dworzec Główny', undefined, '18', 'bus'),
        stop(1014, 'Dworzec Główny', undefined, '05', 'bus'),
      ]);

      const stops = await repository.getAllStops();

      expect(stops.map((s) => s.stopCode).sort()).toEqual(['05', '18']);
    });

    it('returns the stops sorted by name', async () => {
      // The id order (1, 2, 3) is the opposite of the name order, so only a real sort passes.
      await repository.saveStops([stop(1, 'Oliwa'), stop(2, 'Jelitkowo'), stop(3, 'Brzeźno')]);

      const names = (await repository.getAllStops()).map((s) => s.stopName);

      expect(names).toEqual(['Brzeźno', 'Jelitkowo', 'Oliwa']);
    });

    it('replaces a stop that is saved again instead of duplicating it', async () => {
      await repository.saveStops([stop(1, 'Old name')]);
      await repository.saveStops([stop(1, 'New name')]);

      const stops = await repository.getAllStops();

      expect(stops.map((s) => s.stopName)).toEqual(['New name']);
    });

    it('accepts an empty list', async () => {
      await expect(repository.saveStops([])).resolves.toBeUndefined();
    });

    it('saves nothing when one insert fails halfway (all or nothing)', async () => {
      let calls = 0;
      const failingOnThird: SqlDatabase = {
        ...database,
        runAsync: async (source, params) => {
          calls += 1;
          if (calls === 3) {
            throw new Error('disk full');
          }
          return database.runAsync(source, params);
        },
      };
      const failing = new SqliteStopRepository(async () => failingOnThird);

      await expect(failing.saveStops([stop(1, 'A'), stop(2, 'B'), stop(3, 'C')])).rejects.toThrow(
        'disk full',
      );

      expect(await repository.getAllStops()).toEqual([]);
    });

    it('stores a hostile stop name as plain text', async () => {
      await repository.saveStops([stop(1, "x'); DROP TABLE stops; --")]);

      expect((await repository.getAllStops())[0].stopName).toBe("x'); DROP TABLE stops; --");
    });
  });

  describe('favorites', () => {
    it('is empty at the start', async () => {
      expect(await repository.getFavorites('u-1')).toEqual([]);
    });

    it('returns a saved favorite with all its values', async () => {
      await repository.saveFavorite('u-1', stop(2072, 'Wyspiańskiego', 'Wyspiańskiego 02'));

      const [favorite] = await repository.getFavorites('u-1');

      expect(favorite.stopId).toBe(2072);
      expect(favorite.stopName).toBe('Wyspiańskiego');
      expect(favorite.stopDesc).toBe('Wyspiańskiego 02');
      expect(favorite.coordinates.equals(Coordinates.create(54.35 + 2.072, 18.64))).toBe(true);
    });

    it('keeps the post number and the vehicle type of a favorite', async () => {
      await repository.saveFavorite('u-1', stop(5, 'Oliwa', undefined, '03', 'tram'));

      const [favorite] = await repository.getFavorites('u-1');

      expect(favorite.stopCode).toBe('03');
      expect(favorite.vehicleType).toBe('tram');
    });

    it('keeps the favorites of each user apart', async () => {
      await repository.saveFavorite('u-1', stop(1, 'Mine'));
      await repository.saveFavorite('u-2', stop(2, 'Theirs'));

      expect((await repository.getFavorites('u-1')).map((s) => s.stopId)).toEqual([1]);
      expect((await repository.getFavorites('u-2')).map((s) => s.stopId)).toEqual([2]);
    });

    it('does not duplicate a favorite that is added twice', async () => {
      await repository.saveFavorite('u-1', stop(1, 'Stop'));
      await repository.saveFavorite('u-1', stop(1, 'Stop'));

      expect(await repository.getFavorites('u-1')).toHaveLength(1);
    });

    it('returns favorites sorted by name', async () => {
      // The id order is the opposite of the name order, so only a real sort passes.
      await repository.saveFavorite('u-1', stop(1, 'Oliwa'));
      await repository.saveFavorite('u-1', stop(2, 'Brzeźno'));

      expect((await repository.getFavorites('u-1')).map((s) => s.stopName)).toEqual([
        'Brzeźno',
        'Oliwa',
      ]);
    });

    it('removes only the chosen favorite of the chosen user', async () => {
      await repository.saveFavorite('u-1', stop(1, 'A'));
      await repository.saveFavorite('u-1', stop(2, 'B'));
      await repository.saveFavorite('u-2', stop(1, 'A'));

      await repository.removeFavorite('u-1', 1);

      expect((await repository.getFavorites('u-1')).map((s) => s.stopId)).toEqual([2]);
      expect((await repository.getFavorites('u-2')).map((s) => s.stopId)).toEqual([1]);
    });

    it('does nothing when the favorite to remove does not exist', async () => {
      await expect(repository.removeFavorite('u-1', 999)).resolves.toBeUndefined();
    });

    it('rejects a favorite for a user that does not exist', async () => {
      await expect(repository.saveFavorite('nobody', stop(1, 'A'))).rejects.toThrow(
        'FOREIGN KEY constraint failed',
      );
    });

    it('does not touch the stops cache', async () => {
      await repository.saveFavorite('u-1', stop(1, 'A'));

      expect(await repository.getAllStops()).toEqual([]);
    });
  });
});
