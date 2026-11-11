import { Stop } from '../domain/entities/Stop';
import { Coordinates } from '../domain/value-objects/Coordinates';
import { filterStops } from './filterStops';

function stop(stopId: number, stopName: string, stopDesc?: string): Stop {
  return Stop.create({
    stopId,
    stopName,
    stopDesc,
    coordinates: Coordinates.create(54.35, 18.64),
  });
}

const STOPS = [
  stop(1, 'Oliwa PKP', 'Oliwa Dworzec'),
  stop(2, 'Żabianka'),
  stop(3, 'Łostowice Świętokrzyska', 'Gdańsk Łostowice'),
  stop(4, 'Dworzec Główny', 'Gdańsk Główny'),
];

function ids(stops: Stop[]): number[] {
  return stops.map((s) => s.stopId);
}

describe('filterStops', () => {
  it('keeps every stop for an empty query', () => {
    expect(ids(filterStops(STOPS, ''))).toEqual([1, 2, 3, 4]);
  });

  it('keeps every stop for a query of spaces only', () => {
    expect(ids(filterStops(STOPS, '   '))).toEqual([1, 2, 3, 4]);
  });

  it('finds a stop by a part of its name', () => {
    expect(ids(filterStops(STOPS, 'oliwa'))).toEqual([1]);
  });

  it('finds a stop by its description when the name does not match', () => {
    expect(ids(filterStops(STOPS, 'gdańsk główny'))).toEqual([4]);
  });

  it('ignores upper and lower case', () => {
    expect(ids(filterStops(STOPS, 'OLIWA'))).toEqual([1]);
  });

  it('ignores spaces around the query', () => {
    expect(ids(filterStops(STOPS, '  oliwa  '))).toEqual([1]);
  });

  it('finds Polish letters typed without the marks', () => {
    expect(ids(filterStops(STOPS, 'zabianka'))).toEqual([2]);
    expect(ids(filterStops(STOPS, 'swietokrzyska'))).toEqual([3]);
  });

  it('finds the letter ł typed as l', () => {
    expect(ids(filterStops(STOPS, 'lostowice'))).toEqual([3]);
  });

  it('finds Polish letters typed with the marks', () => {
    expect(ids(filterStops(STOPS, 'Żabianka'))).toEqual([2]);
  });

  it('returns every match, not only the first', () => {
    expect(ids(filterStops(STOPS, 'dworzec'))).toEqual([1, 4]);
  });

  it('returns an empty list when nothing matches', () => {
    expect(filterStops(STOPS, 'xyz')).toEqual([]);
  });

  it('works for a stop that has no description', () => {
    expect(ids(filterStops([stop(9, 'Plain')], 'plain'))).toEqual([9]);
  });

  it('does not change the list it was given', () => {
    const input = [...STOPS];

    filterStops(input, 'oliwa');

    expect(input).toEqual(STOPS);
  });
});
