import { Departure } from '../domain/entities/Departure';
import { IZtmApiRepository } from '../domain/repositories/IZtmApiRepository';

// A departure that left up to 2 minutes ago is still shown (the bus may be at the stop).
const MAX_DEPARTURE_AGE_MS = 2 * 60 * 1000;

// Depends on the port only, never on the concrete API client.
export class GetLiveDeparturesUseCase {
  constructor(private readonly ztmApi: IZtmApiRepository) {}

  // Business rules: drop departures older than 2 minutes, then earliest first.
  async execute(stopId: number): Promise<Departure[]> {
    const departures = await this.ztmApi.fetchDepartures(stopId);
    const oldestAllowed = Date.now() - MAX_DEPARTURE_AGE_MS;

    return departures
      .filter((departure) => departure.departureTime.getTime() >= oldestAllowed)
      .sort((a, b) => a.departureTime.getTime() - b.departureTime.getTime());
  }
}
