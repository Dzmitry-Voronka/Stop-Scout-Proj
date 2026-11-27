import { Stop } from '../../domain/entities/Stop';
import { IStopRepository } from '../../domain/repositories/IStopRepository';
import { GeoBoundingBox } from '../../domain/value-objects/GeoBoundingBox';
import { SqliteStopRowDto } from './dto/SqliteStopRowDto';
import { SqliteStopMapper } from './mappers/SqliteStopMapper';
import { SqlDatabase, SqlParam } from './SqlDatabase';
import { getDatabase } from './SqliteDatabase';

// Every statement uses ? placeholders: values are passed separately and never glued into the SQL.
const SELECT_STOPS = `
  SELECT stopId, stopName, stopDesc, stopCode, stopType, stopLat, stopLon
  FROM stops
  ORDER BY stopName
`;
// BETWEEN includes both ends, so a stop exactly on the border is inside. The index
// idx_stops_coords (stopLat, stopLon) makes the range on the latitude fast.
const SELECT_STOPS_IN_BOX = `
  SELECT stopId, stopName, stopDesc, stopCode, stopType, stopLat, stopLon
  FROM stops
  WHERE stopLat BETWEEN ? AND ?
    AND stopLon BETWEEN ? AND ?
  ORDER BY stopName
`;
// One ? per id, so the ids are passed as values and never glued into the SQL. Only the number of
// placeholders is built from the input.
function selectStopsByIds(count: number): string {
  const placeholders = Array.from({ length: count }, () => '?').join(', ');
  return `
  SELECT stopId, stopName, stopDesc, stopCode, stopType, stopLat, stopLon
  FROM stops
  WHERE stopId IN (${placeholders})
  ORDER BY stopName
`;
}
const INSERT_STOP = `
  INSERT OR REPLACE INTO stops (stopId, stopName, stopDesc, stopCode, stopType, stopLat, stopLon)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`;
const SELECT_FAVORITES = `
  SELECT stopId, stopName, stopDesc, stopCode, stopType, stopLat, stopLon
  FROM favorites
  WHERE userId = ?
  ORDER BY stopName
`;
const INSERT_FAVORITE = `
  INSERT OR REPLACE INTO favorites (userId, stopId, stopName, stopDesc, stopCode, stopType, stopLat, stopLon)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`;
const DELETE_FAVORITE = 'DELETE FROM favorites WHERE userId = ? AND stopId = ?';

function stopParams(row: SqliteStopRowDto): SqlParam[] {
  return [
    row.stopId,
    row.stopName,
    row.stopDesc,
    row.stopCode,
    row.stopType,
    row.stopLat,
    row.stopLon,
  ];
}

export class SqliteStopRepository implements IStopRepository {
  // The database is a parameter so tests can use another engine. The app uses the real one.
  constructor(private readonly openDatabase: () => Promise<SqlDatabase> = getDatabase) {}

  async getAllStops(): Promise<Stop[]> {
    const database = await this.openDatabase();
    const rows = await database.getAllAsync<SqliteStopRowDto>(SELECT_STOPS, []);
    return rows.map(SqliteStopMapper.toStop);
  }

  async saveStops(stops: Stop[]): Promise<void> {
    const database = await this.openDatabase();
    // One transaction: either every stop is saved or none, so the cache is never half filled.
    await database.withTransactionAsync(async () => {
      for (const stop of stops) {
        await database.runAsync(INSERT_STOP, stopParams(SqliteStopMapper.toRow(stop)));
      }
    });
  }

  async getStopsInBoundingBox(box: GeoBoundingBox): Promise<Stop[]> {
    const database = await this.openDatabase();
    const rows = await database.getAllAsync<SqliteStopRowDto>(SELECT_STOPS_IN_BOX, [
      box.minLat,
      box.maxLat,
      box.minLon,
      box.maxLon,
    ]);
    return rows.map(SqliteStopMapper.toStop);
  }

  async getStopsByIds(stopIds: number[]): Promise<Stop[]> {
    if (stopIds.length === 0) {
      return [];
    }
    const database = await this.openDatabase();
    const rows = await database.getAllAsync<SqliteStopRowDto>(
      selectStopsByIds(stopIds.length),
      stopIds,
    );
    return rows.map(SqliteStopMapper.toStop);
  }

  async getFavorites(userId: string): Promise<Stop[]> {
    const database = await this.openDatabase();
    const rows = await database.getAllAsync<SqliteStopRowDto>(SELECT_FAVORITES, [userId]);
    return rows.map(SqliteStopMapper.toStop);
  }

  async saveFavorite(userId: string, stop: Stop): Promise<void> {
    const database = await this.openDatabase();
    const row = SqliteStopMapper.toRow(stop);
    await database.runAsync(INSERT_FAVORITE, [userId, ...stopParams(row)]);
  }

  async removeFavorite(userId: string, stopId: number): Promise<void> {
    const database = await this.openDatabase();
    await database.runAsync(DELETE_FAVORITE, [userId, stopId]);
  }
}
