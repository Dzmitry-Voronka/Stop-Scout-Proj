import { Stop, StopVehicleType } from '../../../domain/entities/Stop';
import { Coordinates } from '../../../domain/value-objects/Coordinates';
import { GeoBoundingBox } from '../../../domain/value-objects/GeoBoundingBox';
import { SqlDatabase } from '../SqlDatabase';
import { createLegacyTestDatabase, createTestDatabase } from '../createTestDatabase';
import { SqliteStopRepository } from '../SqliteStopRepository';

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

  describe('stops in a bounding box', () => {
    // A box around the centre of Gdańsk: latitude 54.3 to 54.4, longitude 18.5 to 18.7.
    const BOX = GeoBoundingBox.create({
      minLat: 54.3,
      maxLat: 54.4,
      minLon: 18.5,
      maxLon: 18.7,
      zoomLevel: 16,
    });

    function stopAt(stopId: number, stopName: string, latitude: number, longitude: number): Stop {
      return Stop.create({
        stopId,
        stopName,
        coordinates: Coordinates.create(latitude, longitude),
      });
    }

    async function idsInBox(box: GeoBoundingBox = BOX): Promise<number[]> {
      return (await repository.getStopsInBoundingBox(box))
        .map((s) => s.stopId)
        .sort((a, b) => a - b);
    }

    it('returns the stops inside and leaves out the stops outside', async () => {
      await repository.saveStops([
        stopAt(1, 'Inside', 54.35, 18.6),
        stopAt(2, 'South', 54.2, 18.6),
        stopAt(3, 'North', 54.5, 18.6),
        stopAt(4, 'West', 54.35, 18.4),
        stopAt(5, 'East', 54.35, 18.8),
      ]);

      expect(await idsInBox()).toEqual([1]);
    });

    it('counts a stop exactly on the border and on the corners as inside', async () => {
      await repository.saveStops([
        stopAt(1, 'Corner south-west', 54.3, 18.5),
        stopAt(2, 'Corner north-east', 54.4, 18.7),
        stopAt(3, 'Edge', 54.3, 18.6),
      ]);

      expect(await idsInBox()).toEqual([1, 2, 3]);
    });

    it('leaves out a stop that is only just outside the border', async () => {
      await repository.saveStops([
        stopAt(1, 'Just south', 54.3 - 0.000001, 18.6),
        stopAt(2, 'Just east', 54.35, 18.7 + 0.000001),
      ]);

      expect(await idsInBox()).toEqual([]);
    });

    it('returns an empty list when there are no stops in the area', async () => {
      await repository.saveStops([stopAt(1, 'Far away', 50, 20)]);

      expect(await repository.getStopsInBoundingBox(BOX)).toEqual([]);
    });

    it('returns an empty list when nothing is cached', async () => {
      expect(await repository.getStopsInBoundingBox(BOX)).toEqual([]);
    });

    it('returns the stops sorted by name', async () => {
      await repository.saveStops([
        stopAt(1, 'Oliwa', 54.35, 18.6),
        stopAt(2, 'Brzeźno', 54.36, 18.61),
        stopAt(3, 'Jelitkowo', 54.37, 18.62),
      ]);

      const names = (await repository.getStopsInBoundingBox(BOX)).map((s) => s.stopName);

      expect(names).toEqual(['Brzeźno', 'Jelitkowo', 'Oliwa']);
    });

    it('returns the whole stop with its post number, vehicle type and coordinates', async () => {
      await repository.saveStops([
        Stop.create({
          stopId: 1013,
          stopName: 'Dworzec Główny',
          stopCode: '07',
          vehicleType: 'bus',
          coordinates: Coordinates.create(54.35, 18.6),
        }),
      ]);

      const [found] = await repository.getStopsInBoundingBox(BOX);

      expect(found.stopCode).toBe('07');
      expect(found.vehicleType).toBe('bus');
      expect(found.coordinates.equals(Coordinates.create(54.35, 18.6))).toBe(true);
    });

    it('does not look at the zoom level: that rule belongs to the caller', async () => {
      await repository.saveStops([stopAt(1, 'Inside', 54.35, 18.6)]);
      const zoomedOut = GeoBoundingBox.create({
        minLat: 54.3,
        maxLat: 54.4,
        minLon: 18.5,
        maxLon: 18.7,
        zoomLevel: 3,
      });

      expect(await idsInBox(zoomedOut)).toEqual([1]);
    });

    it('uses a box that is only a point', async () => {
      await repository.saveStops([
        stopAt(1, 'Exactly here', 54.35, 18.6),
        stopAt(2, 'Next to it', 54.35, 18.61),
      ]);
      const point = GeoBoundingBox.create({
        minLat: 54.35,
        maxLat: 54.35,
        minLon: 18.6,
        maxLon: 18.6,
        zoomLevel: 18,
      });

      expect(await idsInBox(point)).toEqual([1]);
    });

    describe('the index', () => {
      // The plan SQLite makes for the query this repository really sends.
      async function planFor(db: SqlDatabase): Promise<string> {
        let sentSql = '';
        let sentParams: (string | number | null)[] = [];
        const spying: SqlDatabase = {
          ...db,
          getAllAsync: async <T>(source: string, params: (string | number | null)[]) => {
            sentSql = source;
            sentParams = params;
            return db.getAllAsync<T>(source, params);
          },
        };
        await new SqliteStopRepository(async () => spying).getStopsInBoundingBox(BOX);
        const plan = await db.getAllAsync<{ detail: string }>(
          `EXPLAIN QUERY PLAN ${sentSql}`,
          sentParams,
        );
        return plan.map((row) => row.detail).join(' | ');
      }

      it('makes SQLite search the index and not read the whole table', async () => {
        // Many stops, so the plan is made for a real table.
        await repository.saveStops(
          Array.from({ length: 300 }, (_, i) =>
            stopAt(i + 1, `Stop ${i + 1}`, 54.2 + (i % 40) / 100, 18.4 + (i % 30) / 100),
          ),
        );

        const plan = await planFor(database);

        expect(plan).toContain('USING INDEX idx_stops_coords');
        // The range on the latitude (the first column of the index) is what SQLite jumps to.
        expect(plan).toContain('stopLat>?');
        expect(plan).not.toContain('SCAN stops');
      });

      it('would read the whole table without the index (so the check above can fail)', async () => {
        const withoutIndex = createLegacyTestDatabase();
        await withoutIndex.execAsync(
          'ALTER TABLE stops ADD COLUMN stopCode TEXT; ALTER TABLE stops ADD COLUMN stopType TEXT;',
        );

        const plan = await planFor(withoutIndex);

        expect(plan).toContain('SCAN stops');
        expect(plan).not.toContain('idx_stops_coords');
      });
    });
  });

  describe('stops by id', () => {
    beforeEach(async () => {
      await repository.saveStops([
        stop(1, 'Zacisze', undefined, '02'),
        stop(2, 'Aleja', undefined, '01'),
        stop(3, 'Morska', undefined, '03', 'tram'),
      ]);
    });

    it('returns only the stops with the given ids', async () => {
      const found = await repository.getStopsByIds([3, 1]);

      expect(found.map((s) => s.stopId).sort()).toEqual([1, 3]);
    });

    it('returns the stops sorted by name, whatever the order of the ids', async () => {
      const found = await repository.getStopsByIds([3, 1, 2]);

      expect(found.map((s) => s.stopName)).toEqual(['Aleja', 'Morska', 'Zacisze']);
    });

    it('returns the whole stop with its post number, vehicle type and position', async () => {
      const [found] = await repository.getStopsByIds([3]);

      expect(found.stopCode).toBe('03');
      expect(found.vehicleType).toBe('tram');
      expect(found.coordinates.equals(Coordinates.create(54.353, 18.64))).toBe(true);
    });

    it('leaves out an id that is not cached', async () => {
      const found = await repository.getStopsByIds([2, 999]);

      expect(found.map((s) => s.stopId)).toEqual([2]);
    });

    it('returns an empty list for no ids, without touching the database', async () => {
      const failing = new SqliteStopRepository(async () => {
        throw new Error('the database must not be opened');
      });

      expect(await failing.getStopsByIds([])).toEqual([]);
    });

    it('returns an empty list when none of the ids is cached', async () => {
      expect(await repository.getStopsByIds([500, 501])).toEqual([]);
    });

    it('returns a stop once even if its id is given twice', async () => {
      const found = await repository.getStopsByIds([2, 2]);

      expect(found).toHaveLength(1);
    });

    it('handles many ids at once', async () => {
      const ids = Array.from({ length: 200 }, (_, index) => index + 1);

      const found = await repository.getStopsByIds(ids);

      expect(found).toHaveLength(3);
    });

    it('treats the ids as values, never as SQL', async () => {
      // A number can not carry SQL, and the ids go through placeholders anyway: the table survives.
      await repository.getStopsByIds([1, 2]);

      expect(await repository.getAllStops()).toHaveLength(3);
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
