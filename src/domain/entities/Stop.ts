import { Coordinates } from '../value-objects/Coordinates';

const INVALID_ID_ERROR = 'Stop id must be a positive whole number';
const EMPTY_NAME_ERROR = 'Stop name must not be empty';

export interface StopProps {
  stopId: number;
  stopName: string;
  coordinates: Coordinates;
  stopDesc?: string;
}

// Entity: identified by stopId. Two Stop objects with the same id are the same stop.
// A missing name from the API is replaced by the mapper before it gets here.
export class Stop {
  private constructor(
    public readonly stopId: number,
    public readonly stopName: string,
    public readonly coordinates: Coordinates,
    public readonly stopDesc?: string,
  ) {}

  static create(props: StopProps): Stop {
    if (!Number.isInteger(props.stopId) || props.stopId <= 0) {
      throw new Error(INVALID_ID_ERROR);
    }
    const name = props.stopName.trim();
    if (name === '') {
      throw new Error(EMPTY_NAME_ERROR);
    }
    return new Stop(props.stopId, name, props.coordinates, props.stopDesc);
  }

  equals(other: Stop): boolean {
    return this.stopId === other.stopId;
  }
}
