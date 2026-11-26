import { LocationError, LocationErrorKind } from '../src/domain/errors/LocationError';

const LOCATION_MESSAGES: Record<LocationErrorKind, string> = {
  'permission-denied':
    'Brak zgody na lokalizację. Zezwól aplikacji na dostęp do lokalizacji w ustawieniach telefonu.',
  unavailable: 'Nie udało się ustalić lokalizacji. Sprawdź, czy lokalizacja jest włączona.',
  timeout: 'Ustalanie lokalizacji trwa zbyt długo. Spróbuj ponownie.',
};
const LOCATION_FALLBACK_MESSAGE = 'Nie udało się ustalić lokalizacji.';

// Our own text for each reason; the raw error text is never shown to the user.
export function locationErrorMessage(error: unknown): string {
  return error instanceof LocationError ? LOCATION_MESSAGES[error.kind] : LOCATION_FALLBACK_MESSAGE;
}

// What happens when the user taps "add to favorites" in a map popup.
export type FavoriteOutcome = 'login-required' | 'already-favorite' | 'added';

// Favorites belong to a user, so a logged-out visitor can not add one. The stop is added only when
// it is not a favorite yet.
export function favoriteOutcome(isLoggedIn: boolean, isAlreadyFavorite: boolean): FavoriteOutcome {
  if (!isLoggedIn) {
    return 'login-required';
  }
  return isAlreadyFavorite ? 'already-favorite' : 'added';
}

export function favoriteNotice(outcome: FavoriteOutcome, stopTitle: string): string {
  switch (outcome) {
    case 'login-required':
      return 'Zaloguj się na koncie, aby dodawać ulubione przystanki.';
    case 'already-favorite':
      return `Przystanek „${stopTitle}” jest już w ulubionych.`;
    case 'added':
      return `Dodano do ulubionych: „${stopTitle}”.`;
  }
}
