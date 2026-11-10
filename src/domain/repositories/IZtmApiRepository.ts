import { Departure } from '../entities/Departure';
import { Stop } from '../entities/Stop';

// Port for the public ZTM Gdańsk data. It returns domain objects, never raw API JSON.
export interface IZtmApiRepository {
  fetchStopsFromApi(): Promise<Stop[]>;
  fetchDepartures(stopId: number): Promise<Departure[]>;
}
