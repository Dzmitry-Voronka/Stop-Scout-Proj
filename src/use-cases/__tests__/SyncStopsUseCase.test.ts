import { Stop } from '../../domain/entities/Stop';
import { IStopRepository } from '../../domain/repositories/IStopRepository';
import { IZtmApiRepository } from '../../domain/repositories/IZtmApiRepository';
import { Coordinates } from '../../domain/value-objects/Coordinates';
import { SyncStopsUseCase } from '../SyncStopsUseCase';

function stop(stopId: number): Stop {
  return Stop.create({
    stopId,
    stopName: `Stop ${stopId}`,
    coordinates: Coordinates.create(54.35, 18.64),
  });
}

// Mocked ports: these tests prove the cache-first logic, not real SQLite or the real API.
function stopRepositoryWith(cached: Stop[]): IStopRepository {
  return {
    getAllStops: jest.fn().mockResolvedValue(cached),
    saveStops: jest.fn().mockResolvedValue(undefined),
    getStopsInBoundingBox: jest.fn(),
    getStopsByIds: jest.fn(),
    getFavorites: jest.fn(),
    saveFavorite: jest.fn(),
    removeFavorite: jest.fn(),
  };
}

function apiReturning(stops: Stop[]): IZtmApiRepository {
  return {
    fetchStopsFromApi: jest.fn().mockResolvedValue(stops),
    fetchDepartures: jest.fn(),
  };
}

describe('SyncStopsUseCase', () => {
  describe('when the cache has stops', () => {
    it('returns the cached stops', async () => {
      const cached = [stop(1), stop(2)];
      const useCase = new SyncStopsUseCase(stopRepositoryWith(cached), apiReturning([stop(99)]));

      expect(await useCase.execute()).toEqual(cached);
    });

    it('does not call the API and does not save anything', async () => {
      const repository = stopRepositoryWith([stop(1)]);
      const api = apiReturning([stop(99)]);

      await new SyncStopsUseCase(repository, api).execute();

      expect(api.fetchStopsFromApi).not.toHaveBeenCalled();
      expect(repository.saveStops).not.toHaveBeenCalled();
    });
  });

  describe('when the cache is empty', () => {
    it('downloads the stops, saves them and returns them', async () => {
      const downloaded = [stop(10), stop(11)];
      const repository = stopRepositoryWith([]);

      const result = await new SyncStopsUseCase(repository, apiReturning(downloaded)).execute();

      expect(result).toEqual(downloaded);
      expect(repository.saveStops).toHaveBeenCalledWith(downloaded);
    });

    it('passes an API error on and saves nothing', async () => {
      const repository = stopRepositoryWith([]);
      const api: IZtmApiRepository = {
        fetchStopsFromApi: jest.fn().mockRejectedValue(new Error('offline')),
        fetchDepartures: jest.fn(),
      };

      await expect(new SyncStopsUseCase(repository, api).execute()).rejects.toThrow('offline');
      expect(repository.saveStops).not.toHaveBeenCalled();
    });
  });
});
