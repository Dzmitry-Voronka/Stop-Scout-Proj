import { Departure } from '../../domain/entities/Departure';
import { Stop } from '../../domain/entities/Stop';
import { IStopRepository } from '../../domain/repositories/IStopRepository';
import { Coordinates } from '../../domain/value-objects/Coordinates';
import { DepartureDelay } from '../../domain/value-objects/DepartureDelay';
import { RouteNumber } from '../../domain/value-objects/RouteNumber';
import { GetStopGroupDeparturesUseCase } from '../GetStopGroupDeparturesUseCase';

const NOW = new Date('2026-10-15T12:00:00Z');
const MS_PER_MINUTE = 60 * 1000;

function post(stopId: number, stopCode?: string): Stop {
  return Stop.create({
    stopId,
    stopName: 'Dworzec Główny',
    stopCode,
    coordinates: Coordinates.create(54.35, 18.64),
  });
}

function departure(id: string, minutes: number, route = 8): Departure {
  return Departure.create({
    id,
    routeNumber: RouteNumber.create(route),
    headsign: 'Test',
    departureTime: new Date(NOW.getTime() + minutes * MS_PER_MINUTE),
    delay: DepartureDelay.create(0),
  });
}

// Mocked ports: these tests prove how the lists are merged, not SQLite and not the real API.
function stopRepositoryWith(cached: Stop[]): IStopRepository {
  return {
    getAllStops: jest.fn(),
    saveStops: jest.fn(),
    getStopsInBoundingBox: jest.fn(),
    getStopsByIds: jest.fn().mockResolvedValue(cached),
    getFavorites: jest.fn(),
    saveFavorite: jest.fn(),
    removeFavorite: jest.fn(),
  };
}

function departuresFor(byPost: Record<number, Departure[] | Error>) {
  return {
    execute: jest.fn(async (stopId: number) => {
      const result = byPost[stopId];
      if (result instanceof Error) {
        throw result;
      }
      return result ?? [];
    }),
  };
}

describe('GetStopGroupDeparturesUseCase', () => {
  it('merges the departures of all posts, earliest first', async () => {
    const useCase = new GetStopGroupDeparturesUseCase(
      stopRepositoryWith([post(1, '01'), post(2, '02')]),
      departuresFor({
        1: [departure('a', 10), departure('c', 30)],
        2: [departure('b', 20), departure('d', 5)],
      }),
    );

    const { departures } = await useCase.execute([1, 2]);

    expect(departures.map((d) => d.departure.id)).toEqual(['d', 'a', 'b', 'c']);
  });

  it('says from which post each departure leaves', async () => {
    const first = post(1, '01');
    const second = post(2, '02');
    const useCase = new GetStopGroupDeparturesUseCase(
      stopRepositoryWith([first, second]),
      departuresFor({ 1: [departure('a', 10)], 2: [departure('b', 20)] }),
    );

    const { departures } = await useCase.execute([1, 2]);

    expect(departures.map((d) => d.post?.stopId)).toEqual([1, 2]);
  });

  it('has no post for a departure whose post is not cached, and still shows it', async () => {
    const useCase = new GetStopGroupDeparturesUseCase(
      stopRepositoryWith([post(1, '01')]),
      departuresFor({ 1: [departure('a', 10)], 2: [departure('b', 20)] }),
    );

    const { departures } = await useCase.execute([1, 2]);

    expect(departures.map((d) => d.post)).toEqual([expect.objectContaining({ stopId: 1 }), null]);
  });

  it('returns the cached posts, so the screen can show their numbers', async () => {
    const posts = [post(1, '01'), post(2, '02')];
    const useCase = new GetStopGroupDeparturesUseCase(stopRepositoryWith(posts), departuresFor({}));

    expect((await useCase.execute([1, 2])).posts).toEqual(posts);
  });

  it('asks for the posts once, and asks the repository with exactly the given ids', async () => {
    const repository = stopRepositoryWith([post(1)]);
    const useCase = new GetStopGroupDeparturesUseCase(repository, departuresFor({}));

    await useCase.execute([1, 2, 3]);

    expect(repository.getStopsByIds).toHaveBeenCalledTimes(1);
    expect(repository.getStopsByIds).toHaveBeenCalledWith([1, 2, 3]);
  });

  it('loads every post with the single-post use case (so its 2 minute rule is used)', async () => {
    const postDepartures = departuresFor({});
    const useCase = new GetStopGroupDeparturesUseCase(stopRepositoryWith([]), postDepartures);

    await useCase.execute([4, 5]);

    expect(postDepartures.execute).toHaveBeenCalledTimes(2);
    expect(postDepartures.execute).toHaveBeenCalledWith(4);
    expect(postDepartures.execute).toHaveBeenCalledWith(5);
  });

  it('asks for a post only once when its id is given twice', async () => {
    const postDepartures = departuresFor({ 1: [departure('a', 10)] });
    const useCase = new GetStopGroupDeparturesUseCase(
      stopRepositoryWith([post(1)]),
      postDepartures,
    );

    const { departures } = await useCase.execute([1, 1]);

    expect(postDepartures.execute).toHaveBeenCalledTimes(1);
    expect(departures).toHaveLength(1);
  });

  it('keeps the order of the posts for departures at the same time', async () => {
    const useCase = new GetStopGroupDeparturesUseCase(
      stopRepositoryWith([post(1), post(2)]),
      departuresFor({ 1: [departure('first', 10)], 2: [departure('second', 10)] }),
    );

    const { departures } = await useCase.execute([1, 2]);

    expect(departures.map((d) => d.departure.id)).toEqual(['first', 'second']);
  });

  it('returns an empty answer for no ids, without asking anything', async () => {
    const repository = stopRepositoryWith([]);
    const postDepartures = departuresFor({});
    const useCase = new GetStopGroupDeparturesUseCase(repository, postDepartures);

    expect(await useCase.execute([])).toEqual({ posts: [], departures: [] });
    expect(repository.getStopsByIds).not.toHaveBeenCalled();
    expect(postDepartures.execute).not.toHaveBeenCalled();
  });

  it('returns an empty list of departures when no post has any', async () => {
    const useCase = new GetStopGroupDeparturesUseCase(
      stopRepositoryWith([post(1)]),
      departuresFor({}),
    );

    expect((await useCase.execute([1])).departures).toEqual([]);
  });

  it('passes on the error when one post can not be loaded (all or nothing)', async () => {
    const useCase = new GetStopGroupDeparturesUseCase(
      stopRepositoryWith([post(1), post(2)]),
      departuresFor({ 1: [departure('a', 10)], 2: new Error('offline') }),
    );

    await expect(useCase.execute([1, 2])).rejects.toThrow('offline');
  });

  it('passes on an error of the local cache', async () => {
    const repository = stopRepositoryWith([]);
    jest.mocked(repository.getStopsByIds).mockRejectedValue(new Error('database locked'));
    const useCase = new GetStopGroupDeparturesUseCase(repository, departuresFor({}));

    await expect(useCase.execute([1])).rejects.toThrow('database locked');
  });
});
