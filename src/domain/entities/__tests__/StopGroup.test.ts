import { Coordinates } from '../../value-objects/Coordinates';
import { Stop, StopVehicleType } from '../Stop';
import { groupStops, STOP_GROUP_RADIUS_IN_METERS, StopGroup } from '../StopGroup';

const LATITUDE = 54.35;
const LONGITUDE = 18.64;
// 0.001 degree of latitude is about 111 m.
const DEGREES_PER_100_METERS = 0.0009;

interface PostOptions {
  name?: string;
  code?: string;
  type?: StopVehicleType;
  // How far north of the starting point the post stands, in degrees of latitude.
  north?: number;
}

function post(stopId: number, options: PostOptions = {}): Stop {
  return Stop.create({
    stopId,
    stopName: options.name ?? 'Dworzec Główny',
    stopCode: options.code,
    vehicleType: options.type,
    coordinates: Coordinates.create(LATITUDE + (options.north ?? 0), LONGITUDE),
  });
}

describe('StopGroup', () => {
  describe('create', () => {
    it('rejects an empty list of posts', () => {
      expect(() => StopGroup.create([])).toThrow('at least one post');
    });

    it('is identified by the smallest post id', () => {
      const group = StopGroup.create([post(30, { code: '02' }), post(12, { code: '01' })]);

      expect(group.id).toBe(12);
    });

    it('takes the name of the first visible post', () => {
      const group = StopGroup.create([post(2, { name: 'Oliwa', code: '01' })]);

      expect(group.name).toBe('Oliwa');
    });

    it('orders the posts by their number, so "2" comes before "10"', () => {
      const group = StopGroup.create([
        post(1, { code: '10' }),
        post(2, { code: '2' }),
        post(3, { code: '01' }),
      ]);

      expect(group.posts.map((p) => p.stopCode)).toEqual(['01', '2', '10']);
    });

    it('puts a post without a number after the numbered ones, and keeps equal ones in id order', () => {
      const group = StopGroup.create([post(9), post(4), post(5, { code: '03' })]);

      expect(group.posts.map((p) => p.stopId)).toEqual([5, 4, 9]);
    });

    it('does not change the list it was given', () => {
      const posts = [post(2, { code: '02' }), post(1, { code: '01' })];

      StopGroup.create(posts);

      expect(posts.map((p) => p.stopId)).toEqual([2, 1]);
    });
  });

  describe('displayed posts', () => {
    it('shows only the numbered posts when there are some', () => {
      const group = StopGroup.create([post(1, { code: '01' }), post(2), post(3, { code: '02' })]);

      expect(group.displayedPosts.map((p) => p.stopId)).toEqual([1, 3]);
    });

    it('still keeps the post without a number among all posts, for its departures', () => {
      const group = StopGroup.create([post(1, { code: '01' }), post(2)]);

      expect(group.stopIds.sort()).toEqual([1, 2]);
      expect(group.contains(2)).toBe(true);
    });

    it('shows every post when none has a number', () => {
      const group = StopGroup.create([post(7), post(8)]);

      expect(group.displayedPosts.map((p) => p.stopId)).toEqual([7, 8]);
    });
  });

  describe('contains', () => {
    it('knows its own posts and no others', () => {
      const group = StopGroup.create([post(1, { code: '01' }), post(2, { code: '02' })]);

      expect(group.contains(1)).toBe(true);
      expect(group.contains(2)).toBe(true);
      expect(group.contains(3)).toBe(false);
    });
  });

  describe('vehicleType', () => {
    it.each([
      [['bus', 'bus'], 'bus'],
      [['tram'], 'tram'],
      [['bus', 'tram'], 'bus-and-tram'],
      [['bus-and-tram'], 'bus-and-tram'],
      [['bus-and-tram', 'bus'], 'bus-and-tram'],
    ] as const)('for the posts %p it is %s', (types, expected) => {
      const group = StopGroup.create(
        types.map((type, index) => post(index + 1, { code: `0${index + 1}`, type })),
      );

      expect(group.vehicleType).toBe(expected);
    });

    it('is not known when no visible post says it', () => {
      expect(StopGroup.create([post(1, { code: '01' })]).vehicleType).toBeUndefined();
    });

    it('ignores the type of a hidden post', () => {
      const group = StopGroup.create([
        post(1, { code: '01', type: 'bus' }),
        post(2, { type: 'tram' }),
      ]);

      expect(group.vehicleType).toBe('bus');
    });
  });

  it('is equal to another group with the same id', () => {
    const a = StopGroup.create([post(1, { code: '01' })]);
    const b = StopGroup.create([post(1, { code: '01' }), post(2, { code: '02' })]);

    expect(a.equals(b)).toBe(true);
    expect(a.equals(StopGroup.create([post(5, { code: '01' })]))).toBe(false);
  });
});

describe('groupStops', () => {
  it('uses a radius of 300 metres', () => {
    expect(STOP_GROUP_RADIUS_IN_METERS).toBe(300);
  });

  it('merges posts with the same name that stand close together', () => {
    const groups = groupStops([
      post(1, { code: '01' }),
      post(2, { code: '02', north: DEGREES_PER_100_METERS }),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0].posts.map((p) => p.stopId)).toEqual([1, 2]);
  });

  it('keeps posts with different names apart', () => {
    const groups = groupStops([post(1, { name: 'Oliwa' }), post(2, { name: 'Wrzeszcz' })]);

    expect(groups).toHaveLength(2);
  });

  it('ignores the case of the name', () => {
    const groups = groupStops([
      post(1, { name: 'Dworzec Główny' }),
      post(2, { name: 'DWORZEC GŁÓWNY' }),
    ]);

    expect(groups).toHaveLength(1);
  });

  it('keeps apart posts with the same name that stand more than 300 m from each other', () => {
    // 0.0028 degree of latitude is about 311 m, 0.0026 about 289 m.
    const far = groupStops([post(1), post(2, { north: 0.0028 })]);
    const near = groupStops([post(1), post(2, { north: 0.0026 })]);

    expect(far).toHaveLength(2);
    expect(near).toHaveLength(1);
  });

  it('keeps a post exactly on the border inside', () => {
    const a = post(1);
    const b = post(2, { north: 0.0027 });
    const distance = a.distanceToInMeters(b.coordinates);

    expect(groupStops([a, b], distance)).toHaveLength(1);
    expect(groupStops([a, b], distance - 1)).toHaveLength(2);
  });

  it('chains posts: each 250 m from the next is one stop even if the ends are far apart', () => {
    const step = 0.00225;
    const posts = [post(1), post(2, { north: step }), post(3, { north: step * 2 })];

    expect(posts[0].distanceToInMeters(posts[2].coordinates)).toBeGreaterThan(300);
    expect(groupStops(posts)).toHaveLength(1);
  });

  it('gives the same result whatever the order of the posts', () => {
    const posts = [post(1), post(2, { north: 0.00225 }), post(3, { north: 0.0045 })];

    expect(groupStops([...posts].reverse())).toHaveLength(1);
    expect(groupStops([posts[2], posts[0], posts[1]])).toHaveLength(1);
  });

  it('makes two stops of one name that stand in different places', () => {
    const groups = groupStops([
      post(1, { name: 'Zamenhofa', code: '01' }),
      post(2, { name: 'Zamenhofa', code: '02', north: 0.0009 }),
      post(3, { name: 'Zamenhofa', code: '01', north: 0.2 }),
    ]);

    expect(groups.map((g) => g.stopIds.sort())).toEqual([[1, 2], [3]]);
  });

  it('keeps the order of the input, so a list sorted by name stays sorted', () => {
    const groups = groupStops([
      post(10, { name: 'Alfa' }),
      post(20, { name: 'Beta' }),
      post(11, { name: 'Alfa', north: DEGREES_PER_100_METERS }),
      post(30, { name: 'Gamma' }),
    ]);

    expect(groups.map((g) => g.name)).toEqual(['Alfa', 'Beta', 'Gamma']);
  });

  it('keeps the input order even when one name stands in two places with another name between', () => {
    const groups = groupStops([
      post(1, { name: 'Alfa' }),
      post(2, { name: 'Beta' }),
      post(3, { name: 'Alfa', north: 0.5 }),
    ]);

    expect(groups.map((g) => g.id)).toEqual([1, 2, 3]);
  });

  it('puts a stop with an earlier first post before a stop with a later one', () => {
    const groups = groupStops([
      post(5, { name: 'Zeta' }),
      post(6, { name: 'Alfa' }),
      post(7, { name: 'Zeta', north: DEGREES_PER_100_METERS }),
    ]);

    expect(groups.map((g) => g.name)).toEqual(['Zeta', 'Alfa']);
  });

  it('returns nothing for no posts', () => {
    expect(groupStops([])).toEqual([]);
  });

  it('puts every post into exactly one group', () => {
    const posts = [
      post(1, { name: 'A' }),
      post(2, { name: 'A', north: 0.0009 }),
      post(3, { name: 'A', north: 0.5 }),
      post(4, { name: 'B' }),
    ];

    const ids = groupStops(posts)
      .flatMap((g) => g.stopIds)
      .sort();

    expect(ids).toEqual([1, 2, 3, 4]);
  });
});
