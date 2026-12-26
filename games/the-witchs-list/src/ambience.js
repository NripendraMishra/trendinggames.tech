// What is always heard in the house, and from where: clocks, water, wind. The things that tick say so themselves (ticks, see rooms/hall.js). Rules only, no sound.
import { hearingOf } from './hearing.js';
import { roomOf, ROOMS } from './plan.js';
import { middleOf } from './solids.js';

const EVERY = 0.1; // seconds between two thoughts about how it sounds
const inRoom = (id, { x, z }) => ({ x: middleOf(roomOf(id).x) + x, z: middleOf(roomOf(id).z) + z });
const ATTIC = roomOf('attic');

export const SOURCES = [
  ...ROOMS.flatMap((room) => room.things.filter(({ ticks }) => ticks).map((thing) => ({ name: thing.ticks, ...inRoom(room.id, thing) }))),
  { name: 'drip', ...inRoom('cellar', roomOf('cellar').things.find(({ prop }) => prop === 'kitchen/bucket')) }, // into the bucket
  { name: 'attic-wind', x: ATTIC.windows[0].at, z: ATTIC.z[1] },
];

/** Returns { heard: [{ name, metres, turn, isApart }], one for each of SOURCES, step(dt, ear, doors) }; see hearing.js. */
export function createAmbience() {
  const ambience = { heard: [], step };
  let wait = 0;

  function step(dt, ear, doors) {
    wait -= dt;
    if (wait > 0) return;
    wait = EVERY;
    ambience.heard = SOURCES.map((source) => ({ name: source.name, ...hearingOf(source, ear, doors) }));
  }

  return ambience;
}
