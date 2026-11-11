import { Stop } from '../domain/entities/Stop';

// The "combining marks" block of Unicode: after NFD, "ż" becomes "z" plus a separate mark.
const FIRST_COMBINING_MARK = 0x0300;
const LAST_COMBINING_MARK = 0x036f;
const COMBINING_MARKS = new RegExp(
  `[${String.fromCharCode(FIRST_COMBINING_MARK)}-${String.fromCharCode(LAST_COMBINING_MARK)}]`,
  'g',
);

// Lower case, and without the marks of Polish letters: "Żabianka" and "zabianka" are the same text.
// "ł" has no separate mark (it is its own letter), so it is replaced by hand.
function toSearchText(text: string): string {
  return text
    .toLocaleLowerCase('pl')
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .replace(/ł/g, 'l');
}

// Keeps the stops whose name or description contains the query. An empty query keeps every stop.
export function filterStops(stops: Stop[], query: string): Stop[] {
  const needle = toSearchText(query.trim());
  if (needle === '') {
    return stops;
  }
  return stops.filter(
    (stop) =>
      toSearchText(stop.stopName).includes(needle) ||
      (stop.stopDesc !== undefined && toSearchText(stop.stopDesc).includes(needle)),
  );
}
