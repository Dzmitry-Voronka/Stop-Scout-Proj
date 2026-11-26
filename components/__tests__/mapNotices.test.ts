import { LocationError } from '../../src/domain/errors/LocationError';
import { favoriteNotice, favoriteOutcome, locationErrorMessage } from '../mapNotices';

describe('locationErrorMessage', () => {
  it('has its own text for each reason', () => {
    const messages = (['permission-denied', 'unavailable', 'timeout'] as const).map((kind) =>
      locationErrorMessage(new LocationError(kind)),
    );

    expect(new Set(messages).size).toBe(3);
    expect(messages[0]).toContain('zgody');
    expect(messages[1]).toContain('włączona');
    expect(messages[2]).toContain('zbyt długo');
  });

  it('never shows the raw error text', () => {
    const message = locationErrorMessage(new LocationError('timeout'));

    expect(message).not.toContain('Location error');
    expect(message).not.toContain('timeout');
  });

  it('uses a generic text for any other error', () => {
    expect(locationErrorMessage(new Error('boom'))).toBe('Nie udało się ustalić lokalizacji.');
    expect(locationErrorMessage('boom')).toBe('Nie udało się ustalić lokalizacji.');
  });
});

describe('favoriteOutcome', () => {
  it.each([
    [false, false, 'login-required'],
    [false, true, 'login-required'],
    [true, true, 'already-favorite'],
    [true, false, 'added'],
  ] as const)('logged in %s, already favorite %s -> %s', (loggedIn, already, expected) => {
    expect(favoriteOutcome(loggedIn, already)).toBe(expected);
  });
});

describe('favoriteNotice', () => {
  it('asks a logged-out visitor to log in', () => {
    expect(favoriteNotice('login-required', 'Dworzec · słupek 02')).toBe(
      'Zaloguj się na koncie, aby dodawać ulubione przystanki.',
    );
  });

  it('names the stop when it was added', () => {
    expect(favoriteNotice('added', 'Dworzec · słupek 02')).toBe(
      'Dodano do ulubionych: „Dworzec · słupek 02”.',
    );
  });

  it('names the stop when it was already a favorite', () => {
    expect(favoriteNotice('already-favorite', 'Dworzec · słupek 02')).toBe(
      'Przystanek „Dworzec · słupek 02” jest już w ulubionych.',
    );
  });
});
