import { ZtmApiError, ZtmApiErrorKind } from '../src/domain/errors/ZtmApiError';

const MESSAGES: Record<ZtmApiErrorKind, string> = {
  timeout: 'Serwer odpowiada zbyt wolno. Spróbuj ponownie.',
  offline: 'Brak połączenia z internetem.',
  'bad-response': 'Serwer zwrócił nieprawidłowe dane.',
};

// Our own short text for each kind of failure. The raw error text is never shown to the user.
export function loadErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ZtmApiError ? MESSAGES[error.kind] : fallback;
}
