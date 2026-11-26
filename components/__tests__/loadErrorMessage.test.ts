import { ZtmApiError } from '../../src/domain/errors/ZtmApiError';
import { loadErrorMessage } from '.././loadErrorMessage';

const FALLBACK = 'Nie udało się pobrać danych.';

describe('loadErrorMessage', () => {
  it('has a separate message for a timeout', () => {
    expect(loadErrorMessage(new ZtmApiError('timeout'), FALLBACK)).toBe(
      'Serwer odpowiada zbyt wolno. Spróbuj ponownie.',
    );
  });

  it('has a separate message for no connection', () => {
    expect(loadErrorMessage(new ZtmApiError('offline'), FALLBACK)).toBe(
      'Brak połączenia z internetem.',
    );
  });

  it('has a separate message for unusable data', () => {
    expect(loadErrorMessage(new ZtmApiError('bad-response'), FALLBACK)).toBe(
      'Serwer zwrócił nieprawidłowe dane.',
    );
  });

  it('uses the fallback for any other error', () => {
    expect(loadErrorMessage(new Error('disk full'), FALLBACK)).toBe(FALLBACK);
  });

  it('never puts the raw error text into the message', () => {
    expect(loadErrorMessage(new Error('SQLITE_CORRUPT: secret detail'), FALLBACK)).not.toContain(
      'SQLITE',
    );
  });

  it('uses the fallback for something that is not an error at all', () => {
    expect(loadErrorMessage('boom', FALLBACK)).toBe(FALLBACK);
  });
});
