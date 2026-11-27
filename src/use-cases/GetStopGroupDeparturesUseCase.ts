import { Departure } from '../domain/entities/Departure';
import { Stop } from '../domain/entities/Stop';
import { IStopRepository } from '../domain/repositories/IStopRepository';
import { GetLiveDeparturesUseCase } from './GetLiveDeparturesUseCase';

// A departure and the post it leaves from. The post is null when it is not in the local cache.
export interface GroupDeparture {
  departure: Departure;
  post: Stop | null;
}

export interface StopGroupDepartures {
  // The cached posts of the stop (to show their numbers); departures come from every id asked for.
  posts: Stop[];
  // From all posts together, earliest first.
  departures: GroupDeparture[];
}

// What this use case needs from the single-post use case, so tests can pass a small fake.
type PostDepartures = Pick<GetLiveDeparturesUseCase, 'execute'>;

// The departures of one stop that has several posts (for example both sides of a street): one list,
// so the user does not have to open every post. The rule "drop departures that left more than 2
// minutes ago" stays in GetLiveDeparturesUseCase, and is used for each post.
export class GetStopGroupDeparturesUseCase {
  constructor(
    private readonly stopRepository: IStopRepository,
    private readonly postDepartures: PostDepartures,
  ) {}

  // All or nothing: if one post can not be loaded the error is passed on, because a list that
  // silently misses one direction would be wrong without the user knowing.
  async execute(stopIds: number[]): Promise<StopGroupDepartures> {
    const uniqueIds = [...new Set(stopIds)];
    if (uniqueIds.length === 0) {
      return { posts: [], departures: [] };
    }

    const [posts, perPost] = await Promise.all([
      this.stopRepository.getStopsByIds(uniqueIds),
      Promise.all(uniqueIds.map((stopId) => this.postDepartures.execute(stopId))),
    ]);
    const postById = new Map(posts.map((post) => [post.stopId, post]));

    const departures = perPost
      .flatMap((list, index) =>
        list.map((departure) => ({ departure, post: postById.get(uniqueIds[index]) ?? null })),
      )
      .sort((a, b) => a.departure.departureTime.getTime() - b.departure.departureTime.getTime());

    return { posts, departures };
  }
}
