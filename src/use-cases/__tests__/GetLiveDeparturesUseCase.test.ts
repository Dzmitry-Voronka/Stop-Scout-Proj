import { Departure } from '../../domain/entities/Departure';
import { IZtmApiRepository } from '../../domain/repositories/IZtmApiRepository';
import { DepartureDelay } from '../../domain/value-objects/DepartureDelay';
import { RouteNumber } from '../../domain/value-objects/RouteNumber';
import { GetLiveDeparturesUseCase } from '.././GetLiveDeparturesUseCase';

const NOW = new Date('2026-10-15T12:00:00Z');
const MS_PER_MINUTE = 60 * 1000;

// A departure that leaves `minutes` from the frozen "now" (negative = already left).
function departureIn(id: string, minutes: number): Departure {
  return Departure.create({
    id,
    routeNumber: RouteNumber.create(8),
    headsign: 'Test',
    departureTime: new Date(NOW.getTime() + minutes * MS_PER_MINUTE),
    delay: DepartureDelay.create(0),
  });
}

// Mocked port: these tests prove the use case logic, not the real ZTM API.
function apiReturning(departures: Departure[]): IZtmApiRepository {
  return {
    fetchStopsFromApi: jest.fn(),
    fetchDepartures: jest.fn().mockResolvedValue(departures),
  };
}

describe('GetLiveDeparturesUseCase', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(NOW);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('drops a departure older than 2 minutes', async () => {
    const useCase = new GetLiveDeparturesUseCase(apiReturning([departureIn('old', -3)]));

    expect(await useCase.execute(2072)).toEqual([]);
  });

  it('keeps a departure that left exactly 2 minutes ago', async () => {
    const useCase = new GetLiveDeparturesUseCase(apiReturning([departureIn('edge', -2)]));

    const result = await useCase.execute(2072);

    expect(result.map((d) => d.id)).toEqual(['edge']);
  });

  it('drops a departure 1 ms older than the 2 minute limit', async () => {
    const justTooOld = Departure.create({
      id: 'just-too-old',
      routeNumber: RouteNumber.create(8),
      headsign: 'Test',
      departureTime: new Date(NOW.getTime() - 2 * MS_PER_MINUTE - 1),
      delay: DepartureDelay.create(0),
    });
    const useCase = new GetLiveDeparturesUseCase(apiReturning([justTooOld]));

    expect(await useCase.execute(2072)).toEqual([]);
  });

  it('keeps departures that just left and future ones', async () => {
    const useCase = new GetLiveDeparturesUseCase(
      apiReturning([departureIn('just-left', -1), departureIn('future', 10)]),
    );

    const result = await useCase.execute(2072);

    expect(result.map((d) => d.id)).toEqual(['just-left', 'future']);
  });

  it('sorts departures by time, earliest first', async () => {
    const useCase = new GetLiveDeparturesUseCase(
      apiReturning([departureIn('late', 20), departureIn('early', 1), departureIn('middle', 10)]),
    );

    const result = await useCase.execute(2072);

    expect(result.map((d) => d.id)).toEqual(['early', 'middle', 'late']);
  });

  it('asks the API for the given stop', async () => {
    const api = apiReturning([]);

    await new GetLiveDeparturesUseCase(api).execute(2072);

    expect(api.fetchDepartures).toHaveBeenCalledWith(2072);
  });

  it('passes an API error on to the caller', async () => {
    const api: IZtmApiRepository = {
      fetchStopsFromApi: jest.fn(),
      fetchDepartures: jest.fn().mockRejectedValue(new Error('network down')),
    };

    await expect(new GetLiveDeparturesUseCase(api).execute(2072)).rejects.toThrow('network down');
  });
});
