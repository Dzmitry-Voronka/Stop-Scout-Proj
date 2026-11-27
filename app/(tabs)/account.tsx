import { useCallback, useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import Colors from '@/constants/Colors';
import AuthForm, { AuthMode } from '@/components/AuthForm';
import ErrorBanner from '@/components/ErrorBanner';
import StopListItem, { STOP_ROW_HEIGHT } from '@/components/StopListItem';
import ThemeSelector from '@/components/ThemeSelector';
import { useColorScheme } from '@/components/useColorScheme';
import { useStopActions } from '@/components/useStopActions';
import { groupStops } from '@/src/domain/entities/StopGroup';
import { container } from '@/src/di/container';
import { useStore } from '@/src/store/useStore';

const LOGOUT_LABEL = 'Wyloguj';
const FAVORITES_TITLE = 'Ulubione przystanki';
const NO_FAVORITES_MESSAGE =
  'Nie masz jeszcze ulubionych przystanków. Dodaj je gwiazdką na liście przystanków.';

export default function AccountScreen() {
  const colors = Colors[useColorScheme()];
  const user = useStore((store) => store.user);
  const favoriteStops = useStore((store) => store.favoriteStops);
  const favoritesError = useStore((store) => store.favoritesError);
  const clearFavoritesError = useStore((store) => store.clearFavoritesError);
  const { isFavorite, openGroup, toggleFavorite } = useStopActions();
  // The favorite posts of one stop (both sides of a street) are shown as one row.
  const favoriteGroups = useMemo(() => groupStops(favoriteStops), [favoriteStops]);

  // The use cases check the input and the password; this only passes their result to the store.
  const authenticate = useCallback(async (mode: AuthMode, username: string, password: string) => {
    const loggedIn =
      mode === 'login'
        ? await container.loginUserUseCase.execute(username, password)
        : await container.registerUserUseCase.execute(username, password);
    const store = useStore.getState();
    store.login(loggedIn);
    await store.loadFavorites();
  }, []);

  if (user === null) {
    // The theme can be changed without logging in, so the selector is under the form.
    return (
      <View style={[styles.guest, { backgroundColor: colors.background }]}>
        <AuthForm onSubmit={authenticate} />
        <ThemeSelector />
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={favoriteGroups}
      keyExtractor={(group) => String(group.id)}
      renderItem={({ item }) => (
        <StopListItem
          group={item}
          isFavorite={isFavorite(item)}
          canFavorite
          onPress={openGroup}
          onToggleFavorite={toggleFavorite}
        />
      )}
      getItemLayout={(_, index) => ({
        length: STOP_ROW_HEIGHT,
        offset: STOP_ROW_HEIGHT * index,
        index,
      })}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={[styles.hello, { color: colors.text }]}>
            Zalogowano jako {user.username}
          </Text>
          <Pressable
            style={[styles.logout, { backgroundColor: colors.accent }]}
            onPress={() => useStore.getState().logout()}
            accessibilityRole="button"
            accessibilityLabel={LOGOUT_LABEL}
          >
            <Text style={styles.logoutText}>{LOGOUT_LABEL}</Text>
          </Pressable>
          <ThemeSelector />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{FAVORITES_TITLE}</Text>
          {favoritesError !== null ? (
            <ErrorBanner message={favoritesError} onDismiss={clearFavoritesError} />
          ) : null}
        </View>
      }
      ListEmptyComponent={
        <Text style={[styles.empty, { color: colors.textSecondary }]}>{NO_FAVORITES_MESSAGE}</Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  guest: {
    flex: 1,
  },
  header: {
    padding: 16,
  },
  hello: {
    fontSize: 18,
    fontWeight: '600',
  },
  logout: {
    alignSelf: 'flex-start',
    minHeight: 44,
    marginTop: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    justifyContent: 'center',
  },
  logoutText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 24,
    marginBottom: 8,
  },
  empty: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 8,
    marginHorizontal: 24,
  },
});
