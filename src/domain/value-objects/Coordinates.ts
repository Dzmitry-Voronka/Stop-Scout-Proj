const MIN_LATITUDE = -90;
const MAX_LATITUDE = 90;
const MIN_LONGITUDE = -180;
const MAX_LONGITUDE = 180;

const EARTH_RADIUS_IN_METERS = 6371000;
const DEGREES_TO_RADIANS = Math.PI / 180;

const INVALID_LATITUDE_ERROR = `Latitude must be a number between ${MIN_LATITUDE} and ${MAX_LATITUDE}`;
const INVALID_LONGITUDE_ERROR = `Longitude must be a number between ${MIN_LONGITUDE} and ${MAX_LONGITUDE}`;

export class Coordinates {
  // Private constructor: the only way to get Coordinates is create(), so every instance is valid.
  private constructor(
    public readonly latitude: number,
    public readonly longitude: number,
    // How many metres the GPS may be off. null when it is not known (or not from a GPS).
    public readonly accuracy: number | null,
  ) {}

  // There is no safe default for a position, so invalid input is rejected instead of corrected.
  // The checks say "is inside the range", so NaN fails them too (NaN compares false to everything).
  static create(latitude: number, longitude: number, accuracy: number | null = null): Coordinates {
    if (!(latitude >= MIN_LATITUDE && latitude <= MAX_LATITUDE)) {
      throw new Error(INVALID_LATITUDE_ERROR);
    }
    if (!(longitude >= MIN_LONGITUDE && longitude <= MAX_LONGITUDE)) {
      throw new Error(INVALID_LONGITUDE_ERROR);
    }
    // An unusable accuracy only means "unknown": phones report -1 when they cannot tell, and a
    // valid position must not be rejected because of that.
    const knownAccuracy = accuracy !== null && Number.isFinite(accuracy) && accuracy >= 0;
    return new Coordinates(latitude, longitude, knownAccuracy ? accuracy : null);
  }

  // Value objects are equal when their values are equal, not when they are the same object.
  // The accuracy is how well the place was measured, not a part of the place, so it is ignored.
  equals(other: Coordinates): boolean {
    return this.latitude === other.latitude && this.longitude === other.longitude;
  }

  // Distance over the surface of the Earth in whole metres (the Haversine formula).
  distanceToInMeters(other: Coordinates): number {
    const latitudeDifference = (other.latitude - this.latitude) * DEGREES_TO_RADIANS;
    const longitudeDifference = (other.longitude - this.longitude) * DEGREES_TO_RADIANS;
    // Rounding errors can push this a hair above 1 for opposite points, and 1 - a must not go
    // negative, so it is capped.
    const a = Math.min(
      1,
      Math.sin(latitudeDifference / 2) ** 2 +
        Math.cos(this.latitude * DEGREES_TO_RADIANS) *
          Math.cos(other.latitude * DEGREES_TO_RADIANS) *
          Math.sin(longitudeDifference / 2) ** 2,
    );
    return Math.round(EARTH_RADIUS_IN_METERS * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }
}
