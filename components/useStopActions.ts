import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';

import { stopTitle } from '@/components/describeStop';
import { Stop } from '@/src/domain/entities/Stop';
import { useStore } from '@/src/store/useStore';

// What a stop row can do, shared by every screen that lists stops.
export function useStopActions() {
  const router = useRouter();
  const favoriteStops = useStore((store) => store.favoriteStops);
  const favoriteIds = useMemo(() => new Set(favoriteStops.map((s) => s.stopId)), [favoriteStops]);

  const openStop = useCallback(
    (stop: Stop) =>
      router.push({
        pathname: '/stop/[stopId]',
        params: { stopId: String(stop.stopId), name: stopTitle(stop) },
      }),
    [router],
  );

  const toggleFavorite = useCallback(
    (stop: Stop) => {
      const store = useStore.getState();
      // The store updates the list at once and saves in the background (Optimistic UI).
      if (favoriteIds.has(stop.stopId)) {
        void store.removeFavoriteOptimistic(stop.stopId);
      } else {
        void store.addFavoriteOptimistic(stop);
      }
    },
    [favoriteIds],
  );

  return { favoriteIds, openStop, toggleFavorite };
}
