import { Stop, StopVehicleType } from '../src/domain/entities/Stop';

const VEHICLE_LABELS: Record<StopVehicleType, string> = {
  bus: 'autobus',
  tram: 'tramwaj',
  'bus-and-tram': 'autobus i tramwaj',
};

// The text under the stop name. One name can have many posts, so this is what tells them apart:
// the hint from the description, the number on the pole (or the id if none) and the vehicle.
export function describeStop(stop: Stop): string {
  const parts: string[] = [];
  if (stop.stopDesc !== undefined && stop.stopDesc.trim() !== stop.stopName) {
    parts.push(stop.stopDesc.trim());
  }
  parts.push(stop.stopCode !== undefined ? `słupek ${stop.stopCode}` : `nr ${stop.stopId}`);
  if (stop.vehicleType !== undefined) {
    parts.push(VEHICLE_LABELS[stop.vehicleType]);
  }
  return parts.join(' · ');
}

// The title of the departures screen: the name, with the post number when there is one.
export function stopTitle(stop: Stop): string {
  return stop.stopCode !== undefined ? `${stop.stopName} · słupek ${stop.stopCode}` : stop.stopName;
}
