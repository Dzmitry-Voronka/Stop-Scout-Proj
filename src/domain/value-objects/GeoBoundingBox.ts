import { Coordinates } from './Coordinates';

const INVALID_LATITUDE_ORDER_ERROR = 'minLat must not be greater than maxLat';
const INVALID_LONGITUDE_ORDER_ERROR = 'minLon must not be greater than maxLon';
const INVALID_ZOOM_ERROR = 'Zoom level must be a number that is not negative';

export interface GeoBoundingBoxProps {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
  zoomLevel: number;
}

// The part of the map that is on the screen: a rectangle of coordinates and the zoom level.
export class GeoBoundingBox {
  // Below this zoom level the map shows too much area for stop markers to be useful.
  static readonly MIN_ZOOM_FOR_MARKERS = 15;

  // Private constructor: the only way to get a GeoBoundingBox is create(), so every one is valid.
  private constructor(
    public readonly minLat: number,
    public readonly maxLat: number,
    public readonly minLon: number,
    public readonly maxLon: number,
    public readonly zoomLevel: number,
  ) {}

  static create(props: GeoBoundingBoxProps): GeoBoundingBox {
    // The corners are checked as positions, so a latitude of 200 or a NaN is rejected here too.
    Coordinates.create(props.minLat, props.minLon);
    Coordinates.create(props.maxLat, props.maxLon);
    if (props.minLat > props.maxLat) {
      throw new Error(INVALID_LATITUDE_ORDER_ERROR);
    }
    if (props.minLon > props.maxLon) {
      throw new Error(INVALID_LONGITUDE_ORDER_ERROR);
    }
    if (!(props.zoomLevel >= 0 && Number.isFinite(props.zoomLevel))) {
      throw new Error(INVALID_ZOOM_ERROR);
    }
    return new GeoBoundingBox(
      props.minLat,
      props.maxLat,
      props.minLon,
      props.maxLon,
      props.zoomLevel,
    );
  }

  // The business rule behind "markers only from zoom 15".
  shouldRenderMarkers(): boolean {
    return this.zoomLevel >= GeoBoundingBox.MIN_ZOOM_FOR_MARKERS;
  }

  // A point on the border counts as inside.
  contains(point: Coordinates): boolean {
    return (
      point.latitude >= this.minLat &&
      point.latitude <= this.maxLat &&
      point.longitude >= this.minLon &&
      point.longitude <= this.maxLon
    );
  }

  equals(other: GeoBoundingBox): boolean {
    return (
      this.minLat === other.minLat &&
      this.maxLat === other.maxLat &&
      this.minLon === other.minLon &&
      this.maxLon === other.maxLon &&
      this.zoomLevel === other.zoomLevel
    );
  }
}
