import { Stack, useLocalSearchParams } from 'expo-router';
import { ReactNode, useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import Colors from '@/constants/Colors';
import DepartureCard from '@/components/DepartureCard';
import StatusMessage from '@/components/StatusMessage';
import { loadErrorMessage } from '@/components/loadErrorMessage';
import { useColorScheme } from '@/components/useColorScheme';
import { Departure } from '@/src/domain/entities/Departure';
import { container } from '@/src/di/container';

const LOADING_MESSAGE = 'Ładowanie odjazdów…';
const EMPTY_MESSAGE = 'Brak odjazdów z tego przystanku.';
const FALLBACK_ERROR_MESSAGE = 'Nie udało się pobrać odjazdów.';
const INVALID_STOP_MESSAGE = 'Nieprawidłowy przystanek.';
const DEFAULT_TITLE = 'Odjazdy';

type ScreenState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; departures: Departure[] };

export default function StopDeparturesScreen() {
  const { stopId, name } = useLocalSearchParams<{ stopId: string; name?: string }>();
  // A tab screen is reused when another stop is opened (a stack screen would be created again).
  // The key makes a new stop start from a clean state, so old departures are never shown for it.
  return <StopDepartures key={stopId} stopIdParam={stopId} name={name} />;
}

interface StopDeparturesProps {
  stopIdParam: string;
  name?: string;
}

function StopDepartures({ stopIdParam, name }: StopDeparturesProps) {
  const colors = Colors[useColorScheme()];
  const stopId = Number(stopIdParam);
  const isValidStop = Number.isInteger(stopId) && stopId > 0;

  const [state, setState] = useState<ScreenState>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  // Changing this number runs the effect again: "try again" and pull-to-refresh both use it.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isValidStop) {
      return;
    }
    // If the screen closes before the answer arrives, the late answer is ignored.
    let cancelled = false;
    container.liveDeparturesUseCase
      .execute(stopId)
      .then((departures) => {
        if (!cancelled) {
          setState({ status: 'ready', departures });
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
  }, [stopId, isValidStop, attempt]);

  const retry = () => {
    setState({ status: 'loading' });
    setAttempt((current) => current + 1);
  };

  const refresh = () => {
    setRefreshing(true);
    setAttempt((current) => current + 1);
  };

  const title = name !== undefined && name !== '' ? name : DEFAULT_TITLE;
  let content: ReactNode;
  if (!isValidStop) {
    content = <StatusMessage message={INVALID_STOP_MESSAGE} />;
  } else if (state.status === 'loading') {
    content = <StatusMessage message={LOADING_MESSAGE} loading />;
  } else if (state.status === 'error') {
    content = <StatusMessage message={state.message} onRetry={retry} />;
  } else {
    content = (
      <FlatList
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.list}
        // The list appears only after the data has loaded. iOS then does not move it below the
        // translucent header on its own, so the first card would stay hidden under the title.
        contentInsetAdjustmentBehavior="automatic"
        data={state.departures}
        keyExtractor={(departure) => departure.id}
        renderItem={({ item }) => <DepartureCard departure={item} />}
        ItemSeparatorComponent={Separator}
        refreshing={refreshing}
        onRefresh={refresh}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: colors.textSecondary }]}>{EMPTY_MESSAGE}</Text>
        }
      />
    );
  }

  return (
    <>
      <Stack.Screen options={{ title }} />
      {content}
    </>
  );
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
