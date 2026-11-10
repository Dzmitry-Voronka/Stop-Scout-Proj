// timeout: no answer in time. offline: the request could not be made. bad-response: the server
// answered with an error or with data we cannot use.
export type ZtmApiErrorKind = 'timeout' | 'offline' | 'bad-response';

// The message is for developers. The screen shows its own text chosen from the kind.
export class ZtmApiError extends Error {
  constructor(public readonly kind: ZtmApiErrorKind) {
    super(`ZTM API error: ${kind}`);
    this.name = 'ZtmApiError';
  }
}
