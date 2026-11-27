import { Stop } from '../domain/entities/Stop';
import { StopGroup } from '../domain/entities/StopGroup';

export interface GroupFavoritePlan {
  action: 'add' | 'remove';
  // The posts to add, or to remove.
  posts: Stop[];
}

// Favorites are saved per post, but the user sees one stop. A stop counts as a favorite when all
// of its visible posts are.
export function isGroupFavorite(group: StopGroup, favoriteIds: ReadonlySet<number>): boolean {
  return group.displayedPosts.every((post) => favoriteIds.has(post.stopId));
}

// What the star does: for a stop that is a favorite it removes every post, otherwise it adds the
// posts that are missing (so a stop with one post already saved from the map becomes complete).
export function planGroupFavoriteToggle(
  group: StopGroup,
  favoriteIds: ReadonlySet<number>,
): GroupFavoritePlan {
  if (isGroupFavorite(group, favoriteIds)) {
    return { action: 'remove', posts: [...group.displayedPosts] };
  }
  return {
    action: 'add',
    posts: group.displayedPosts.filter((post) => !favoriteIds.has(post.stopId)),
  };
}
