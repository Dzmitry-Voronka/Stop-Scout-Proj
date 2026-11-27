import { StopGroup } from '../domain/entities/StopGroup';

export interface StopGroupIndex {
  // Every post, also a hidden one, leads to the stop it belongs to.
  groupByPostId: ReadonlyMap<number, StopGroup>;
  // The posts that are drawn on the map: the numbered ones, or all when a stop has no numbered post.
  shownPostIds: ReadonlySet<number>;
}

// Lookups for the map: a pin stands for one post, but "Odjazdy" opens the whole stop.
export function indexStopGroups(groups: StopGroup[]): StopGroupIndex {
  const groupByPostId = new Map<number, StopGroup>();
  const shownPostIds = new Set<number>();
  for (const group of groups) {
    for (const post of group.posts) {
      groupByPostId.set(post.stopId, group);
    }
    for (const post of group.displayedPosts) {
      shownPostIds.add(post.stopId);
    }
  }
  return { groupByPostId, shownPostIds };
}
