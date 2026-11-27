import { Stop } from '../entities/Stop';
import { GeoBoundingBox } from '../value-objects/GeoBoundingBox';

// Port for the local stop cache and the user's favorite stops.
export interface IStopRepository {
  getAllStops(): Promise<Stop[]>;
  saveStops(stops: Stop[]): Promise<void>;
  // The cached stops inside the rectangle (the border counts as inside). Whether markers should be
  // shown at all, for the zoom level of the box, is decided by the caller, not here.
  getStopsInBoundingBox(box: GeoBoundingBox): Promise<Stop[]>;
  // The cached stops with these ids, sorted by name. An id that is not cached is simply missing.
  getStopsByIds(stopIds: number[]): Promise<Stop[]>;
  getFavorites(userId: string): Promise<Stop[]>;
  saveFavorite(userId: string, stop: Stop): Promise<void>;
  removeFavorite(userId: string, stopId: number): Promise<void>;
}
