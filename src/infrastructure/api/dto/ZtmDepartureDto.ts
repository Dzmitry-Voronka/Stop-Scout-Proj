// Raw shape of one departure in /departures. Only the fields we use are listed.
// Times are ISO-8601 in UTC (for example "2026-11-10T23:04:58Z").
export interface ZtmDepartureDto {
  id: string;
  routeId: number;
  routeShortName?: string | null;
  headsign: string;
  theoreticalTime: string;
  estimatedTime?: string | null;
  delayInSeconds?: number | null;
}
