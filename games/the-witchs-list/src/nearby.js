// Which rooms must be ready: those that could be seen from where the thief is, whichever way they turn, and those whose door is
// only a short walk away, for they could be seen next. A far one may still lack its furniture when a door opens in the distance:
// no candle shines that far. Rules only, no picture.
import { PASSAGES, ROOMS } from './plan.js';
import { roomsInSight } from './sight.js';

const SHORT_WALK = 10; // metres
const CLOSE = 6; // metres: from here on one would see that a room is empty. The way between the two takes a runner more than a second

/** Returns Map of a room's id to the metres one walks, from door to door, until one stands before it; the nearest first. */
function metresToRooms(place, room) {
  const metres = new Map(PASSAGES.map((passage) => [passage, passage.rooms.includes(room.id) ? Math.hypot(passage.x - place.x, passage.z - place.z) : Infinity]));
  const left = new Set(PASSAGES);
  while (left.size) {
    const here = [...left].reduce((best, one) => (metres.get(one) < metres.get(best) ? one : best));
    left.delete(here);
    for (const next of left) {
      if (next.rooms.some((id) => here.rooms.includes(id))) metres.set(next, Math.min(metres.get(next), metres.get(here) + Math.hypot(next.x - here.x, next.z - here.z)));
    }
  }
  const toRoom = ({ id }) => (id === room.id ? 0 : Math.min(...PASSAGES.filter(({ rooms }) => rooms.includes(id)).map((passage) => metres.get(passage))));
  return new Map(ROOMS.map((one) => [one.id, toRoom(one)]).sort(([, a], [, b]) => a - b));
}

/** place: { x, z }, room: where it is, doors: see door.js. Returns ids, the nearest first: { needed: of the rooms that must be
 * brought, close: of those among them that nobody may see before they are ready, later: of all others }. */
export function roomsNearby(place, room, doors) {
  const seen = roomsInSight({ ...place, yaw: 0 }, room, doors, Math.PI);
  const rooms = [...metresToRooms(place, room)];
  const isNeeded = ([id, metres]) => seen.has(id) || metres < SHORT_WALK;
  const ids = (some) => some.map(([id]) => id);
  return { needed: ids(rooms.filter(isNeeded)), close: ids(rooms.filter(([, metres]) => metres < CLOSE)), later: ids(rooms.filter((one) => !isNeeded(one))) };
}
