// How something sounds from where the thief is. A sound goes through the house as they do, from door to door, and comes out of the
// last doorway: so one can follow it to where it is. Answers only, no sound: see studio.js.
import { metresToPassages } from './distances.js';
import { roomsRound } from './plan.js';

const SHUT = 4; // metres: so much further away it sounds behind a shut door
const DOORWAY = 0.12; // metres: who is as near to a room as this stands in its doorway

/** place: { x, z }, ear: { x, z, yaw }, doors: see door.js. Returns { metres, turn: radians from straight ahead, isApart: not in the same room }. */
export function hearingOf(place, ear, doors) {
  const [there, here] = [place, ear].map(({ x, z }) => roomsRound(x, z, DOORWAY).map(({ id }) => id));
  const straight = Math.hypot(place.x - ear.x, place.z - ear.z);
  if (there.some((id) => here.includes(id))) return { metres: straight, turn: turnTo(place, ear), isApart: false };
  const shut = new Set(doors.filter(({ isShut }) => isShut).map(({ plan }) => plan));
  const metres = metresToPassages(place, there, (passage) => (shut.has(passage) ? SHUT : 0));
  const ways = [...metres].filter(([{ rooms }]) => rooms.some((id) => here.includes(id))).map(([passage, far]) => ({ passage, metres: far + Math.hypot(passage.x - ear.x, passage.z - ear.z) }));
  const best = ways.reduce((one, other) => (other.metres < one.metres ? other : one));
  return { metres: best.metres, turn: turnTo(best.passage, ear), isApart: true };
}

const turnTo = (place, ear) => Math.atan2(-(place.x - ear.x), -(place.z - ear.z)) - ear.yaw;
