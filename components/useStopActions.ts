import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';

import { StopGroup } from '@/src/domain/entities/StopGroup';
import { formatStopIds } from '@/src/presentation/navigation/stopIdsParam';
import { useStore } from '@/src/store/useStore';
import { isGroupFavorite, planGroupFavoriteToggle } from '@/src/use-cases/groupFavorites';

// What a stop row can do, shared by every screen that lists stops.
export function useStopActions() {
  const router = useRouter();
  const favoriteStops = useStore((store) => store.favoriteStops);
  const favoriteIds = useMemo(() => new Set(favoriteStops.map((s) => s.stopId)), [favoriteStops]);

  // The departures of every post of the stop, in one list.
  const openGroup = useCallback(
    (group: StopGroup) =>
      router.push({
        pathname: '/stop/[stopIds]',
        params: { stopIds: formatStopIds(group.stopIds), name: group.name },
      }),
    [router],
  );

  const isFavorite = useCallback(
    (group: StopGroup) => isGroupFavorite(group, favoriteIds),
    [favoriteIds],
  );

  const toggleFavorite = useCallback(
    (group: StopGroup) => {
      const store = useStore.getState();
      const plan = planGroupFavoriteToggle(group, favoriteIds);
      // The store updates the list at once and saves in the background (Optimistic UI).
      for (const post of plan.posts) {
        if (plan.action === 'remove') {
          void store.removeFavoriteOptimistic(post.stopId);
        } else {
          void store.addFavoriteOptimistic(post);
        }
      }
    },
    [favoriteIds],
  );

  return { isFavorite, openGroup, toggleFavorite };
}
