import { StopGroup } from '../domain/entities/StopGroup';

// The Polish letters with marks and what they look like on a keyboard without them.
// A table is used instead of Unicode normalisation: it is much cheaper, and the stop data
// contains no other letters with marks.
const POLISH_LETTERS: Record<string, string> = {
  ą: 'a',
  ć: 'c',
  ę: 'e',
  ł: 'l',
  ń: 'n',
  ó: 'o',
  ś: 's',
  ź: 'z',
  ż: 'z',
};
const POLISH_LETTER_PATTERN = /[ąćęłńóśźż]/g;

// Lower case and without the marks of Polish letters: "Żabianka" and "zabianka" are the same text.
function toSearchText(text: string): string {
  return text.toLowerCase().replace(POLISH_LETTER_PATTERN, (letter) => POLISH_LETTERS[letter]);
}

export interface SearchEntry {
  group: StopGroup;
  text: string;
}

// The stops with their text prepared for searching. It is built once, when the list is loaded, so
// typing in the search box only has to prepare the short query and compare, not every stop again.
export type StopSearchIndex = readonly SearchEntry[];

// The text of a stop is its name and, from every post, the description and the post number. So
// "dworzec 07" finds the stop "Dworzec Główny" that has a post 07.
export function buildSearchIndex(groups: StopGroup[]): StopSearchIndex {
  return groups.map((group) => ({
    group,
    text: toSearchText(
      [group.name, ...group.posts.flatMap((post) => [post.stopDesc, post.stopCode])].join(' '),
    ),
  }));
}

// Keeps the stops that match every word of the query, in any order. An empty query keeps all.
export function searchStopGroups(index: StopSearchIndex, query: string): StopGroup[] {
  const words = toSearchText(query)
    .split(/\s+/)
    .filter((word) => word !== '');
  const matching =
    words.length === 0
      ? index
      : index.filter((entry) => words.every((word) => entry.text.includes(word)));
  return matching.map((entry) => entry.group);
}
