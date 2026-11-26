import { ZtmApiError } from '../../../domain/errors/ZtmApiError';
import { ZtmApiClient } from '.././ZtmApiClient';

// The network is replaced by a fake fetch, so these tests prove how the client reacts to answers
// and failures. They do not prove that the real ZTM server still sends this shape.
type FetchFunction = typeof fetch;

// A minimal stand-in for Response: only the parts the client reads.
function answer(body: unknown, status = 200): Promise<Response> {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response);
}

function clientWith(fetchFunction: FetchFunction): ZtmApiClient {
  return new ZtmApiClient(fetchFunction);
}

// A request that never answers; it ends only when the client aborts it.
function hangingFetch(): FetchFunction {
  return jest.fn(
    (_url: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
      }),
  );
}

const STOP_ROW = {
  stopId: 2072,
  stopName: 'Wyspiańskiego',
  stopDesc: 'Wyspiańskiego',
  stopLat: 54.37641,
  stopLon: 18.62351,
};

const DEPARTURE_ROW = {
  id: 'T22R403',
  routeId: 403,
  routeShortName: 'N3',
  headsign: 'Dworzec Główny',
  theoreticalTime: '2026-11-10T23:06:00Z',
  estimatedTime: '2026-11-10T23:04:58Z',
  delayInSeconds: -61,
};

describe('ZtmApiClient', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 10, 10, 12, 0, 0));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('fetchDepartures', () => {
    it('asks the departures endpoint for the given stop', async () => {
      const fetchFunction = jest.fn((_url: RequestInfo | URL) => answer({ departures: [] }));

      await clientWith(fetchFunction).fetchDepartures(2072);

      expect(fetchFunction).toHaveBeenCalledWith(
        'https://ckan2.multimediagdansk.pl/departures?stopId=2072',
        expect.anything(),
      );
    });

    it('maps the departures to domain objects', async () => {
      const client = clientWith(jest.fn(() => answer({ departures: [DEPARTURE_ROW] })));

      const departures = await client.fetchDepartures(2072);

      expect(departures).toHaveLength(1);
      expect(departures[0].routeNumber.value).toBe('N3');
      expect(departures[0].headsign).toBe('Dworzec Główny');
    });

    it('returns an empty list when the stop has no departures', async () => {
      const client = clientWith(jest.fn(() => answer({ departures: [] })));

      expect(await client.fetchDepartures(2072)).toEqual([]);
    });

    it('skips a malformed departure and keeps the others', async () => {
      const broken = { ...DEPARTURE_ROW, id: 'bad', estimatedTime: null, theoreticalTime: 'soon' };
      const client = clientWith(jest.fn(() => answer({ departures: [DEPARTURE_ROW, broken] })));

      expect(await client.fetchDepartures(2072)).toHaveLength(1);
    });
  });

  describe('fetchStopsFromApi', () => {
    it('maps the stops of today', async () => {
      const body = { '2026-11-10': { lastUpdate: 'x', stops: [STOP_ROW] } };

      const stops = await clientWith(jest.fn(() => answer(body))).fetchStopsFromApi();

      expect(stops.map((s) => s.stopId)).toEqual([2072]);
    });

    it("uses today's entry and not the first one", async () => {
      jest.setSystemTime(new Date(2026, 10, 11, 12, 0, 0));
      const body = {
        '2026-11-10': { stops: [{ ...STOP_ROW, stopId: 1 }] },
        '2026-11-11': { stops: [{ ...STOP_ROW, stopId: 2 }] },
      };

      const stops = await clientWith(jest.fn(() => answer(body))).fetchStopsFromApi();

      expect(stops.map((s) => s.stopId)).toEqual([2]);
    });

    it('falls back to the first entry when today is not in the file', async () => {
      jest.setSystemTime(new Date(2027, 0, 1, 12, 0, 0));
      const body = {
        '2026-11-10': { stops: [{ ...STOP_ROW, stopId: 1 }] },
        '2026-11-11': { stops: [{ ...STOP_ROW, stopId: 2 }] },
      };

      const stops = await clientWith(jest.fn(() => answer(body))).fetchStopsFromApi();

      expect(stops.map((s) => s.stopId)).toEqual([1]);
    });

    it('gives a stop without a name its description as the name', async () => {
      const row = { ...STOP_ROW, stopName: null, stopDesc: 'Witomińska' };
      const body = { '2026-11-10': { stops: [row] } };

      const stops = await clientWith(jest.fn(() => answer(body))).fetchStopsFromApi();

      expect(stops[0].stopName).toBe('Witomińska');
    });
  });

  describe('failures', () => {
    it('reports a server error as a bad response', async () => {
      // The body is valid on purpose: only the error status can make this request fail.
      const client = clientWith(jest.fn(() => answer({ departures: [] }, 500)));

      await expect(client.fetchDepartures(2072)).rejects.toMatchObject({ kind: 'bad-response' });
    });

    it('reports an unreadable body as a bad response', async () => {
      const unreadable = Promise.resolve({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError('Unexpected token <');
        },
      } as unknown as Response);
      const client = clientWith(jest.fn(() => unreadable));

      await expect(client.fetchDepartures(2072)).rejects.toMatchObject({ kind: 'bad-response' });
    });

    it.each([[{}], [{ departures: 'nope' }], [null], [[]]])(
      'reports an unexpected departures body %p as a bad response',
      async (body) => {
        const client = clientWith(jest.fn(() => answer(body)));

        await expect(client.fetchDepartures(2072)).rejects.toMatchObject({ kind: 'bad-response' });
      },
    );

    it.each([[{}], [{ '2026-11-10': { stops: 'nope' } }], [null]])(
      'reports an unexpected stops body %p as a bad response',
      async (body) => {
        const client = clientWith(jest.fn(() => answer(body)));

        await expect(client.fetchStopsFromApi()).rejects.toMatchObject({ kind: 'bad-response' });
      },
    );

    it('reports a failed connection as offline', async () => {
      const client = clientWith(
        jest.fn(() => Promise.reject(new TypeError('Network request failed'))),
      );

      await expect(client.fetchDepartures(2072)).rejects.toMatchObject({ kind: 'offline' });
    });

    it('throws a ZtmApiError so the screen can choose its own message', async () => {
      const client = clientWith(jest.fn(() => answer({ departures: [] }, 503)));

      await expect(client.fetchDepartures(2072)).rejects.toBeInstanceOf(ZtmApiError);
    });
  });

  describe('timeouts', () => {
    it('gives up on departures after 15 seconds', async () => {
      const client = clientWith(hangingFetch());

      const result = client.fetchDepartures(2072);
      const assertion = expect(result).rejects.toMatchObject({ kind: 'timeout' });
      await jest.advanceTimersByTimeAsync(15_000);

      await assertion;
    });

    it('does not give up on departures before 15 seconds', async () => {
      const client = clientWith(hangingFetch());
      let settled = false;

      client.fetchDepartures(2072).then(
        () => (settled = true),
        () => (settled = true),
      );
      await jest.advanceTimersByTimeAsync(14_999);

      expect(settled).toBe(false);
    });

    it('waits longer for the large stop list (60 seconds)', async () => {
      const client = clientWith(hangingFetch());
      let settled = false;

      const result = client.fetchStopsFromApi();
      const assertion = expect(result).rejects.toMatchObject({ kind: 'timeout' });
      result.then(
        () => (settled = true),
        () => (settled = true),
      );
      await jest.advanceTimersByTimeAsync(15_000);
      expect(settled).toBe(false);

      await jest.advanceTimersByTimeAsync(45_000);
      await assertion;
    });
  });
});
