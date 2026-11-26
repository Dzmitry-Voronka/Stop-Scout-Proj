import { Coordinates } from '../Coordinates';
import { GeoBoundingBox, GeoBoundingBoxProps } from '../GeoBoundingBox';

// A small area around the centre of Gdańsk.
function props(overrides: Partial<GeoBoundingBoxProps> = {}): GeoBoundingBoxProps {
  return {
    minLat: 54.3,
    maxLat: 54.4,
    minLon: 18.5,
    maxLon: 18.7,
    zoomLevel: 15,
    ...overrides,
  };
}

describe('GeoBoundingBox', () => {
  describe('creation', () => {
    it('keeps the given values', () => {
      const box = GeoBoundingBox.create(props());

      expect(box.minLat).toBe(54.3);
      expect(box.maxLat).toBe(54.4);
      expect(box.minLon).toBe(18.5);
      expect(box.maxLon).toBe(18.7);
      expect(box.zoomLevel).toBe(15);
    });

    it('accepts an area with no size (a single point)', () => {
      expect(() => GeoBoundingBox.create(props({ maxLat: 54.3, maxLon: 18.5 }))).not.toThrow();
    });

    it('rejects a minimum latitude above the maximum', () => {
      expect(() => GeoBoundingBox.create(props({ minLat: 54.5 }))).toThrow('minLat');
    });

    it('rejects a minimum longitude above the maximum', () => {
      expect(() => GeoBoundingBox.create(props({ minLon: 18.9 }))).toThrow('minLon');
    });

    it.each([
      ['minLat', 95],
      ['minLat', -95],
      ['maxLat', 95],
      ['minLon', -181],
      ['maxLon', 181],
      ['minLat', NaN],
      ['maxLon', Infinity],
    ])('rejects %s = %p (not a real position)', (field, value) => {
      expect(() => GeoBoundingBox.create(props({ [field]: value }))).toThrow();
    });

    it.each([-1, NaN, Infinity, -Infinity])('rejects the zoom level %p', (zoomLevel) => {
      expect(() => GeoBoundingBox.create(props({ zoomLevel }))).toThrow('Zoom');
    });

    it.each([0, 14.5, 19])('accepts the zoom level %p', (zoomLevel) => {
      expect(() => GeoBoundingBox.create(props({ zoomLevel }))).not.toThrow();
    });
  });

  describe('shouldRenderMarkers', () => {
    it('knows that markers start at zoom 15', () => {
      expect(GeoBoundingBox.MIN_ZOOM_FOR_MARKERS).toBe(15);
    });

    it.each([0, 10, 14, 14.9])('is false below zoom 15 (zoom %p)', (zoomLevel) => {
      expect(GeoBoundingBox.create(props({ zoomLevel })).shouldRenderMarkers()).toBe(false);
    });

    it.each([15, 16, 18, 19])('is true from zoom 15 (zoom %p)', (zoomLevel) => {
      expect(GeoBoundingBox.create(props({ zoomLevel })).shouldRenderMarkers()).toBe(true);
    });
  });

  describe('contains', () => {
    const box = GeoBoundingBox.create(props());

    it('is true for a point inside', () => {
      expect(box.contains(Coordinates.create(54.35, 18.6))).toBe(true);
    });

    it('is true for a point on the border and on the corners', () => {
      expect(box.contains(Coordinates.create(54.3, 18.5))).toBe(true);
      expect(box.contains(Coordinates.create(54.4, 18.7))).toBe(true);
      expect(box.contains(Coordinates.create(54.3, 18.6))).toBe(true);
    });

    it.each([
      [54.2, 18.6],
      [54.5, 18.6],
      [54.35, 18.4],
      [54.35, 18.8],
    ])('is false for the point outside at %p, %p', (latitude, longitude) => {
      expect(box.contains(Coordinates.create(latitude, longitude))).toBe(false);
    });

    it('is false for a point that is just outside the border', () => {
      expect(box.contains(Coordinates.create(54.3 - 0.000001, 18.6))).toBe(false);
    });
  });

  describe('equality', () => {
    it('is equal by value', () => {
      expect(GeoBoundingBox.create(props()).equals(GeoBoundingBox.create(props()))).toBe(true);
    });

    it.each([
      { minLat: 54.31 },
      { maxLat: 54.41 },
      { minLon: 18.51 },
      { maxLon: 18.71 },
      { zoomLevel: 16 },
    ])('is not equal when %p differs', (change) => {
      expect(GeoBoundingBox.create(props()).equals(GeoBoundingBox.create(props(change)))).toBe(
        false,
      );
    });
  });
});
