import { Coordinates } from '../value-objects/Coordinates';

const INVALID_ID_ERROR = 'Stop id must be a positive whole number';
const EMPTY_NAME_ERROR = 'Stop name must not be empty';

// Which vehicles use the stop post. Not known for every post, so the field is optional.
export type StopVehicleType = 'bus' | 'tram' | 'bus-and-tram';

export interface StopProps {
  stopId: number;
  stopName: string;
  coordinates: Coordinates;
  stopDesc?: string;
  // The number on the pole ("07"). One stop name has many posts, and this tells them apart.
  stopCode?: string;
  vehicleType?: StopVehicleType;
}

// Entity: identified by stopId. Two Stop objects with the same id are the same stop post.
// A missing name from the API is replaced by the mapper before it gets here.
export class Stop {
  private constructor(
    public readonly stopId: number,
    public readonly stopName: string,
    public readonly coordinates: Coordinates,
    public readonly stopDesc?: string,
    public readonly stopCode?: string,
    public readonly vehicleType?: StopVehicleType,
  ) {}

  static create(props: StopProps): Stop {
    if (!Number.isInteger(props.stopId) || props.stopId <= 0) {
      throw new Error(INVALID_ID_ERROR);
    }
    const name = props.stopName.trim();
    if (name === '') {
      throw new Error(EMPTY_NAME_ERROR);
    }
    // A blank code means "no code".
    const stopCode = props.stopCode?.trim() || undefined;
    return new Stop(
      props.stopId,
      name,
      props.coordinates,
      props.stopDesc,
      stopCode,
      props.vehicleType,
    );
  }

  equals(other: Stop): boolean {
    return this.stopId === other.stopId;
  }

  // How far the stop is from a point, in metres, for example from the user's position.
  distanceToInMeters(point: Coordinates): number {
    return this.coordinates.distanceToInMeters(point);
  }
}
