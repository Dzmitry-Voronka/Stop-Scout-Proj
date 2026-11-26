import { Coordinates } from '../../value-objects/Coordinates';
import { Stop, StopProps } from '.././Stop';

function validProps(overrides: Partial<StopProps> = {}): StopProps {
  return {
    stopId: 2072,
    stopName: 'Wyspiańskiego',
    coordinates: Coordinates.create(54.37641, 18.62351),
    ...overrides,
  };
}

describe('Stop', () => {
  describe('creation', () => {
    it('keeps the given values', () => {
      const stop = Stop.create(validProps({ stopDesc: 'Wyspiańskiego 02' }));

      expect(stop.stopId).toBe(2072);
      expect(stop.stopName).toBe('Wyspiańskiego');
      expect(stop.stopDesc).toBe('Wyspiańskiego 02');
      expect(stop.coordinates.equals(Coordinates.create(54.37641, 18.62351))).toBe(true);
    });

    it('trims the name', () => {
      expect(Stop.create(validProps({ stopName: '  Oliwa  ' })).stopName).toBe('Oliwa');
    });

    it('works without a description', () => {
      expect(Stop.create(validProps()).stopDesc).toBeUndefined();
    });

    it('keeps the post number and the vehicle type', () => {
      const stop = Stop.create(validProps({ stopCode: '07', vehicleType: 'tram' }));

      expect(stop.stopCode).toBe('07');
      expect(stop.vehicleType).toBe('tram');
    });

    it('trims the post number', () => {
      expect(Stop.create(validProps({ stopCode: ' 07 ' })).stopCode).toBe('07');
    });

    it.each(['', '   '])('treats a blank post number %p as no post number', (stopCode) => {
      expect(Stop.create(validProps({ stopCode })).stopCode).toBeUndefined();
    });

    it('works without a post number and a vehicle type', () => {
      const stop = Stop.create(validProps());

      expect(stop.stopCode).toBeUndefined();
      expect(stop.vehicleType).toBeUndefined();
    });
  });

  describe('invalid id', () => {
    it.each([0, -5, 1.5, NaN, Infinity])('rejects %p', (stopId) => {
      expect(() => Stop.create(validProps({ stopId }))).toThrow('id');
    });
  });

  describe('invalid name', () => {
    it.each(['', '   '])('rejects %p', (stopName) => {
      expect(() => Stop.create(validProps({ stopName }))).toThrow('name');
    });
  });

  describe('distanceToInMeters', () => {
    it('is the distance from the stop to a point', () => {
      const stop = Stop.create(validProps({ coordinates: Coordinates.create(54.352, 18.646) }));

      expect(stop.distanceToInMeters(Coordinates.create(54.353, 18.646))).toBe(111);
    });

    it('is 0 for the point where the stop is', () => {
      const stop = Stop.create(validProps());

      expect(stop.distanceToInMeters(stop.coordinates)).toBe(0);
    });
  });

  describe('identity', () => {
    it('is the same stop when the id matches, even if the name differs', () => {
      const a = Stop.create(validProps({ stopName: 'Old name' }));
      const b = Stop.create(validProps({ stopName: 'New name' }));

      expect(a.equals(b)).toBe(true);
    });

    it('is a different stop when the id differs', () => {
      const a = Stop.create(validProps({ stopId: 1 }));
      const b = Stop.create(validProps({ stopId: 2 }));

      expect(a.equals(b)).toBe(false);
    });
  });
});
