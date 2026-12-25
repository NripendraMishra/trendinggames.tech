// Which rooms one can get to from another one without a key. Answers only.
import { ARCHES } from './plan.js';

const OPEN = ARCHES.map((plan) => ({ plan, isLocked: false }));

/** id: of a room, doors: see door.js. Returns a Set of ids, with its own among them. */
export function roomsWithin(id, doors) {
  const within = new Set([id]);
  const ways = [...doors, ...OPEN].filter(({ isLocked }) => !isLocked);
  for (const here of within) { // it grows while it is read
    for (const { plan } of ways) if (plan.rooms.includes(here)) plan.rooms.forEach((room) => within.add(room));
  }
  return within;
}
