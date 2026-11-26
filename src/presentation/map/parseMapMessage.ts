import { GeoBoundingBox } from '../../domain/value-objects/GeoBoundingBox';

// What the app understands from the web page. Anything else is rejected.
// MAP_UNAVAILABLE: the page could not load Leaflet (for example no internet).
// MAP_MOVED with box null means "the visible area is not a valid rectangle": show no markers.
export type MapMessage =
  | { type: 'MAP_MOVED'; box: GeoBoundingBox | null }
  | { type: 'ADD_FAVORITE'; stopId: number }
  | { type: 'OPEN_STOP'; stopId: number }
  | { type: 'MAP_UNAVAILABLE' };

// The page is not trusted: its text may be broken or made up, so nothing is used before it is checked.
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isStopId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function parseMapMoved(data: Record<string, unknown>): MapMessage | null {
  const { minLat, maxLat, minLon, maxLon, zoom } = data;
  if (
    !isFiniteNumber(minLat) ||
    !isFiniteNumber(maxLat) ||
    !isFiniteNumber(minLon) ||
    !isFiniteNumber(maxLon) ||
    !isFiniteNumber(zoom)
  ) {
    return null;
  }
  try {
    return {
      type: 'MAP_MOVED',
      box: GeoBoundingBox.create({ minLat, maxLat, minLon, maxLon, zoomLevel: zoom }),
    };
  } catch {
    // Numbers, but not a valid area (for example Leaflet reports a longitude above 180 after the
    // user pans around the world). The map did move, so the old markers must go.
    return { type: 'MAP_MOVED', box: null };
  }
}

// Returns the message, or null when the text is not a message the app accepts.
export function parseMapMessage(text: string): MapMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(data)) {
    return null;
  }
  switch (data.type) {
    case 'MAP_MOVED':
      return parseMapMoved(data);
    case 'MAP_UNAVAILABLE':
      return { type: 'MAP_UNAVAILABLE' };
    case 'ADD_FAVORITE':
    case 'OPEN_STOP':
      return isStopId(data.stopId) ? { type: data.type, stopId: data.stopId } : null;
    default:
      return null;
  }
}
