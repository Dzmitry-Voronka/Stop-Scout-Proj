// Raw shape of one stop in stops.json. Only the fields we use are listed; the API sends more.
// Everything here is external data, so it is mapped to a Stop before the rest of the app sees it.
export interface ZtmStopDto {
  stopId: number;
  stopName: string | null;
  stopDesc: string | null;
  stopLat: number;
  stopLon: number;
  // The number on the pole, for example "07". Missing for some stops.
  stopCode?: string | null;
  // "BUS", "TRAM", "BUS_TRAM" or "UNKNOWN".
  type?: string | null;
}
