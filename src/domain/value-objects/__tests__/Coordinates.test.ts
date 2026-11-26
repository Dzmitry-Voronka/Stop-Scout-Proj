import { Coordinates } from '.././Coordinates';

describe('Coordinates', () => {
  describe('valid input', () => {
    it('keeps the latitude and longitude', () => {
      const coordinates = Coordinates.create(54.352, 18.646);

      expect(coordinates.latitude).toBe(54.352);
      expect(coordinates.longitude).toBe(18.646);
    });

    it.each([
      [-90, -180],
      [90, 180],
      [0, 0],
    ])('accepts the edge values %p, %p', (latitude, longitude) => {
      expect(() => Coordinates.create(latitude, longitude)).not.toThrow();
    });
  });

  describe('invalid latitude', () => {
    it.each([90.0001, -90.0001, 1000, NaN, Infinity, -Infinity])('rejects %p', (latitude) => {
      expect(() => Coordinates.create(latitude, 18)).toThrow('Latitude');
    });
  });

  describe('invalid longitude', () => {
    it.each([180.0001, -180.0001, 1000, NaN, Infinity, -Infinity])('rejects %p', (longitude) => {
      expect(() => Coordinates.create(54, longitude)).toThrow('Longitude');
    });
  });

  describe('equality', () => {
    it('is equal by value, not by reference', () => {
      expect(Coordinates.create(54.352, 18.646).equals(Coordinates.create(54.352, 18.646))).toBe(
        true,
      );
    });

    it('is not equal when the latitude differs', () => {
      expect(Coordinates.create(54.352, 18.646).equals(Coordinates.create(54.353, 18.646))).toBe(
        false,
      );
    });

    it('is not equal when the longitude differs', () => {
      expect(Coordinates.create(54.352, 18.646).equals(Coordinates.create(54.352, 18.647))).toBe(
        false,
      );
    });
  });
});
