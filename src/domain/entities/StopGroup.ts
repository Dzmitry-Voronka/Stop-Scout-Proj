import { Stop, StopVehicleType } from './Stop';

// Posts of one stop with the same name stand on both sides of a street or at one junction, so they
// are close together. Posts with the same name that are further apart are different stops.
export const STOP_GROUP_RADIUS_IN_METERS = 300;

const EMPTY_GROUP_ERROR = 'A stop group needs at least one post';

// The part of the post number that decides the order: "2" comes before "10", and a post without a
// number comes last.
function postOrder(a: Stop, b: Stop): number {
  const first = a.stopCode === undefined ? Number.POSITIVE_INFINITY : Number(a.stopCode);
  const second = b.stopCode === undefined ? Number.POSITIVE_INFINITY : Number(b.stopCode);
  if (first !== second && !Number.isNaN(first) && !Number.isNaN(second)) {
    return first < second ? -1 : 1;
  }
  return (a.stopCode ?? '').localeCompare(b.stopCode ?? '') || a.stopId - b.stopId;
}

// Entity: one stop as the user knows it ("Dworzec Główny"), made of its posts (słupki).
// It is identified by the smallest post id, which does not change while the posts stay the same.
export class StopGroup {
  private constructor(
    public readonly id: number,
    public readonly name: string,
    // Every post of the stop, including posts without a number (for example night-line twins).
    public readonly posts: readonly Stop[],
    // The posts the user sees: the numbered ones, or all of them when none has a number.
    public readonly displayedPosts: readonly Stop[],
  ) {}

  static create(posts: Stop[]): StopGroup {
    if (posts.length === 0) {
      throw new Error(EMPTY_GROUP_ERROR);
    }
    const sorted = [...posts].sort(postOrder);
    const numbered = sorted.filter((post) => post.stopCode !== undefined);
    const displayed = numbered.length > 0 ? numbered : sorted;
    return new StopGroup(
      Math.min(...posts.map((post) => post.stopId)),
      displayed[0].stopName,
      sorted,
      displayed,
    );
  }

  get stopIds(): number[] {
    return this.posts.map((post) => post.stopId);
  }

  contains(stopId: number): boolean {
    return this.posts.some((post) => post.stopId === stopId);
  }

  // Which vehicles serve the visible posts: bus, tram, both, or not known.
  get vehicleType(): StopVehicleType | undefined {
    const types = this.displayedPosts.map((post) => post.vehicleType);
    const hasBus = types.includes('bus') || types.includes('bus-and-tram');
    const hasTram = types.includes('tram') || types.includes('bus-and-tram');
    if (hasBus && hasTram) {
      return 'bus-and-tram';
    }
    if (hasTram) {
      return 'tram';
    }
    return hasBus ? 'bus' : undefined;
  }

  equals(other: StopGroup): boolean {
    return this.id === other.id;
  }
}

// Single linkage: a post joins a cluster when it is close to ANY post already in it, so a row of
// posts, each 250 m from the next, is one stop.
function clusterByDistance(posts: Stop[], maxDistanceInMeters: number): Stop[][] {
  const clusters: Stop[][] = [];
  const placed = new Set<Stop>();
  for (const start of posts) {
    if (placed.has(start)) {
      continue;
    }
    const cluster = [start];
    placed.add(start);
    for (let index = 0; index < cluster.length; index += 1) {
      for (const other of posts) {
        if (
          !placed.has(other) &&
          cluster[index].distanceToInMeters(other.coordinates) <= maxDistanceInMeters
        ) {
          placed.add(other);
          cluster.push(other);
        }
      }
    }
    clusters.push(cluster);
  }
  return clusters;
}

// Merges posts into stops. The groups come in the order of their first post in the input, so a
// list that was sorted by name stays sorted by name.
export function groupStops(
  stops: Stop[],
  maxDistanceInMeters: number = STOP_GROUP_RADIUS_IN_METERS,
): StopGroup[] {
  const postsByName = new Map<string, Stop[]>();
  const inputIndex = new Map<number, number>();
  stops.forEach((stop, index) => {
    inputIndex.set(stop.stopId, index);
    // Stop.create already trims the name, so only the case has to be ignored here.
    const key = stop.stopName.toLowerCase();
    const posts = postsByName.get(key);
    if (posts === undefined) {
      postsByName.set(key, [stop]);
    } else {
      posts.push(stop);
    }
  });

  const groups: StopGroup[] = [];
  for (const posts of postsByName.values()) {
    for (const cluster of clusterByDistance(posts, maxDistanceInMeters)) {
      groups.push(StopGroup.create(cluster));
    }
  }
  const firstIndex = (group: StopGroup) =>
    Math.min(...group.posts.map((post) => inputIndex.get(post.stopId) ?? 0));
  return groups.sort((a, b) => firstIndex(a) - firstIndex(b));
}
