import { Coordinates } from '../value-objects/Coordinates';

// Port: where the phone's position comes from is decided by the adapter (the GPS), not the domain.
export interface ILocationService {
  // Asks for permission if needed, then reads the position once.
  // Rejects with LocationError: permission-denied, unavailable or timeout.
  getCurrentPosition(): Promise<Coordinates>;
}
