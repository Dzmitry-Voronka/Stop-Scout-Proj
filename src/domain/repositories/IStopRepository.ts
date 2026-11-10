import { Stop } from '../entities/Stop';

// Port for the local stop cache and the user's favorite stops.
export interface IStopRepository {
  getAllStops(): Promise<Stop[]>;
  saveStops(stops: Stop[]): Promise<void>;
  getFavorites(userId: string): Promise<Stop[]>;
  saveFavorite(userId: string, stop: Stop): Promise<void>;
  removeFavorite(userId: string, stopId: number): Promise<void>;
}
