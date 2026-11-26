// permission-denied: the user did not allow location. unavailable: location is switched off, the
// phone could not read it, or the value was unusable. timeout: no position in time.
export type LocationErrorKind = 'permission-denied' | 'unavailable' | 'timeout';

// The message is for developers. The screen shows its own text chosen from the kind.
export class LocationError extends Error {
  constructor(public readonly kind: LocationErrorKind) {
    super(`Location error: ${kind}`);
    this.name = 'LocationError';
  }
}
