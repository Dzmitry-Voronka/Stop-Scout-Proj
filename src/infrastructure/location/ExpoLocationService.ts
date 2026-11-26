import * as Location from 'expo-location';
import { LocationError } from '../../domain/errors/LocationError';
import { ILocationService } from '../../domain/repositories/ILocationService';
import { Coordinates } from '../../domain/value-objects/Coordinates';

// Without a fix (indoors, a cold start) the GPS can wait for ever, so the wait has a limit.
const POSITION_TIMEOUT_MS = 15_000;

// The functions we use from expo-location, so tests can replace them.
type LocationApi = Pick<
  typeof Location,
  'requestForegroundPermissionsAsync' | 'hasServicesEnabledAsync' | 'getCurrentPositionAsync'
>;

export class ExpoLocationService implements ILocationService {
  constructor(private readonly api: LocationApi = Location) {}

  async getCurrentPosition(): Promise<Coordinates> {
    try {
      // Only while the app is in use: the map needs the position now, not in the background.
      const permission = await this.api.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        throw new LocationError('permission-denied');
      }
      if (!(await this.api.hasServicesEnabledAsync())) {
        throw new LocationError('unavailable');
      }
      const { coords } = await this.readPosition();
      return Coordinates.create(coords.latitude, coords.longitude, coords.accuracy);
    } catch (error) {
      // Anything else (the OS refused, an impossible position) is "unavailable" for the screen.
      throw error instanceof LocationError ? error : new LocationError('unavailable');
    }
  }

  private async readPosition(): Promise<Location.LocationObject> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new LocationError('timeout')), POSITION_TIMEOUT_MS);
    });
    try {
      return await Promise.race([
        this.api.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        timeout,
      ]);
    } finally {
      clearTimeout(timer);
    }
  }
}
