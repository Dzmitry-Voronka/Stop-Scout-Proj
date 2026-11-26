import { ZtmDepartureDto } from '../../dto/ZtmDepartureDto';
import { ZtmStopDto } from '../../dto/ZtmStopDto';
import { ZtmApiMapper } from '.././ZtmApiMapper';

// Samples copied from real ZTM responses (stop 2072 and a night departure).
function stopDto(overrides: Partial<ZtmStopDto> = {}): ZtmStopDto {
  return {
    stopId: 2072,
    stopName: 'Wyspiańskiego',
    stopDesc: 'Wyspiańskiego',
    stopLat: 54.37641,
    stopLon: 18.62351,
    ...overrides,
  };
}

function departureDto(overrides: Partial<ZtmDepartureDto> = {}): ZtmDepartureDto {
  return {
    id: 'T22R403',
    routeId: 403,
    routeShortName: 'N3',
    headsign: 'Dworzec Główny',
    theoreticalTime: '2026-11-10T23:06:00Z',
    estimatedTime: '2026-11-10T23:04:58Z',
    delayInSeconds: -61,
    ...overrides,
  };
}

describe('ZtmApiMapper', () => {
  describe('toStop', () => {
    it('maps a complete stop', () => {
      const stop = ZtmApiMapper.toStop(stopDto());

      expect(stop.stopId).toBe(2072);
      expect(stop.stopName).toBe('Wyspiańskiego');
      expect(stop.coordinates.latitude).toBe(54.37641);
      expect(stop.coordinates.longitude).toBe(18.62351);
    });

    it('uses the description when the name is null', () => {
      const stop = ZtmApiMapper.toStop(
        stopDto({ stopId: 37010, stopName: null, stopDesc: 'Witomińska' }),
      );

      expect(stop.stopName).toBe('Witomińska');
    });

    it('uses the description when the name is blank', () => {
      const stop = ZtmApiMapper.toStop(stopDto({ stopName: '   ', stopDesc: 'Witomińska' }));

      expect(stop.stopName).toBe('Witomińska');
    });

    it('falls back to the stop id when there is no name and no description', () => {
      const stop = ZtmApiMapper.toStop(stopDto({ stopId: 777, stopName: null, stopDesc: null }));

      expect(stop.stopName).toBe('Przystanek #777');
    });

    it('prefers the name over the description', () => {
      const stop = ZtmApiMapper.toStop(stopDto({ stopName: 'Name', stopDesc: 'Description' }));

      expect(stop.stopName).toBe('Name');
      expect(stop.stopDesc).toBe('Description');
    });

    it('keeps the post number of the stop', () => {
      expect(ZtmApiMapper.toStop(stopDto({ stopCode: '07' })).stopCode).toBe('07');
    });

    it.each([null, undefined, '', '  '])('has no post number for %p', (stopCode) => {
      expect(ZtmApiMapper.toStop(stopDto({ stopCode })).stopCode).toBeUndefined();
    });

    it('does not lose the whole stop when the post number is not a string', () => {
      const stop = ZtmApiMapper.toStop(stopDto({ stopCode: 7 as unknown as string }));

      expect(stop.stopId).toBe(2072);
      expect(stop.stopCode).toBeUndefined();
    });

    it.each([
      ['BUS', 'bus'],
      ['TRAM', 'tram'],
      ['BUS_TRAM', 'bus-and-tram'],
    ])('maps the stop type %p to %p', (type, expected) => {
      expect(ZtmApiMapper.toStop(stopDto({ type })).vehicleType).toBe(expected);
    });

    it.each(['UNKNOWN', 'TROLLEYBUS', 'constructor', '', null, undefined])(
      'has no vehicle type for %p',
      (type) => {
        expect(ZtmApiMapper.toStop(stopDto({ type })).vehicleType).toBeUndefined();
      },
    );

    it('rejects coordinates outside the valid range', () => {
      expect(() => ZtmApiMapper.toStop(stopDto({ stopLat: 123 }))).toThrow('Latitude');
    });

    it('rejects an invalid stop id', () => {
      expect(() => ZtmApiMapper.toStop(stopDto({ stopId: 0 }))).toThrow('id');
    });
  });

  describe('toStops', () => {
    it('skips invalid rows and keeps the valid ones', () => {
      const stops = ZtmApiMapper.toStops([
        stopDto({ stopId: 1 }),
        stopDto({ stopId: 2, stopLat: NaN }),
        stopDto({ stopId: 3 }),
      ]);

      expect(stops.map((s) => s.stopId)).toEqual([1, 3]);
    });

    it('returns an empty list for an empty input', () => {
      expect(ZtmApiMapper.toStops([])).toEqual([]);
    });
  });

  describe('toDeparture', () => {
    it('maps a real night departure', () => {
      const departure = ZtmApiMapper.toDeparture(departureDto());

      expect(departure.headsign).toBe('Dworzec Główny');
      expect(departure.routeNumber.value).toBe('N3');
      expect(departure.routeNumber.isNightLine()).toBe(true);
    });

    it('shows the line name (N1) and not the internal route id (401)', () => {
      const departure = ZtmApiMapper.toDeparture(
        departureDto({ routeId: 401, routeShortName: 'N1' }),
      );

      expect(departure.routeNumber.value).toBe('N1');
    });

    it.each([null, undefined, ''])('falls back to routeId when routeShortName is %p', (short) => {
      const departure = ZtmApiMapper.toDeparture(
        departureDto({ routeId: 143, routeShortName: short }),
      );

      expect(departure.routeNumber.value).toBe('143');
    });

    it('still strips the operator prefix from the line number', () => {
      const departure = ZtmApiMapper.toDeparture(departureDto({ routeShortName: '10177' }));

      expect(departure.routeNumber.value).toBe('177');
    });

    it('builds a unique id from the API id and the planned time', () => {
      const first = ZtmApiMapper.toDeparture(
        departureDto({ id: 'T31R6', theoreticalTime: '2026-11-10T22:45:00Z' }),
      );
      const second = ZtmApiMapper.toDeparture(
        departureDto({ id: 'T31R6', theoreticalTime: '2026-11-10T22:55:00Z' }),
      );

      expect(first.id).not.toBe(second.id);
    });

    it('prefers the estimated time over the planned time', () => {
      const departure = ZtmApiMapper.toDeparture(departureDto());

      expect(departure.departureTime.getTime()).toBe(Date.UTC(2026, 10, 10, 23, 4, 58));
    });

    it('uses the planned time when there is no estimate', () => {
      const departure = ZtmApiMapper.toDeparture(departureDto({ estimatedTime: null }));

      expect(departure.departureTime.getTime()).toBe(Date.UTC(2026, 10, 10, 23, 6, 0));
    });

    it('rejects an unreadable time', () => {
      expect(() =>
        ZtmApiMapper.toDeparture(departureDto({ estimatedTime: null, theoreticalTime: 'soon' })),
      ).toThrow('valid date');
    });

    it('turns a missing delay into "on time"', () => {
      const departure = ZtmApiMapper.toDeparture(departureDto({ delayInSeconds: null }));

      expect(departure.delay.label).toBe('Na czas');
    });

    it('keeps a real delay', () => {
      const departure = ZtmApiMapper.toDeparture(departureDto({ delayInSeconds: 200 }));

      expect(departure.delay.label).toBe('+3 min');
    });

    it('treats an early departure (negative delay) as on time', () => {
      expect(ZtmApiMapper.toDeparture(departureDto({ delayInSeconds: -143 })).delay.label).toBe(
        'Na czas',
      );
    });
  });

  describe('toDepartures', () => {
    it('skips invalid rows and keeps the valid ones', () => {
      const departures = ZtmApiMapper.toDepartures([
        departureDto({ id: 'good-1' }),
        departureDto({ id: 'bad', estimatedTime: null, theoreticalTime: 'soon' }),
        departureDto({ id: 'good-2' }),
      ]);

      expect(departures).toHaveLength(2);
      expect(departures[0].id).toContain('good-1');
      expect(departures[1].id).toContain('good-2');
    });
  });
});
