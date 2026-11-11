import { create } from 'zustand';
import { Stop } from '../domain/entities/Stop';
import { User } from '../domain/entities/User';
import { IStopRepository } from '../domain/repositories/IStopRepository';

const FAVORITES_LOAD_ERROR = 'Nie udało się wczytać ulubionych przystanków.';
const FAVORITE_SAVE_ERROR = 'Nie udało się zapisać ulubionego przystanku. Zmiana została cofnięta.';
const FAVORITE_REMOVE_ERROR =
  'Nie udało się usunąć ulubionego przystanku. Zmiana została cofnięta.';

// The logged-in user as the screens need it. The password hash is not kept in global state.
export interface SessionUser {
  id: string;
  username: string;
}

export interface AppState {
  user: SessionUser | null;
  favoriteStops: Stop[];
  // A message for the user (our own text) after a failed load or a rolled-back change.
  favoritesError: string | null;
  login: (user: User) => void;
  logout: () => void;
  clearFavoritesError: () => void;
  loadFavorites: () => Promise<void>;
  addFavoriteOptimistic: (stop: Stop) => Promise<void>;
  removeFavoriteOptimistic: (stopId: number) => Promise<void>;
}

// The repository is a parameter, so tests can pass a fake one and make it fail.
export function createAppStore(stopRepository: IStopRepository) {
  return create<AppState>()((set, get) => ({
    user: null,
    favoriteStops: [],
    favoritesError: null,

    login: (user) => set({ user: { id: user.id, username: user.username } }),

    logout: () => set({ user: null, favoriteStops: [], favoritesError: null }),

    clearFavoritesError: () => set({ favoritesError: null }),

    loadFavorites: async () => {
      const user = get().user;
      if (user === null) {
        return;
      }
      try {
        const favoriteStops = await stopRepository.getFavorites(user.id);
        // The user may have logged out while loading; then the answer is not theirs any more.
        if (get().user?.id === user.id) {
          set({ favoriteStops, favoritesError: null });
        }
      } catch {
        if (get().user?.id === user.id) {
          set({ favoritesError: FAVORITES_LOAD_ERROR });
        }
      }
    },

    addFavoriteOptimistic: async (stop) => {
      const user = get().user;
      if (user === null || get().favoriteStops.some((s) => s.equals(stop))) {
        return;
      }

      // 1. The screen changes at once, before the database is touched.
      set((state) => ({ favoriteStops: [...state.favoriteStops, stop], favoritesError: null }));

      try {
        // 2. The save runs in the background.
        await stopRepository.saveFavorite(user.id, stop);
      } catch {
        // 3. Rollback: only this stop is taken out again, so other quick changes are kept.
        if (get().user?.id === user.id) {
          set((state) => ({
            favoriteStops: state.favoriteStops.filter((s) => !s.equals(stop)),
            favoritesError: FAVORITE_SAVE_ERROR,
          }));
        }
      }
    },

    removeFavoriteOptimistic: async (stopId) => {
      const user = get().user;
      const stop = get().favoriteStops.find((s) => s.stopId === stopId);
      if (user === null || stop === undefined) {
        return;
      }

      set((state) => ({
        favoriteStops: state.favoriteStops.filter((s) => s.stopId !== stopId),
        favoritesError: null,
      }));

      try {
        await stopRepository.removeFavorite(user.id, stopId);
      } catch {
        // Rollback: the removed stop is put back (once), and the user is told.
        if (get().user?.id === user.id) {
          set((state) => ({
            favoriteStops: state.favoriteStops.some((s) => s.equals(stop))
              ? state.favoriteStops
              : [...state.favoriteStops, stop],
            favoritesError: FAVORITE_REMOVE_ERROR,
          }));
        }
      }
    },
  }));
}

export type AppStore = ReturnType<typeof createAppStore>;
