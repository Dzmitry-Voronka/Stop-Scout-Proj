import { Stop } from '../domain/entities/Stop';
import { IStopRepository } from '../domain/repositories/IStopRepository';
import { IZtmApiRepository } from '../domain/repositories/IZtmApiRepository';

// Depends on the two ports only: the local cache and the remote source.
export class SyncStopsUseCase {
  constructor(
    private readonly stopRepository: IStopRepository,
    private readonly ztmApi: IZtmApiRepository,
  ) {}

  // Cache-first: the stop list is large (about 12 MB), so it is downloaded only on an empty cache.
  async execute(): Promise<Stop[]> {
    const cachedStops = await this.stopRepository.getAllStops();
    if (cachedStops.length > 0) {
      return cachedStops;
    }

    // A failed download throws before saving, so the cache never holds a partial list.
    const stops = await this.ztmApi.fetchStopsFromApi();
    await this.stopRepository.saveStops(stops);
    return stops;
  }
}
