import { Stop } from '../domain/entities/Stop';
import { IStopRepository } from '../domain/repositories/IStopRepository';
import { GeoBoundingBox } from '../domain/value-objects/GeoBoundingBox';

// Returns the stops to draw as markers for the part of the map the user sees.
// Depends on the stop port only, so it does not know about SQLite, WebView or Leaflet.
export class GetStopsInAreaUseCase {
  constructor(private readonly stopRepository: IStopRepository) {}

  async execute(box: GeoBoundingBox): Promise<Stop[]> {
    // Too far out: thousands of markers would make the map slow and unreadable.
    // The database is not even asked, so zooming out costs nothing.
    if (!box.shouldRenderMarkers()) {
      return [];
    }
    return this.stopRepository.getStopsInBoundingBox(box);
  }
}
