import { GeoBoundingBox } from '../../../domain/value-objects/GeoBoundingBox';
import { parseMapMessage } from '../parseMapMessage';

const VALID_MOVE = {
  type: 'MAP_MOVED',
  minLat: 54.34,
  maxLat: 54.36,
  minLon: 18.63,
  maxLon: 18.65,
  zoom: 16,
};

function text(value: unknown): string {
  return JSON.stringify(value);
}

describe('parseMapMessage', () => {
  describe('MAP_MOVED', () => {
    it('returns the visible area as a GeoBoundingBox', () => {
      const message = parseMapMessage(text(VALID_MOVE));

      expect(message).toEqual({
        type: 'MAP_MOVED',
        box: GeoBoundingBox.create({
          minLat: 54.34,
          maxLat: 54.36,
          minLon: 18.63,
          maxLon: 18.65,
          zoomLevel: 16,
        }),
      });
    });

    it('accepts a fractional zoom (pinch zoom gives values like 15.5)', () => {
      const message = parseMapMessage(text({ ...VALID_MOVE, zoom: 15.5 }));

      expect(message?.type === 'MAP_MOVED' ? message.box?.zoomLevel : undefined).toBe(15.5);
    });

    it.each([
      ['a longitude above 180 (map panned around the world)', { maxLon: 200 }],
      ['a longitude below -180', { minLon: -200 }],
      ['a latitude above 90', { maxLat: 95 }],
      ['corners in the wrong order', { minLat: 54.36, maxLat: 54.34 }],
      ['a negative zoom', { zoom: -1 }],
    ])('returns box null (no markers) for %s', (_label, change) => {
      expect(parseMapMessage(text({ ...VALID_MOVE, ...change }))).toEqual({
        type: 'MAP_MOVED',
        box: null,
      });
    });

    it.each([
      ['a missing field', { minLat: undefined }],
      ['text instead of a number', { maxLat: '54.36' }],
      ['null', { minLon: null }],
      ['a missing zoom', { zoom: undefined }],
    ])('rejects %s', (_label, change) => {
      expect(parseMapMessage(text({ ...VALID_MOVE, ...change }))).toBeNull();
    });

    it('rejects NaN, which JSON turns into null, and Infinity, which a huge number becomes', () => {
      expect(parseMapMessage(text({ ...VALID_MOVE, zoom: NaN }))).toBeNull();
      // Written as raw text on purpose: JSON.stringify can not produce an Infinity.
      const hugeMaxLat = text(VALID_MOVE).replace('54.36', '1e999');
      expect(parseMapMessage(hugeMaxLat)).toBeNull();
    });
  });

  describe('MAP_UNAVAILABLE', () => {
    it('is accepted and carries nothing else', () => {
      expect(parseMapMessage(text({ type: 'MAP_UNAVAILABLE', stopId: 5, junk: true }))).toEqual({
        type: 'MAP_UNAVAILABLE',
      });
    });
  });

  describe.each(['ADD_FAVORITE', 'OPEN_STOP'] as const)('%s', (type) => {
    it('returns the stop id', () => {
      expect(parseMapMessage(text({ type, stopId: 1234 }))).toEqual({ type, stopId: 1234 });
    });

    it.each([
      ['a missing id', {}],
      ['an id as text', { stopId: '1234' }],
      ['zero', { stopId: 0 }],
      ['a negative id', { stopId: -5 }],
      ['a fractional id', { stopId: 1.5 }],
      ['null', { stopId: null }],
    ])('rejects %s', (_label, extra) => {
      expect(parseMapMessage(text({ type, ...extra }))).toBeNull();
    });

    it('ignores extra fields, so a name or position from the page is never used', () => {
      const message = parseMapMessage(
        text({ type, stopId: 7, stopName: 'Fake', latitude: 1, longitude: 2 }),
      );

      expect(message).toEqual({ type, stopId: 7 });
    });
  });

  describe('text that is not a message', () => {
    it.each([
      ['broken JSON', '{"type": "MAP_MOVED"'],
      ['an empty string', ''],
      ['plain text', 'hello'],
      ['null', 'null'],
      ['a number', '42'],
      ['a string', '"MAP_MOVED"'],
      ['an array', '[{"type":"OPEN_STOP","stopId":1}]'],
      ['an unknown type', text({ type: 'DELETE_EVERYTHING', stopId: 1 })],
      ['an unknown type with valid bounds', text({ ...VALID_MOVE, type: 'MAP_RESIZED' })],
      ['a wrong-case type with valid bounds', text({ ...VALID_MOVE, type: 'map_moved' })],
      ['a missing type', text({ stopId: 1 })],
      ['a type in the wrong case', text({ type: 'open_stop', stopId: 1 })],
      ['a type that is not text', text({ type: 5, stopId: 1 })],
    ])('rejects %s', (_label, input) => {
      expect(parseMapMessage(input)).toBeNull();
    });
  });
});
