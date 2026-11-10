import { Departure } from '../../domain/entities/Departure';
import { Stop } from '../../domain/entities/Stop';
import { ZtmApiError } from '../../domain/errors/ZtmApiError';
import { IZtmApiRepository } from '../../domain/repositories/IZtmApiRepository';
import { ZtmDepartureDto } from './dto/ZtmDepartureDto';
import { ZtmStopDto } from './dto/ZtmStopDto';
import { ZtmApiMapper } from './mappers/ZtmApiMapper';

const STOPS_URL =
  'https://ckan.multimediagdansk.pl/dataset/c24aa637-3619-4dc2-a171-a23eec8f2172/resource/4c4025f0-01bf-41f7-a39f-d156d201b82b/download/stops.json';
const DEPARTURES_URL = 'https://ckan2.multimediagdansk.pl/departures';

const DEPARTURES_TIMEOUT_MS = 15_000;
// The stop list is about 12 MB, so a slow connection needs much more time.
const STOPS_TIMEOUT_MS = 60_000;

type FetchFunction = typeof fetch;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// stops.json has one entry per day, keyed by date ("2026-11-10"), in the phone's local date.
function todayKey(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

// The only class that knows about HTTP and the shape of the ZTM JSON.
export class ZtmApiClient implements IZtmApiRepository {
  // fetch is a parameter so tests can replace the network.
  constructor(
    private readonly fetchFunction: FetchFunction = (input, init) => fetch(input, init),
  ) {}

  async fetchStopsFromApi(): Promise<Stop[]> {
    const json = await this.getJson(STOPS_URL, STOPS_TIMEOUT_MS);
    if (!isRecord(json)) {
      throw new ZtmApiError('bad-response');
    }

    // Today's entry if there is one, otherwise the first entry in the file.
    const today = todayKey();
    const day = json[today] ?? json[Object.keys(json)[0]];
    if (!isRecord(day) || !Array.isArray(day.stops)) {
      throw new ZtmApiError('bad-response');
    }
    // The data comes from outside, so the mapper still checks every row.
    return ZtmApiMapper.toStops(day.stops as ZtmStopDto[]);
  }

  async fetchDepartures(stopId: number): Promise<Departure[]> {
    const json = await this.getJson(`${DEPARTURES_URL}?stopId=${stopId}`, DEPARTURES_TIMEOUT_MS);
    if (!isRecord(json) || !Array.isArray(json.departures)) {
      throw new ZtmApiError('bad-response');
    }
    return ZtmApiMapper.toDepartures(json.departures as ZtmDepartureDto[]);
  }

  // One request with a timeout that also covers reading the body. Failures become ZtmApiError.
  private async getJson(url: string, timeoutMs: number): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      let response: Response;
      try {
        response = await this.fetchFunction(url, { signal: controller.signal });
      } catch {
        throw new ZtmApiError(controller.signal.aborted ? 'timeout' : 'offline');
      }
      if (!response.ok) {
        throw new ZtmApiError('bad-response');
      }
      try {
        return await response.json();
      } catch {
        throw new ZtmApiError(controller.signal.aborted ? 'timeout' : 'bad-response');
      }
    } finally {
      clearTimeout(timer);
    }
  }
}
