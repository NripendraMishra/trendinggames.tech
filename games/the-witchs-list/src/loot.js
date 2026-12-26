// What lies in the house besides the things of the chain: valuables and matches, in new places every night. Rules only, no picture.
import { roomOf } from './plan.js';
import SIZES from './prop-sizes.json' with { type: 'json' };
import { middleOf } from './solids.js';
import { SPOTS } from './spots.js';

// size: 1 for a pocket, 2 for a hand, 3 for both arms. weight: kilograms. isRare: only behind locked doors, so that it pays to stay in there.
// The large ones are worth the most, but less for each kilogram: with them one is rich soon, and heard soon.
export const VALUABLES = {
  coins: { size: 1, weight: 0.6, worth: 50 },
  pocket_watch: { size: 1, weight: 0.2, worth: 60 },
  goblet: { size: 2, weight: 0.8, worth: 80 },
  candlestick: { size: 2, weight: 1.4, worth: 100 },
  elephant: { size: 2, weight: 2.6, worth: 150 },
  clock: { size: 3, weight: 7, worth: 280 },
  pearls: { size: 1, weight: 0.2, worth: 200, isRare: true },
  jewel_box: { size: 2, weight: 2.2, worth: 350, isRare: true },
  lion: { size: 3, weight: 9, worth: 500, isRare: true },
};
export const IN_A_BOX = 2; // matches
const RICH = ['dining', 'kitchen', 'store'];
const LOCKED = ['library', 'cellar', 'attic'];
const OPEN = Object.keys(SPOTS).filter((room) => !RICH.includes(room) && !LOCKED.includes(room));
const VALUABLES_IN = [[RICH, 8], [LOCKED, 3], [OPEN, 3]]; // how many of them
const BOXES = 3; // of matches, never behind a lock: who has none left may have no key either
const ASKEW = 14; // degrees to either side: nobody has put them there with a ruler

/** Draws lots. Returns what lies in the house: [{ id, kind: 'valuable' or 'matches', what (a name in VALUABLES, or 'matches'), and where: see lying }]. */
export function layOut(random) {
  const spots = Object.entries(SPOTS).flatMap(([room, all]) => all.map((spot) => ({ room, ...spot })));
  const draw = (rooms) => {
    const free = spots.filter(({ room }) => rooms.includes(room));
    const one = free[Math.floor(random() * free.length)];
    return spots.splice(spots.indexOf(one), 1)[0];
  };
  const askew = (spot) => ({ ...spot, turn: (spot.turn ?? 0) + (random() * 2 - 1) * ASKEW });
  const valuables = VALUABLES_IN.flatMap(([rooms, count]) => Array.from({ length: count }, () => draw(rooms)));
  const drawn = [];
  for (const spot of valuables) drawn.push(thingFor(spot, drawn, random));
  return [
    ...valuables.map((spot, i) => ({ id: `valuable-${i}`, kind: 'valuable', what: drawn[i], ...lying(drawn[i], askew(spot)) })),
    ...Array.from({ length: BOXES }, (_, i) => ({ id: `matches-${i}`, kind: 'matches', what: 'matches', ...lying('matches', askew(draw([...RICH, ...OPEN]))) })),
  ];
}

/** The name of what fits there; of those the one that has been drawn least, or a night could be full of goblets. */
function thingFor({ room, size }, drawn, random) {
  const fitting = Object.keys(VALUABLES).filter((what) => VALUABLES[what].size <= size && Boolean(VALUABLES[what].isRare) === LOCKED.includes(room));
  const times = (what) => drawn.filter((one) => one === what).length;
  const least = Math.min(...fitting.map(times));
  const best = fitting.filter((what) => times(what) === least);
  return best[Math.floor(random() * best.length)];
}

/** Where a thing lies: { room (its id), prop, x, z: its middle in the house, turn, low, high: metres above the floor of its room }. */
function lying(what, { room, x, y, z, turn }) {
  const prop = `loot/${what}`;
  const plan = roomOf(room);
  return { room, prop, x: middleOf(plan.x) + x, z: middleOf(plan.z) + z, turn, low: y, high: y + SIZES[prop].max[1] };
}

/** Puts a thing that was in the bag on the floor, at a place { x, z, room }. What is tall has toppled over. */
export function dropTo(thing, { x, z, room }) {
  const { min, max } = SIZES[thing.prop];
  const isToppled = max[1] > max[0] - min[0];
  return Object.assign(thing, { x, z, room, low: 0, high: isToppled ? max[0] - min[0] : max[1], isToppled, isOnFloor: true });
}

/** The whole bag, as it lies where the thief lost it. */
export const sackOf = (holds, place) => dropTo({ kind: 'sack', what: 'sack', prop: 'loot/sack', holds, turn: 0 }, place);
