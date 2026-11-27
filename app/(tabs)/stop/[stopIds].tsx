import { useLocalSearchParams, useNavigation } from 'expo-router';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import Colors from '@/constants/Colors';
import DepartureCard from '@/components/DepartureCard';
import StatusMessage from '@/components/StatusMessage';
import { describePost } from '@/components/describeStop';
import { loadErrorMessage } from '@/components/loadErrorMessage';
import { useColorScheme } from '@/components/useColorScheme';
import { container } from '@/src/di/container';
import { parseStopIds } from '@/src/presentation/navigation/stopIdsParam';
import { GroupDeparture } from '@/src/use-cases/GetStopGroupDeparturesUseCase';

const LOADING_MESSAGE = 'Ładowanie odjazdów…';
const EMPTY_MESSAGE = 'Brak odjazdów z tego przystanku.';
const FALLBACK_ERROR_MESSAGE = 'Nie udało się pobrać odjazdów.';
const INVALID_STOP_MESSAGE = 'Nieprawidłowy przystanek.';
const DEFAULT_TITLE = 'Odjazdy';

type ScreenState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  // showPostNumbers: the stop has several numbered posts, so each departure says which one.
  | { status: 'ready'; departures: GroupDeparture[]; showPostNumbers: boolean };

export default function StopDeparturesScreen() {
  const { stopIds, name } = useLocalSearchParams<{ stopIds: string; name?: string }>();
  // A tab screen is reused when another stop is opened (a stack screen would be created again).
  // The key makes a new stop start from a clean state, so old departures are never shown for it.
  return <StopDepartures key={stopIds} stopIdsParam={stopIds} name={name} />;
}

interface StopDeparturesProps {
  stopIdsParam: string;
  name?: string;
}

function StopDepartures({ stopIdsParam, name }: StopDeparturesProps) {
  const colors = Colors[useColorScheme()];
  const navigation = useNavigation();
  // The address can be damaged, so it is checked: null means "not a valid stop".
  const stopIds = useMemo(() => parseStopIds(stopIdsParam), [stopIdsParam]);

  const [state, setState] = useState<ScreenState>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  // Changing this number runs the effect again: "try again" and pull-to-refresh both use it.
  const [attempt, setAttempt] = useState(0);

  const title = name !== undefined && name !== '' ? name : DEFAULT_TITLE;
  useEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);

  useEffect(() => {
    if (stopIds === null) {
      return;
    }
    // If the screen closes before the answer arrives, the late answer is ignored.
    let cancelled = false;
    container.stopGroupDeparturesUseCase
      .execute(stopIds)
      .then(({ posts, departures }) => {
        if (!cancelled) {
          const numberedPosts = posts.filter((post) => post.stopCode !== undefined);
          setState({ status: 'ready', departures, showPostNumbers: numberedPosts.length > 1 });
          setRefreshing(false);
        }
      })
      .catch((error: unknown) => {
        // Our own message is shown; the raw error text is never put on the screen.
        if (!cancelled) {
          setState({ status: 'error', message: loadErrorMessage(error, FALLBACK_ERROR_MESSAGE) });
          setRefreshing(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [stopIds, attempt]);

  const retry = () => {
    setState({ status: 'loading' });
    setAttempt((current) => current + 1);
  };

  const refresh = () => {
    setRefreshing(true);
    setAttempt((current) => current + 1);
  };

  let content: ReactNode;
  if (stopIds === null) {
    content = <StatusMessage message={INVALID_STOP_MESSAGE} />;
  } else if (state.status === 'loading') {
    content = <StatusMessage message={LOADING_MESSAGE} loading />;
  } else if (state.status === 'error') {
    content = <StatusMessage message={state.message} onRetry={retry} />;
  } else {
    const showPostNumbers = state.showPostNumbers;
    content = (
      <FlatList
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.list}
        // The list appears only after the data has loaded. iOS then does not move it below the
        // translucent header on its own, so the first card would stay hidden under the title.
        contentInsetAdjustmentBehavior="automatic"
        data={state.departures}
        // The same departure id can appear at two posts, so the post is part of the key.
        keyExtractor={(item) => `${item.post?.stopId ?? 'x'}-${item.departure.id}`}
        renderItem={({ item }) => (
          <DepartureCard
            departure={item.departure}
            postLabel={showPostNumbers && item.post !== null ? describePost(item.post) : null}
          />
        )}
        ItemSeparatorComponent={Separator}
        refreshing={refreshing}
        onRefresh={refresh}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textSecondary }]}>{EMPTY_MESSAGE}</Text>
        }
      />
    );
  }

  return <>{content}</>;
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  list: {
    paddingVertical: 16,
  },
  separator: {
    height: 10,
  },
  empty: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 24,
  },
});
