// The departures screen is opened for one stop, which can have several posts. Their ids travel in
// the address as one text: /stop/1016,1017
const SEPARATOR = ',';
// A real stop has a handful of posts; a longer list in an address is not a stop.
export const MAX_POSTS_IN_ADDRESS = 30;

export function formatStopIds(stopIds: number[]): string {
  return stopIds.join(SEPARATOR);
}

// The ids from the address, or null when the text is not a valid list. The address can be typed
// or damaged, so nothing is used before it is checked.
export function parseStopIds(text: string | undefined): number[] | null {
  if (text === undefined || text.trim() === '') {
    return null;
  }
  const parts = text.split(SEPARATOR);
  if (parts.length > MAX_POSTS_IN_ADDRESS) {
    return null;
  }
  const ids: number[] = [];
  for (const part of parts) {
    if (!/^[0-9]+$/.test(part)) {
      return null;
    }
    const id = Number(part);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return null;
    }
    if (!ids.includes(id)) {
      ids.push(id);
    }
  }
  return ids;
}
