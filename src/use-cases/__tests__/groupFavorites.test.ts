import { Stop } from '../../domain/entities/Stop';
import { StopGroup } from '../../domain/entities/StopGroup';
import { Coordinates } from '../../domain/value-objects/Coordinates';
import { isGroupFavorite, planGroupFavoriteToggle } from '../groupFavorites';

function post(stopId: number, stopCode?: string): Stop {
  return Stop.create({
    stopId,
    stopName: 'Dworzec Główny',
    stopCode,
    coordinates: Coordinates.create(54.35, 18.64),
  });
}

const GROUP = StopGroup.create([post(1, '01'), post(2, '02'), post(99)]);

function ids(posts: Stop[]): number[] {
  return posts.map((p) => p.stopId);
}

describe('isGroupFavorite', () => {
  it('is false when no post is a favorite', () => {
    expect(isGroupFavorite(GROUP, new Set())).toBe(false);
  });

  it('is false when only some of the posts are favorites', () => {
    expect(isGroupFavorite(GROUP, new Set([1]))).toBe(false);
  });

  it('is true when every visible post is a favorite', () => {
    expect(isGroupFavorite(GROUP, new Set([1, 2]))).toBe(true);
  });

  it('does not need the hidden post without a number', () => {
    expect(isGroupFavorite(GROUP, new Set([1, 2]))).toBe(true);
    expect(GROUP.contains(99)).toBe(true);
  });

  it('ignores favorites of other stops', () => {
    expect(isGroupFavorite(GROUP, new Set([1, 2, 500]))).toBe(true);
    expect(isGroupFavorite(GROUP, new Set([500]))).toBe(false);
  });
});

describe('planGroupFavoriteToggle', () => {
  it('adds every visible post when none is a favorite', () => {
    const plan = planGroupFavoriteToggle(GROUP, new Set());

    expect(plan.action).toBe('add');
    expect(ids(plan.posts)).toEqual([1, 2]);
  });

  it('adds only the missing posts when one is already saved', () => {
    const plan = planGroupFavoriteToggle(GROUP, new Set([1]));

    expect(plan.action).toBe('add');
    expect(ids(plan.posts)).toEqual([2]);
  });

  it('removes every visible post when the stop is a favorite', () => {
    const plan = planGroupFavoriteToggle(GROUP, new Set([1, 2]));

    expect(plan.action).toBe('remove');
    expect(ids(plan.posts)).toEqual([1, 2]);
  });

  it('never touches the hidden post without a number', () => {
    expect(ids(planGroupFavoriteToggle(GROUP, new Set()).posts)).not.toContain(99);
    expect(ids(planGroupFavoriteToggle(GROUP, new Set([1, 2])).posts)).not.toContain(99);
  });

  it('works for a stop that has only posts without numbers', () => {
    const group = StopGroup.create([post(7), post(8)]);

    expect(ids(planGroupFavoriteToggle(group, new Set()).posts)).toEqual([7, 8]);
  });

  it('does not change the favorites it was given', () => {
    const favorites = new Set([1]);

    planGroupFavoriteToggle(GROUP, favorites);

    expect([...favorites]).toEqual([1]);
  });
});
