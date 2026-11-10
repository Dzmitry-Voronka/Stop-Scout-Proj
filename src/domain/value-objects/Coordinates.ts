const MIN_LATITUDE = -90;
const MAX_LATITUDE = 90;
const MIN_LONGITUDE = -180;
const MAX_LONGITUDE = 180;

const INVALID_LATITUDE_ERROR = `Latitude must be a number between ${MIN_LATITUDE} and ${MAX_LATITUDE}`;
const INVALID_LONGITUDE_ERROR = `Longitude must be a number between ${MIN_LONGITUDE} and ${MAX_LONGITUDE}`;

export class Coordinates {
  // Private constructor: the only way to get Coordinates is create(), so every instance is valid.
  private constructor(
    public readonly latitude: number,
    public readonly longitude: number,
  ) {}

  // There is no safe default for a position, so invalid input is rejected instead of corrected.
  // The checks say "is inside the range", so NaN fails them too (NaN compares false to everything).
  static create(latitude: number, longitude: number): Coordinates {
    if (!(latitude >= MIN_LATITUDE && latitude <= MAX_LATITUDE)) {
      throw new Error(INVALID_LATITUDE_ERROR);
    }
    if (!(longitude >= MIN_LONGITUDE && longitude <= MAX_LONGITUDE)) {
      throw new Error(INVALID_LONGITUDE_ERROR);
    }
    return new Coordinates(latitude, longitude);
  }

  // Value objects are equal when their values are equal, not when they are the same object.
  equals(other: Coordinates): boolean {
    return this.latitude === other.latitude && this.longitude === other.longitude;
  }
}
