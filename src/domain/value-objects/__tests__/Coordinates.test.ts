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

  describe('accuracy', () => {
    it('is unknown (null) when none is given', () => {
      expect(Coordinates.create(54.352, 18.646).accuracy).toBeNull();
    });

    it('keeps a GPS accuracy in metres', () => {
      expect(Coordinates.create(54.352, 18.646, 5).accuracy).toBe(5);
    });

    it('accepts an accuracy of exactly 0', () => {
      expect(Coordinates.create(54.352, 18.646, 0).accuracy).toBe(0);
    });

    it.each([-1, NaN, Infinity, -Infinity])(
      'turns the unusable accuracy %p into "unknown" and keeps the position',
      (accuracy) => {
        const coordinates = Coordinates.create(54.352, 18.646, accuracy);

        expect(coordinates.accuracy).toBeNull();
        expect(coordinates.latitude).toBe(54.352);
      },
    );

    it('does not make two measurements of one place different', () => {
      const first = Coordinates.create(54.352, 18.646, 5);
      const second = Coordinates.create(54.352, 18.646, 40);

      expect(first.equals(second)).toBe(true);
    });
  });

  describe('distanceToInMeters', () => {
    const GDANSK_GLOWNY = Coordinates.create(54.352, 18.646);
    const SOPOT = Coordinates.create(54.4418, 18.56);

    it('is about 11.4 km from Gdańsk Główny to Sopot', () => {
      const distance = GDANSK_GLOWNY.distanceToInMeters(SOPOT);

      expect(distance).toBeGreaterThanOrEqual(11000);
      expect(distance).toBeLessThanOrEqual(12000);
    });

    it('is 0 between a place and itself', () => {
      expect(GDANSK_GLOWNY.distanceToInMeters(GDANSK_GLOWNY)).toBe(0);
    });

    it('is the same in both directions', () => {
      expect(GDANSK_GLOWNY.distanceToInMeters(SOPOT)).toBe(SOPOT.distanceToInMeters(GDANSK_GLOWNY));
    });

    it('is 111195 m for one degree along the equator', () => {
      const origin = Coordinates.create(0, 0);

      expect(origin.distanceToInMeters(Coordinates.create(0, 1))).toBe(111195);
      expect(origin.distanceToInMeters(Coordinates.create(1, 0))).toBe(111195);
    });

    it('is shorter along a parallel far from the equator (a degree of longitude shrinks)', () => {
      const atEquator = Coordinates.create(0, 0).distanceToInMeters(Coordinates.create(0, 1));
      const atGdansk = Coordinates.create(54, 0).distanceToInMeters(Coordinates.create(54, 1));

      expect(atGdansk).toBeLessThan(atEquator * 0.6);
    });

    it('is about 111 m for 0.001 degrees of latitude', () => {
      const north = Coordinates.create(54.353, 18.646);

      expect(GDANSK_GLOWNY.distanceToInMeters(north)).toBe(111);
    });

    it('works for opposite points of the Earth (half of its circumference)', () => {
      const distance = Coordinates.create(0, 0).distanceToInMeters(Coordinates.create(0, 180));

      expect(distance).toBe(20015087);
    });

    it('does not give NaN for opposite points where rounding pushes the formula above 1', () => {
      // For these two points the formula's intermediate value is 1.0000000000000002.
      const from = Coordinates.create(-82, -179);
      const to = Coordinates.create(82, 1);

      expect(from.distanceToInMeters(to)).toBe(20015087);
    });

    it('works across the poles and the date line without a NaN', () => {
      const distance = Coordinates.create(90, 0).distanceToInMeters(Coordinates.create(-90, 0));

      expect(Number.isNaN(distance)).toBe(false);
      expect(distance).toBe(20015087);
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
