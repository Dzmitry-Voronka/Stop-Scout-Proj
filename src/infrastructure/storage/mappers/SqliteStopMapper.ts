import { Stop, StopVehicleType } from '../../../domain/entities/Stop';
import { Coordinates } from '../../../domain/value-objects/Coordinates';
import { SqliteStopRowDto } from '../dto/SqliteStopRowDto';

const VEHICLE_TYPES: ReadonlySet<string> = new Set<StopVehicleType>([
  'bus',
  'tram',
  'bus-and-tram',
]);

function toVehicleType(value: string | null): StopVehicleType | undefined {
  return value !== null && VEHICLE_TYPES.has(value) ? (value as StopVehicleType) : undefined;
}

// Translates between database rows and the Stop entity. Only the repository sees rows.
export class SqliteStopMapper {
  static toStop(row: SqliteStopRowDto): Stop {
    return Stop.create({
      stopId: row.stopId,
      stopName: row.stopName,
      coordinates: Coordinates.create(row.stopLat, row.stopLon),
      stopDesc: row.stopDesc ?? undefined,
      stopCode: row.stopCode ?? undefined,
      vehicleType: toVehicleType(row.stopType),
    });
  }

  static toRow(stop: Stop): SqliteStopRowDto {
    return {
      stopId: stop.stopId,
      stopName: stop.stopName,
      stopDesc: stop.stopDesc ?? null,
      stopCode: stop.stopCode ?? null,
      stopType: stop.vehicleType ?? null,
      stopLat: stop.coordinates.latitude,
      stopLon: stop.coordinates.longitude,
    };
  }
}
