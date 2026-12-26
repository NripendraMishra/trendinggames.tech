// How far it is through the house, from door to door. Answers only, no picture.
import { PASSAGES } from './plan.js';

/** place: { x, z }, ids: of the rooms it is in, toll(passage): metres that it counts for besides. Returns Map of each passage to the metres until one is through it. */
export function metresToPassages(place, ids, toll = () => 0) {
  const metres = new Map(PASSAGES.map((passage) => [passage, passage.rooms.some((id) => ids.includes(id)) ? Math.hypot(passage.x - place.x, passage.z - place.z) + toll(passage) : Infinity]));
  const left = new Set(PASSAGES);
  while (left.size) {
    const here = [...left].reduce((best, one) => (metres.get(one) < metres.get(best) ? one : best));
    left.delete(here);
    for (const next of left) {
      if (next.rooms.some((id) => here.rooms.includes(id))) metres.set(next, Math.min(metres.get(next), metres.get(here) + Math.hypot(next.x - here.x, next.z - here.z) + toll(next)));
    }
  }
  return metres;
}
