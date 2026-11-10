import { Stop } from '../../../domain/entities/Stop';
import { Coordinates } from '../../../domain/value-objects/Coordinates';
import { SqliteStopRowDto } from '../dto/SqliteStopRowDto';

// Translates between database rows and the Stop entity. Only the repository sees rows.
export class SqliteStopMapper {
  static toStop(row: SqliteStopRowDto): Stop {
    return Stop.create({
      stopId: row.stopId,
      stopName: row.stopName,
      coordinates: Coordinates.create(row.stopLat, row.stopLon),
      stopDesc: row.stopDesc ?? undefined,
    });
  }

  static toRow(stop: Stop): SqliteStopRowDto {
    return {
      stopId: stop.stopId,
      stopName: stop.stopName,
      stopDesc: stop.stopDesc ?? null,
      stopLat: stop.coordinates.latitude,
      stopLon: stop.coordinates.longitude,
    };
  }
}
