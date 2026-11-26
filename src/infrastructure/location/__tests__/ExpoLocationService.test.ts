import * as Location from 'expo-location';
import { LocationError } from '../../../domain/errors/LocationError';
import { ExpoLocationService } from '../ExpoLocationService';

// The GPS is replaced by a fake, so these tests prove how the service reacts to permissions,
// failures and time. They do not prove the phone's real GPS, which is checked on the device.
type LocationApi = ConstructorParameters<typeof ExpoLocationService>[0];

function positionAt(latitude: number, longitude: number, accuracy: number | null = 5) {
  return {
    coords: {
      latitude,
      longitude,
      accuracy,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
    },
    timestamp: 0,
  } as Location.LocationObject;
}

type ApiFunction =
  'requestForegroundPermissionsAsync' | 'hasServicesEnabledAsync' | 'getCurrentPositionAsync';

function fakeApi(overrides: Partial<Record<ApiFunction, jest.Mock>> = {}) {
  return {
    requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })),
    hasServicesEnabledAsync: jest.fn(async () => true),
    getCurrentPositionAsync: jest.fn(async () => positionAt(54.352, 18.646)),
    ...overrides,
  } as unknown as NonNullable<LocationApi>;
}

describe('ExpoLocationService', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('a position that works', () => {
    it('returns the coordinates with their accuracy', async () => {
      const service = new ExpoLocationService(fakeApi());

      const position = await service.getCurrentPosition();

      expect(position.latitude).toBe(54.352);
      expect(position.longitude).toBe(18.646);
      expect(position.accuracy).toBe(5);
    });

    it('asks for the permission before it reads the position', async () => {
      const api = fakeApi();

      await new ExpoLocationService(api).getCurrentPosition();

      expect(api.requestForegroundPermissionsAsync).toHaveBeenCalledTimes(1);
      expect(api.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
    });

    it('asks for a balanced accuracy', async () => {
      const api = fakeApi();

      await new ExpoLocationService(api).getCurrentPosition();

      expect(api.getCurrentPositionAsync).toHaveBeenCalledWith({
        accuracy: Location.Accuracy.Balanced,
      });
    });

    it.each([null, -1])('treats an accuracy of %p as unknown', async (accuracy) => {
      const api = fakeApi({
        getCurrentPositionAsync: jest.fn(async () => positionAt(54.35, 18.64, accuracy)),
      });

      const position = await new ExpoLocationService(api).getCurrentPosition();

      expect(position.accuracy).toBeNull();
    });

    it('leaves no timer running after the position arrived', async () => {
      await new ExpoLocationService(fakeApi()).getCurrentPosition();

      expect(jest.getTimerCount()).toBe(0);
    });
  });

  describe('permission', () => {
    it('reports "permission-denied" when the user refuses', async () => {
      const api = fakeApi({
        requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: false })),
      });

      await expect(new ExpoLocationService(api).getCurrentPosition()).rejects.toMatchObject({
        kind: 'permission-denied',
      });
    });

    it('does not read the position when the permission is refused', async () => {
      const api = fakeApi({
        requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: false })),
      });

      await new ExpoLocationService(api).getCurrentPosition().catch(() => undefined);

      expect(api.hasServicesEnabledAsync).not.toHaveBeenCalled();
      expect(api.getCurrentPositionAsync).not.toHaveBeenCalled();
    });
  });

  describe('failures', () => {
    it('reports "unavailable" when location services are switched off', async () => {
      const api = fakeApi({ hasServicesEnabledAsync: jest.fn(async () => false) });

      await expect(new ExpoLocationService(api).getCurrentPosition()).rejects.toMatchObject({
        kind: 'unavailable',
      });
      expect(api.getCurrentPositionAsync).not.toHaveBeenCalled();
    });

    it('reports "unavailable" when the phone cannot read the position', async () => {
      const api = fakeApi({
        getCurrentPositionAsync: jest.fn(async () => Promise.reject(new Error('no fix'))),
      });

      await expect(new ExpoLocationService(api).getCurrentPosition()).rejects.toMatchObject({
        kind: 'unavailable',
      });
    });

    it('reports "unavailable" when asking for the permission fails', async () => {
      const api = fakeApi({
        requestForegroundPermissionsAsync: jest.fn(async () =>
          Promise.reject(new Error('native error')),
        ),
      });

      await expect(new ExpoLocationService(api).getCurrentPosition()).rejects.toMatchObject({
        kind: 'unavailable',
      });
    });

    it('reports "unavailable" for a position that is not a real place', async () => {
      const api = fakeApi({ getCurrentPositionAsync: jest.fn(async () => positionAt(200, 18.6)) });

      await expect(new ExpoLocationService(api).getCurrentPosition()).rejects.toMatchObject({
        kind: 'unavailable',
      });
    });

    it('throws a LocationError so the screen can choose its own message', async () => {
      const api = fakeApi({ hasServicesEnabledAsync: jest.fn(async () => false) });

      await expect(new ExpoLocationService(api).getCurrentPosition()).rejects.toBeInstanceOf(
        LocationError,
      );
    });
  });

  describe('timeout', () => {
    // A position that never arrives.
    function hangingApi() {
      return fakeApi({
        getCurrentPositionAsync: jest.fn(
          () => new Promise<Location.LocationObject>(() => undefined),
        ),
      });
    }

    it('gives up after 15 seconds', async () => {
      const result = new ExpoLocationService(hangingApi()).getCurrentPosition();
      const assertion = expect(result).rejects.toMatchObject({ kind: 'timeout' });

      await jest.advanceTimersByTimeAsync(15_000);

      await assertion;
    });

    it('keeps waiting before 15 seconds have passed', async () => {
      let settled = false;
      new ExpoLocationService(hangingApi()).getCurrentPosition().then(
        () => (settled = true),
        () => (settled = true),
      );

      await jest.advanceTimersByTimeAsync(14_999);

      expect(settled).toBe(false);
    });

    it('leaves no timer running after the timeout', async () => {
      const result = new ExpoLocationService(hangingApi())
        .getCurrentPosition()
        .catch(() => undefined);

      await jest.advanceTimersByTimeAsync(15_000);
      await result;

      expect(jest.getTimerCount()).toBe(0);
    });
  });
});
