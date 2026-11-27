import { Stop, StopVehicleType } from '../src/domain/entities/Stop';
import { StopGroup } from '../src/domain/entities/StopGroup';

const VEHICLE_LABELS: Record<StopVehicleType, string> = {
  bus: 'autobus',
  tram: 'tramwaj',
  'bus-and-tram': 'autobus i tramwaj',
};

// The title of one post (in a map popup and in messages): the name, with the post number when there is one.
export function stopTitle(stop: Stop): string {
  return stop.stopCode !== undefined ? `${stop.stopName} · słupek ${stop.stopCode}` : stop.stopName;
}

function postLabel(post: Stop): string {
  return post.stopCode ?? `nr ${post.stopId}`;
}

// The text under the name of a stop that has one or more posts: the hint from the description
// (the town, for example), the numbers of the visible posts and the vehicle.
// "Gdynia Szafranowa · słupki 01, 02 · autobus"
export function describeStopGroup(group: StopGroup): string {
  const parts: string[] = [];
  const first = group.displayedPosts[0];
  if (first.stopDesc !== undefined && first.stopDesc.trim() !== group.name) {
    parts.push(first.stopDesc.trim());
  }
  const labels = group.displayedPosts.map(postLabel).join(', ');
  if (first.stopCode === undefined) {
    parts.push(labels);
  } else {
    parts.push(`${group.displayedPosts.length === 1 ? 'słupek' : 'słupki'} ${labels}`);
  }
  if (group.vehicleType !== undefined) {
    parts.push(VEHICLE_LABELS[group.vehicleType]);
  }
  return parts.join(' · ');
}

// Which post a departure leaves from, for a stop with several posts. null when the post has no
// number (then there is nothing useful to say).
export function describePost(post: Stop): string | null {
  return post.stopCode === undefined ? null : `słupek ${post.stopCode}`;
}
