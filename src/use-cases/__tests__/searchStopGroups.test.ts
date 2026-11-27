import { Stop } from '../../domain/entities/Stop';
import { groupStops, StopGroup } from '../../domain/entities/StopGroup';
import { Coordinates } from '../../domain/value-objects/Coordinates';
import { buildSearchIndex, searchStopGroups } from '../searchStopGroups';

function stop(stopId: number, stopName: string, stopDesc?: string, stopCode?: string): Stop {
  return Stop.create({
    stopId,
    stopName,
    stopDesc,
    stopCode,
    coordinates: Coordinates.create(54.35, 18.64),
  });
}

// The two posts 4 and 5 stand at the same place with the same name: they are one stop.
const GROUPS = groupStops([
  stop(1, 'Oliwa PKP', 'Oliwa Dworzec'),
  stop(2, 'Żabianka'),
  stop(3, 'Łostowice Świętokrzyska', 'Gdańsk Łostowice'),
  stop(4, 'Dworzec Główny', 'Gdańsk Główny', '07'),
  stop(5, 'Dworzec Główny', 'Gdańsk Główny', '12'),
]);
const INDEX = buildSearchIndex(GROUPS);

function ids(groups: StopGroup[]): number[] {
  return groups.map((g) => g.id);
}

describe('searchStopGroups', () => {
  it('has one stop for the two posts of "Dworzec Główny"', () => {
    expect(ids(GROUPS)).toEqual([1, 2, 3, 4]);
  });

  it('keeps every stop for an empty query', () => {
    expect(ids(searchStopGroups(INDEX, ''))).toEqual([1, 2, 3, 4]);
  });

  it('keeps every stop for a query of spaces only', () => {
    expect(ids(searchStopGroups(INDEX, '   '))).toEqual([1, 2, 3, 4]);
  });

  it('finds a stop by a part of its name', () => {
    expect(ids(searchStopGroups(INDEX, 'oliwa'))).toEqual([1]);
  });

  it('finds a stop by a part of a word, so results appear while typing', () => {
    expect(ids(searchStopGroups(INDEX, 'dwor'))).toEqual([1, 4]);
    // One letter already narrows the list: "d" is also in "Gdańsk" (the description of stop 3).
    expect(ids(searchStopGroups(INDEX, 'd'))).toEqual([1, 3, 4]);
  });

  it('finds a stop by its description when the name does not match', () => {
    expect(ids(searchStopGroups(INDEX, 'gdańsk główny'))).toEqual([4]);
  });

  it('ignores upper and lower case', () => {
    expect(ids(searchStopGroups(INDEX, 'OLIWA'))).toEqual([1]);
  });

  it('ignores spaces around the query', () => {
    expect(ids(searchStopGroups(INDEX, '  oliwa  '))).toEqual([1]);
  });

  it('finds Polish letters typed without the marks', () => {
    expect(ids(searchStopGroups(INDEX, 'zabianka'))).toEqual([2]);
    expect(ids(searchStopGroups(INDEX, 'swietokrzyska'))).toEqual([3]);
    expect(ids(searchStopGroups(INDEX, 'glowny'))).toEqual([4]);
  });

  it('finds the letter ł typed as l', () => {
    expect(ids(searchStopGroups(INDEX, 'lostowice'))).toEqual([3]);
  });

  it('finds Polish letters typed with the marks, in lower and in upper case', () => {
    expect(ids(searchStopGroups(INDEX, 'Żabianka'))).toEqual([2]);
    expect(ids(searchStopGroups(INDEX, 'żabianka'))).toEqual([2]);
    expect(ids(searchStopGroups(INDEX, 'ŁOSTOWICE'))).toEqual([3]);
  });

  it.each([
    ['ą', 'a'],
    ['ć', 'c'],
    ['ę', 'e'],
    ['ł', 'l'],
    ['ń', 'n'],
    ['ó', 'o'],
    ['ś', 's'],
    ['ź', 'z'],
    ['ż', 'z'],
  ])('treats %s and %s as the same letter', (withMark, plain) => {
    const index = buildSearchIndex([StopGroup.create([stop(1, `X${withMark}X`)])]);

    expect(searchStopGroups(index, `x${plain}x`)).toHaveLength(1);
    expect(searchStopGroups(index, `x${withMark.toUpperCase()}x`)).toHaveLength(1);
  });

  it('returns every match, not only the first', () => {
    expect(ids(searchStopGroups(INDEX, 'dworzec'))).toEqual([1, 4]);
  });

  it('finds a stop by the number of one of its posts', () => {
    expect(ids(searchStopGroups(INDEX, '07'))).toEqual([4]);
    expect(ids(searchStopGroups(INDEX, '12'))).toEqual([4]);
  });

  it('finds a stop by name together with a post number', () => {
    expect(ids(searchStopGroups(INDEX, 'dworzec 07'))).toEqual([4]);
    expect(ids(searchStopGroups(INDEX, 'dworzec 12'))).toEqual([4]);
  });

  it('does not find a post number that the stop does not have', () => {
    expect(searchStopGroups(INDEX, 'dworzec 99')).toEqual([]);
  });

  it('does not care about the order of the words', () => {
    expect(ids(searchStopGroups(INDEX, '07 dworzec'))).toEqual([4]);
  });

  it('needs every word to match', () => {
    expect(searchStopGroups(INDEX, 'dworzec xyz')).toEqual([]);
  });

  it('ignores extra spaces between the words', () => {
    expect(ids(searchStopGroups(INDEX, '  dworzec    07 '))).toEqual([4]);
  });

  it('returns an empty list when nothing matches', () => {
    expect(searchStopGroups(INDEX, 'xyz')).toEqual([]);
  });

  it('works for a stop that has no description', () => {
    const index = buildSearchIndex([StopGroup.create([stop(9, 'Plain')])]);

    expect(ids(searchStopGroups(index, 'plain'))).toEqual([9]);
  });

  it('works for a list of no stops', () => {
    expect(searchStopGroups(buildSearchIndex([]), 'oliwa')).toEqual([]);
  });

  it('returns the same stop objects that went into the index, in the same order', () => {
    const found = searchStopGroups(INDEX, 'dworzec');

    expect(found[0]).toBe(GROUPS[0]);
    expect(found[1]).toBe(GROUPS[3]);
  });

  it('does not change the index it was given', () => {
    const before = INDEX.map((entry) => entry.text);

    searchStopGroups(INDEX, 'oliwa');

    expect(INDEX.map((entry) => entry.text)).toEqual(before);
  });

  it('finds the hidden description of a second post too', () => {
    const group = StopGroup.create([
      stop(1, 'Rewerenda', 'Gdynia Rewerenda', '01'),
      stop(2, 'Rewerenda', 'Chwaszczyno Rewerenda', '02'),
    ]);

    expect(searchStopGroups(buildSearchIndex([group]), 'chwaszczyno')).toHaveLength(1);
  });
});
