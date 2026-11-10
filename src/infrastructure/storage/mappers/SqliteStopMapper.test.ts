import { SqliteStopRowDto } from '../dto/SqliteStopRowDto';
import { SqliteStopMapper } from './SqliteStopMapper';

function row(overrides: Partial<SqliteStopRowDto> = {}): SqliteStopRowDto {
  return {
    stopId: 2072,
    stopName: 'Wyspiańskiego',
    stopDesc: 'Wyspiańskiego 02',
    stopLat: 54.37641,
    stopLon: 18.62351,
    ...overrides,
  };
}

describe('SqliteStopMapper', () => {
  describe('toStop', () => {
    it('maps a complete row', () => {
      const stop = SqliteStopMapper.toStop(row());

      expect(stop.stopId).toBe(2072);
      expect(stop.stopName).toBe('Wyspiańskiego');
      expect(stop.stopDesc).toBe('Wyspiańskiego 02');
      expect(stop.coordinates.latitude).toBe(54.37641);
      expect(stop.coordinates.longitude).toBe(18.62351);
    });

    it('turns a NULL description into "no description"', () => {
      expect(SqliteStopMapper.toStop(row({ stopDesc: null })).stopDesc).toBeUndefined();
    });

    it('rejects a row with impossible coordinates', () => {
      expect(() => SqliteStopMapper.toStop(row({ stopLat: 999 }))).toThrow('Latitude');
    });
  });

  describe('toRow', () => {
    it('turns a missing description into NULL', () => {
      const stop = SqliteStopMapper.toStop(row({ stopDesc: null }));

      expect(SqliteStopMapper.toRow(stop).stopDesc).toBeNull();
    });

    it('gives back the same row it was built from', () => {
      expect(SqliteStopMapper.toRow(SqliteStopMapper.toStop(row()))).toEqual(row());
    });
  });
});
