import { Stop } from '../../domain/entities/Stop';
import { groupStops, StopGroup } from '../../domain/entities/StopGroup';
import { Coordinates } from '../../domain/value-objects/Coordinates';
import { indexStopGroups } from '../indexStopGroups';

function post(stopId: number, stopName: string, stopCode?: string): Stop {
  return Stop.create({
    stopId,
    stopName,
    stopCode,
    coordinates: Coordinates.create(54.35, 18.64),
  });
}

describe('indexStopGroups', () => {
  const groups = groupStops([
    post(1, 'Oliwa', '01'),
    post(2, 'Oliwa', '02'),
    post(3, 'Oliwa'),
    post(4, 'Wrzeszcz'),
  ]);
  const index = indexStopGroups(groups);

  it('leads every post, also a hidden one, to its stop', () => {
    expect(index.groupByPostId.get(1)).toBe(groups[0]);
    expect(index.groupByPostId.get(2)).toBe(groups[0]);
    expect(index.groupByPostId.get(3)).toBe(groups[0]);
    expect(index.groupByPostId.get(4)).toBe(groups[1]);
  });

  it('knows nothing about a post that does not exist', () => {
    expect(index.groupByPostId.get(99)).toBeUndefined();
  });

  it('shows the numbered posts of a stop and hides its post without a number', () => {
    expect(index.shownPostIds.has(1)).toBe(true);
    expect(index.shownPostIds.has(2)).toBe(true);
    expect(index.shownPostIds.has(3)).toBe(false);
  });

  it('shows the posts of a stop that has no numbered post at all', () => {
    expect(index.shownPostIds.has(4)).toBe(true);
  });

  it('has exactly the shown posts, no more', () => {
    expect([...index.shownPostIds].sort()).toEqual([1, 2, 4]);
  });

  it('is empty for no stops', () => {
    const empty = indexStopGroups([]);

    expect(empty.groupByPostId.size).toBe(0);
    expect(empty.shownPostIds.size).toBe(0);
  });

  it('works with a stop made by hand', () => {
    const group = StopGroup.create([post(7, 'X', '01')]);

    expect(indexStopGroups([group]).groupByPostId.get(7)).toBe(group);
  });
});
