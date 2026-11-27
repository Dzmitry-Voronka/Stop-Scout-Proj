import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';

import Colors from '@/constants/Colors';
import ErrorBanner from '@/components/ErrorBanner';
import StatusMessage from '@/components/StatusMessage';
import StopListItem, { STOP_ROW_HEIGHT } from '@/components/StopListItem';
import { loadErrorMessage } from '@/components/loadErrorMessage';
import { useColorScheme } from '@/components/useColorScheme';
import { useStopActions } from '@/components/useStopActions';
import { StopGroup, groupStops } from '@/src/domain/entities/StopGroup';
import { container } from '@/src/di/container';
import { useStore } from '@/src/store/useStore';
import { buildSearchIndex, searchStopGroups } from '@/src/use-cases/searchStopGroups';

const LOADING_MESSAGE =
  'Ładowanie przystanków… Przy pierwszym uruchomieniu pobieramy całą listę (około 12 MB), więc może to chwilę potrwać.';
const FALLBACK_ERROR_MESSAGE = 'Nie udało się wczytać przystanków.';
const NO_STOPS_MESSAGE = 'Brak przystanków.';
const SEARCH_PLACEHOLDER = 'Szukaj przystanku';
// How many rows are drawn at first and per step, and how many screens are kept around. The list
// has over a thousand stops, so drawing fewer rows keeps typing and scrolling light.
const INITIAL_ROWS = 12;
const ROWS_PER_STEP = 12;
const WINDOW_IN_SCREENS = 7;

type ScreenState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; groups: StopGroup[] };

const NO_GROUPS: StopGroup[] = [];

export default function StopsScreen() {
  const colors = Colors[useColorScheme()];
  const [state, setState] = useState<ScreenState>({ status: 'loading' });
  const [query, setQuery] = useState('');
  // The list follows the query a moment later, so typing itself never waits for the list.
  const deferredQuery = useDeferredValue(query);
  // Changing this number runs the effect again, which is how "try again" reloads the list.
  const [attempt, setAttempt] = useState(0);

  // Small slices of the store: the screen re-renders only when one of these changes.
  const user = useStore((store) => store.user);
  const favoritesError = useStore((store) => store.favoritesError);
  const clearFavoritesError = useStore((store) => store.clearFavoritesError);

  useEffect(() => {
    // If the screen closes before the answer arrives, the late answer is ignored.
    let cancelled = false;
    container.syncStopsUseCase
      .execute()
      .then((stops) => {
        // The posts of one stop (both sides of a street) become one row. This is done once here.
        if (!cancelled) setState({ status: 'ready', groups: groupStops(stops) });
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

  const groups = state.status === 'ready' ? state.groups : NO_GROUPS;
  // Prepared once per loaded list: every key press only prepares the short query and compares.
  const searchIndex = useMemo(() => buildSearchIndex(groups), [groups]);
  const visibleGroups = useMemo(
    () => searchStopGroups(searchIndex, deferredQuery),
    [searchIndex, deferredQuery],
  );
  const { isFavorite, openGroup, toggleFavorite } = useStopActions();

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
        data={visibleGroups}
        keyExtractor={(group) => String(group.id)}
        renderItem={({ item }) => (
          <StopListItem
            group={item}
            isFavorite={isFavorite(item)}
            canFavorite={user !== null}
            onPress={openGroup}
            onToggleFavorite={toggleFavorite}
          />
        )}
        getItemLayout={(_, index) => ({
          length: STOP_ROW_HEIGHT,
          offset: STOP_ROW_HEIGHT * index,
          index,
        })}
        initialNumToRender={INITIAL_ROWS}
        maxToRenderPerBatch={ROWS_PER_STEP}
        windowSize={WINDOW_IN_SCREENS}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            {deferredQuery.trim() === ''
              ? NO_STOPS_MESSAGE
              : `Brak przystanków dla „${deferredQuery.trim()}”.`}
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
