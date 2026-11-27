import { Stop } from '../src/domain/entities/Stop';
import { MapMarker } from '../src/presentation/map/mapPage';
import { stopTitle } from './describeStop';

// What the map page gets to know about a stop: a title and the vehicle type to show, the id to send
// back, the position.
export function toMapMarker(stop: Stop): MapMarker {
  return {
    stopId: stop.stopId,
    title: stopTitle(stop),
    latitude: stop.coordinates.latitude,
    longitude: stop.coordinates.longitude,
    vehicleType: stop.vehicleType ?? null,
    code: stop.stopCode ?? null,
  };
}
