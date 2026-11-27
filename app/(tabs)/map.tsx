import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';

import Colors from '@/constants/Colors';
import ErrorBanner from '@/components/ErrorBanner';
import StatusMessage from '@/components/StatusMessage';
import { loadErrorMessage } from '@/components/loadErrorMessage';
import { favoriteNotice, favoriteOutcome, locationErrorMessage } from '@/components/mapNotices';
import { toMapMarker } from '@/components/toMapMarker';
import { useColorScheme } from '@/components/useColorScheme';
import { useStopActions } from '@/components/useStopActions';
import { Stop } from '@/src/domain/entities/Stop';
import { groupStops } from '@/src/domain/entities/StopGroup';
import { GeoBoundingBox } from '@/src/domain/value-objects/GeoBoundingBox';
import { container } from '@/src/di/container';
import {
  buildMapHtml,
  showStopsCommand,
  showUserLocationCommand,
} from '@/src/presentation/map/mapPage';
import { parseMapMessage } from '@/src/presentation/map/parseMapMessage';
import { stopTitle } from '@/components/describeStop';
import { useStore } from '@/src/store/useStore';
import { StopGroupIndex, indexStopGroups } from '@/src/use-cases/indexStopGroups';

const LOADING_MESSAGE = 'Ładowanie mapy…';
const FALLBACK_ERROR_MESSAGE = 'Nie udało się wczytać przystanków.';
const MAP_OFFLINE_MESSAGE =
  'Mapa wymaga połączenia z internetem. Sprawdź połączenie i spróbuj ponownie.';
const AREA_ERROR_MESSAGE = 'Nie udało się wczytać przystanków dla tego obszaru.';
const ZOOM_HINT = `Przybliż mapę (od poziomu ${GeoBoundingBox.MIN_ZOOM_FOR_MARKERS}), aby zobaczyć przystanki.`;
// Distance from the bottom edge: the buttons stay above the map attribution, which the licence requires to be readable.
const OVERLAY_BOTTOM = 40;
const LOCATE_LABEL = 'Moja lokalizacja';
const LOCATING_LABEL = 'Szukam…';
const MAP_LABEL = 'Mapa przystanków';

type ScreenState =
  { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready' };

// The page is the same every time, so it is built once.
const MAP_SOURCE = { html: buildMapHtml() };

export default function MapScreen() {
  const colors = Colors[useColorScheme()];
  // <object> is needed because the library's own type uses a default that makes all props "never".
  const webViewRef = useRef<WebView<object>>(null);
  // The stops the page shows right now. A message from the page names a stop only by id, and the
  // app finds the stop here, so the page can not make the app use a stop it never sent.
  const shownStopsRef = useRef(new Map<number, Stop>());
  // Numbers the area requests: when answers arrive out of order, only the newest one is used.
  const latestRequestRef = useRef(0);
  // Which stop each post belongs to, and which posts are drawn (a post without a number next to a
  // numbered one is hidden). Filled when the stops are loaded.
  const stopIndexRef = useRef<StopGroupIndex | null>(null);

  const [state, setState] = useState<ScreenState>({ status: 'loading' });
  // Changing this number runs the effect again, which is how "try again" reloads the screen.
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [zoomedOut, setZoomedOut] = useState(true);
  const [locating, setLocating] = useState(false);

  const favoritesError = useStore((store) => store.favoritesError);
  const clearFavoritesError = useStore((store) => store.clearFavoritesError);
  const { openGroup } = useStopActions();

  // The map reads the stops from the local cache, so the cache must be filled first.
  useEffect(() => {
    let cancelled = false;
    container.syncStopsUseCase
      .execute()
      .then((stops) => {
        if (!cancelled) {
          stopIndexRef.current = indexStopGroups(groupStops(stops));
          setState({ status: 'ready' });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState({ status: 'error', message: loadErrorMessage(error, FALLBACK_ERROR_MESSAGE) });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = () => {
    setState({ status: 'loading' });
    setAttempt((current) => current + 1);
  };

  const showStops = (stops: Stop[]) => {
    shownStopsRef.current = new Map(stops.map((stop) => [stop.stopId, stop]));
    webViewRef.current?.injectJavaScript(showStopsCommand(stops.map(toMapMarker)));
  };

  const showArea = async (box: GeoBoundingBox | null) => {
    latestRequestRef.current += 1;
    const request = latestRequestRef.current;
    setZoomedOut(box === null || !box.shouldRenderMarkers());
    if (box === null) {
      showStops([]);
      return;
    }
    try {
      const stops = await container.stopsInAreaUseCase.execute(box);
      const index = stopIndexRef.current;
      // Only the posts that are meant to be seen: a hidden twin would sit under the numbered pin.
      const shown = index === null ? stops : stops.filter((s) => index.shownPostIds.has(s.stopId));
      if (request === latestRequestRef.current) showStops(shown);
    } catch {
      if (request === latestRequestRef.current) {
        showStops([]);
        setNotice(AREA_ERROR_MESSAGE);
      }
    }
  };

  const addFavoriteFromMap = (stopId: number) => {
    const stop = shownStopsRef.current.get(stopId);
    if (stop === undefined) return;
    // Read the store now, not from the last render, so the answer is current.
    const { user, favoriteStops, addFavoriteOptimistic } = useStore.getState();
    const outcome = favoriteOutcome(
      user !== null,
      favoriteStops.some((favorite) => favorite.equals(stop)),
    );
    if (outcome === 'added') {
      void addFavoriteOptimistic(stop);
    }
    setNotice(favoriteNotice(outcome, stopTitle(stop)));
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    const message = parseMapMessage(event.nativeEvent.data);
    if (message === null) return;
    switch (message.type) {
      case 'MAP_MOVED':
        void showArea(message.box);
        break;
      case 'ADD_FAVORITE':
        addFavoriteFromMap(message.stopId);
        break;
      case 'OPEN_STOP': {
        // The pin is one post, but the departures of the whole stop are opened.
        const stop = shownStopsRef.current.get(message.stopId);
        const group =
          stop === undefined ? undefined : stopIndexRef.current?.groupByPostId.get(stop.stopId);
        if (group !== undefined) openGroup(group);
        break;
      }
      case 'MAP_UNAVAILABLE':
        setState({ status: 'error', message: MAP_OFFLINE_MESSAGE });
        break;
    }
  };

  const locateUser = async () => {
    setLocating(true);
    try {
      const position = await container.locationService.getCurrentPosition();
      webViewRef.current?.injectJavaScript(
        showUserLocationCommand(position.latitude, position.longitude),
      );
    } catch (error) {
      setNotice(locationErrorMessage(error));
    } finally {
      setLocating(false);
    }
  };

  const dismissNotice = () => {
    setNotice(null);
    clearFavoritesError();
  };

  if (state.status === 'loading') {
    return <StatusMessage message={LOADING_MESSAGE} loading />;
  }
  if (state.status === 'error') {
    return <StatusMessage message={state.message} onRetry={retry} />;
  }

  const bannerMessage = notice ?? favoritesError;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <WebView<object>
        ref={webViewRef}
        style={styles.map}
        source={MAP_SOURCE}
        originWhitelist={['*']}
        javaScriptEnabled
        onMessage={handleMessage}
        onError={() => setState({ status: 'error', message: MAP_OFFLINE_MESSAGE })}
        onHttpError={() => setState({ status: 'error', message: MAP_OFFLINE_MESSAGE })}
        accessibilityLabel={MAP_LABEL}
      />
      {bannerMessage !== null ? (
        <View style={styles.banner}>
          <ErrorBanner message={bannerMessage} onDismiss={dismissNotice} />
        </View>
      ) : null}
      {zoomedOut ? (
        <View style={[styles.hint, { backgroundColor: colors.card }]}>
          <Text style={[styles.hintText, { color: colors.text }]}>{ZOOM_HINT}</Text>
        </View>
      ) : null}
      <Pressable
        style={[styles.locate, { backgroundColor: colors.accent }]}
        onPress={() => void locateUser()}
        disabled={locating}
        accessibilityRole="button"
        accessibilityLabel={LOCATE_LABEL}
        accessibilityState={{ disabled: locating, busy: locating }}
      >
        <Text style={styles.locateText}>{locating ? LOCATING_LABEL : LOCATE_LABEL}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  banner: {
    position: 'absolute',
    top: 8,
    left: 0,
    right: 0,
  },
  hint: {
    position: 'absolute',
    left: 16,
    bottom: OVERLAY_BOTTOM,
    right: 168,
    padding: 10,
    borderRadius: 8,
  },
  hintText: {
    fontSize: 13,
  },
  locate: {
    position: 'absolute',
    right: 16,
    bottom: OVERLAY_BOTTOM,
    minHeight: 44,
    minWidth: 140,
    paddingHorizontal: 16,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locateText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
});
