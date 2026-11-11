import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';

import Colors from '@/constants/Colors';
import ErrorBanner from '@/components/ErrorBanner';
import StatusMessage from '@/components/StatusMessage';
import StopListItem, { STOP_ROW_HEIGHT } from '@/components/StopListItem';
import { loadErrorMessage } from '@/components/loadErrorMessage';
import { useColorScheme } from '@/components/useColorScheme';
import { Stop } from '@/src/domain/entities/Stop';
import { container } from '@/src/di/container';
import { useStore } from '@/src/store/useStore';
import { filterStops } from '@/src/use-cases/filterStops';

const LOADING_MESSAGE =
  'Ładowanie przystanków… Przy pierwszym uruchomieniu pobieramy całą listę (około 12 MB), więc może to chwilę potrwać.';
const FALLBACK_ERROR_MESSAGE = 'Nie udało się wczytać przystanków.';
const NO_STOPS_MESSAGE = 'Brak przystanków.';
const SEARCH_PLACEHOLDER = 'Szukaj przystanku';

type ScreenState =
  { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; stops: Stop[] };

const NO_STOPS: Stop[] = [];

export default function StopsScreen() {
  const colors = Colors[useColorScheme()];
  const router = useRouter();
  const [state, setState] = useState<ScreenState>({ status: 'loading' });
  const [query, setQuery] = useState('');
  // Changing this number runs the effect again, which is how "try again" reloads the list.
  const [attempt, setAttempt] = useState(0);

  // Small slices of the store: the screen re-renders only when one of these changes.
  const user = useStore((store) => store.user);
  const favoriteStops = useStore((store) => store.favoriteStops);
  const favoritesError = useStore((store) => store.favoritesError);
  const clearFavoritesError = useStore((store) => store.clearFavoritesError);

  useEffect(() => {
    // If the screen closes before the answer arrives, the late answer is ignored.
    let cancelled = false;
    container.syncStopsUseCase
      .execute()
      .then((stops) => {
        if (!cancelled) setState({ status: 'ready', stops });
      })
      .catch((error: unknown) => {
        // Our own message is shown; the raw error text is never put on the screen.
        if (!cancelled) {
          setState({ status: 'error', message: loadErrorMessage(error, FALLBACK_ERROR_MESSAGE) });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const stops = state.status === 'ready' ? state.stops : NO_STOPS;
  const visibleStops = useMemo(() => filterStops(stops, query), [stops, query]);
  const favoriteIds = useMemo(() => new Set(favoriteStops.map((s) => s.stopId)), [favoriteStops]);

  const openStop = useCallback(
    (stop: Stop) =>
      router.push({
        pathname: '/stop/[stopId]',
        params: { stopId: String(stop.stopId), name: stop.stopName },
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

  const retry = () => {
    setState({ status: 'loading' });
    setAttempt((current) => current + 1);
  };

  if (state.status === 'loading') {
    return <StatusMessage message={LOADING_MESSAGE} loading />;
  }
  if (state.status === 'error') {
    return <StatusMessage message={state.message} onRetry={retry} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <TextInput
        style={[styles.search, { backgroundColor: colors.card, color: colors.text }]}
        value={query}
        onChangeText={setQuery}
        placeholder={SEARCH_PLACEHOLDER}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={SEARCH_PLACEHOLDER}
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        returnKeyType="search"
      />
      {favoritesError !== null ? (
        <ErrorBanner message={favoritesError} onDismiss={clearFavoritesError} />
      ) : null}
      <FlatList
        data={visibleStops}
        keyExtractor={(stop) => String(stop.stopId)}
        renderItem={({ item }) => (
          <StopListItem
            stop={item}
            isFavorite={favoriteIds.has(item.stopId)}
            canFavorite={user !== null}
            onPress={openStop}
            onToggleFavorite={toggleFavorite}
          />
        )}
        getItemLayout={(_, index) => ({
          length: STOP_ROW_HEIGHT,
          offset: STOP_ROW_HEIGHT * index,
          index,
        })}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            {query.trim() === '' ? NO_STOPS_MESSAGE : `Brak przystanków dla „${query.trim()}”.`}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  search: {
    height: 44,
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    fontSize: 16,
  },
  empty: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 24,
    marginHorizontal: 24,
  },
});
