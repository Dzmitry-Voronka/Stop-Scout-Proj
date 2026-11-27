import { Stop } from '../../domain/entities/Stop';
import { IStopRepository } from '../../domain/repositories/IStopRepository';
import { Coordinates } from '../../domain/value-objects/Coordinates';
import { GeoBoundingBox } from '../../domain/value-objects/GeoBoundingBox';
import { GetStopsInAreaUseCase } from '../GetStopsInAreaUseCase';

function stop(stopId: number): Stop {
  return Stop.create({
    stopId,
    stopName: `Stop ${stopId}`,
    coordinates: Coordinates.create(54.35, 18.64),
  });
}

function boxAtZoom(zoomLevel: number): GeoBoundingBox {
  return GeoBoundingBox.create({
    minLat: 54.34,
    maxLat: 54.36,
    minLon: 18.63,
    maxLon: 18.65,
    zoomLevel,
  });
}

// Mocked port: these tests prove the zoom rule, not SQLite (that is tested in its own suite).
function stopRepositoryReturning(stops: Stop[]): IStopRepository {
  return {
    getAllStops: jest.fn(),
    saveStops: jest.fn(),
    getStopsInBoundingBox: jest.fn().mockResolvedValue(stops),
    getStopsByIds: jest.fn(),
    getFavorites: jest.fn(),
    saveFavorite: jest.fn(),
    removeFavorite: jest.fn(),
  };
}

describe('GetStopsInAreaUseCase', () => {
  describe('when the map is zoomed in enough', () => {
    it('returns the stops from the repository', async () => {
      const inArea = [stop(1), stop(2)];
      const useCase = new GetStopsInAreaUseCase(stopRepositoryReturning(inArea));

      expect(await useCase.execute(boxAtZoom(GeoBoundingBox.MIN_ZOOM_FOR_MARKERS))).toEqual(inArea);
    });

    it('asks the repository with exactly the given box', async () => {
      const repository = stopRepositoryReturning([]);
      const box = boxAtZoom(17);

      await new GetStopsInAreaUseCase(repository).execute(box);

      expect(repository.getStopsInBoundingBox).toHaveBeenCalledTimes(1);
      expect(repository.getStopsInBoundingBox).toHaveBeenCalledWith(box);
    });
  });

  describe('when the map is zoomed out', () => {
    it('returns an empty list even if the repository has stops', async () => {
      const useCase = new GetStopsInAreaUseCase(stopRepositoryReturning([stop(1)]));

      expect(await useCase.execute(boxAtZoom(GeoBoundingBox.MIN_ZOOM_FOR_MARKERS - 1))).toEqual([]);
    });

    it('does not ask the repository at all', async () => {
      const repository = stopRepositoryReturning([stop(1)]);

      await new GetStopsInAreaUseCase(repository).execute(boxAtZoom(10));

      expect(repository.getStopsInBoundingBox).not.toHaveBeenCalled();
    });
  });

  it('passes a repository failure on to the caller', async () => {
    const repository = stopRepositoryReturning([]);
    jest.mocked(repository.getStopsInBoundingBox).mockRejectedValue(new Error('db failed'));

    await expect(new GetStopsInAreaUseCase(repository).execute(boxAtZoom(16))).rejects.toThrow(
      'db failed',
    );
  });
});
