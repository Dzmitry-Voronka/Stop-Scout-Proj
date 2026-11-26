import { SqliteStopRowDto } from '../../dto/SqliteStopRowDto';
import { SqliteStopMapper } from '.././SqliteStopMapper';

function row(overrides: Partial<SqliteStopRowDto> = {}): SqliteStopRowDto {
  return {
    stopId: 2072,
    stopName: 'Wyspiańskiego',
    stopDesc: 'Wyspiańskiego 02',
    stopCode: '02',
    stopType: 'tram',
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

    it('maps the post number and the vehicle type', () => {
      const stop = SqliteStopMapper.toStop(row());

      expect(stop.stopCode).toBe('02');
      expect(stop.vehicleType).toBe('tram');
    });

    it('turns NULL into "no post number" and "no vehicle type"', () => {
      const stop = SqliteStopMapper.toStop(row({ stopCode: null, stopType: null }));

      expect(stop.stopCode).toBeUndefined();
      expect(stop.vehicleType).toBeUndefined();
    });

    it.each(['bus', 'tram', 'bus-and-tram'])(
      'understands the stored vehicle type %p',
      (stopType) => {
        expect(SqliteStopMapper.toStop(row({ stopType })).vehicleType).toBe(stopType);
      },
    );

    it.each(['trolleybus', '', 'constructor'])(
      'ignores a stored vehicle type that is %p',
      (stopType) => {
        expect(SqliteStopMapper.toStop(row({ stopType })).vehicleType).toBeUndefined();
      },
    );

    it('rejects a row with impossible coordinates', () => {
      expect(() => SqliteStopMapper.toStop(row({ stopLat: 999 }))).toThrow('Latitude');
    });
  });

  describe('toRow', () => {
    it('turns a missing description into NULL', () => {
      const stop = SqliteStopMapper.toStop(row({ stopDesc: null }));

      expect(SqliteStopMapper.toRow(stop).stopDesc).toBeNull();
    });

    it('writes NULL for a missing post number and vehicle type', () => {
      const stop = SqliteStopMapper.toStop(row({ stopCode: null, stopType: null }));

      const written = SqliteStopMapper.toRow(stop);

      expect(written.stopCode).toBeNull();
      expect(written.stopType).toBeNull();
    });

    it('gives back the same row it was built from', () => {
      expect(SqliteStopMapper.toRow(SqliteStopMapper.toStop(row()))).toEqual(row());
    });
  });
});
