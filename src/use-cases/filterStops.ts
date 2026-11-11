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

// Keeps the stops that match every word of the query, in any order. A word can match the name, the
// description or the post number, so "dworzec 07" finds post 07 of "Dworzec Główny".
// An empty query keeps every stop.
export function filterStops(stops: Stop[], query: string): Stop[] {
  const words = toSearchText(query)
    .split(/\s+/)
    .filter((word) => word !== '');
  if (words.length === 0) {
    return stops;
  }
  return stops.filter((stop) => {
    const searchable = toSearchText([stop.stopName, stop.stopDesc, stop.stopCode].join(' '));
    return words.every((word) => searchable.includes(word));
  });
}
