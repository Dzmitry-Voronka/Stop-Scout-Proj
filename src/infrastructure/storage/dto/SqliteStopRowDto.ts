// One row of the stops or favorites table, as SQLite returns it. A missing description is NULL.
export interface SqliteStopRowDto {
  stopId: number;
  stopName: string;
  stopDesc: string | null;
  stopCode: string | null;
  // "bus", "tram" or "bus-and-tram"; NULL when not known.
  stopType: string | null;
  stopLat: number;
  stopLon: number;
}
