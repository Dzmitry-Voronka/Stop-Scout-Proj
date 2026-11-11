import { Departure } from '../../../domain/entities/Departure';
import { Stop, StopVehicleType } from '../../../domain/entities/Stop';
import { Coordinates } from '../../../domain/value-objects/Coordinates';
import { DepartureDelay } from '../../../domain/value-objects/DepartureDelay';
import { RouteNumber } from '../../../domain/value-objects/RouteNumber';
import { ZtmDepartureDto } from '../dto/ZtmDepartureDto';
import { ZtmStopDto } from '../dto/ZtmStopDto';

const UNNAMED_STOP_PREFIX = 'Przystanek #';

// Only the values we can show are mapped; "UNKNOWN" and anything new means "not known".
const VEHICLE_TYPES = new Map<string, StopVehicleType>([
  ['BUS', 'bus'],
  ['TRAM', 'tram'],
  ['BUS_TRAM', 'bus-and-tram'],
]);

// Translates raw ZTM data into domain objects. This is the only place that knows the API's quirks.
export class ZtmApiMapper {
  // About 40% of stops have no stopName, so the name falls back to the description, then to the id.
  static toStop(dto: ZtmStopDto): Stop {
    const description = dto.stopDesc?.trim() || undefined;
    return Stop.create({
      stopId: dto.stopId,
      stopName: dto.stopName?.trim() || description || `${UNNAMED_STOP_PREFIX}${dto.stopId}`,
      coordinates: Coordinates.create(dto.stopLat, dto.stopLon),
      stopDesc: description,
      // Optional fields: a bad value loses only that field, never the whole stop.
      stopCode: typeof dto.stopCode === 'string' ? dto.stopCode : undefined,
      vehicleType: typeof dto.type === 'string' ? VEHICLE_TYPES.get(dto.type) : undefined,
    });
  }

  // One malformed row must not drop the whole list, so invalid rows are skipped here.
  static toStops(dtos: ZtmStopDto[]): Stop[] {
    return skipInvalid(dtos, ZtmApiMapper.toStop);
  }

  static toDeparture(dto: ZtmDepartureDto): Departure {
    return Departure.create({
      // The API reuses the same id for different runs of one trip, so the time makes it unique.
      id: `${dto.id}-${dto.theoreticalTime}`,
      // routeShortName is the line passengers know (N1); routeId is an internal number (401).
      routeNumber: RouteNumber.create(dto.routeShortName || dto.routeId),
      headsign: dto.headsign,
      // ISO-8601 UTC is parsed as a date, never split by hand. The estimate wins over the plan.
      departureTime: new Date(dto.estimatedTime || dto.theoreticalTime),
      delay: DepartureDelay.create(dto.delayInSeconds),
    });
  }

  static toDepartures(dtos: ZtmDepartureDto[]): Departure[] {
    return skipInvalid(dtos, ZtmApiMapper.toDeparture);
  }
}

function skipInvalid<TDto, TEntity>(dtos: TDto[], map: (dto: TDto) => TEntity): TEntity[] {
  const entities: TEntity[] = [];
  for (const dto of dtos) {
    try {
      entities.push(map(dto));
    } catch {
      // Not valid domain data (bad id, bad coordinates, bad date): leave this row out.
    }
  }
  return entities;
}
