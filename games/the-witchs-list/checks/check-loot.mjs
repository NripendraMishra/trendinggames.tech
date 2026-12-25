// Valuables and matches: every night they lie in other places, on something, in nothing, where the hand gets them; the rare ones lie behind locks; and none of them
// is in the way of the four things. A bot goes and takes them all.
import { IN_A_BOX, layOut, VALUABLES } from '../src/loot.js';
import { createNight } from '../src/night.js';
import { roomAt, roomOf, ROOMS } from '../src/plan.js';
import SIZES from '../src/prop-sizes.json' with { type: 'json' };
import { findInReach } from '../src/reach.js';
import { isBetween, middleOf, wayOut } from '../src/solids.js';
import { SPOTS } from '../src/spots.js';
import { EYES, RADIUS } from '../src/walker.js';
import { createWays } from '../src/ways.js';
import { WORDS } from '../src/words.js';
import { apart, dice, STILL, towards } from './wanderer.mjs';

const DT = 1 / 60;
const NIGHTS = 400;
const BIGGEST = { 1: ['coins', 'pocket_watch', 'pearls', 'matches'], 2: ['goblet', 'candlestick', 'elephant', 'jewel_box'], 3: ['clock', 'lion'] };
const LOCKED = ['library', 'cellar', 'attic'];
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };

// 1. The lots.
{
  const nights = Array.from({ length: NIGHTS }, (_, i) => layOut(dice((i + 1) * 5104723)));
  const all = nights.flat();
  const count = (lying, test) => lying.filter(test).length;
  expect(nights.every((lying) => count(lying, ({ kind }) => kind === 'valuable') === 14 && count(lying, ({ kind }) => kind === 'matches') === 3), 'every night 14 valuables and 3 match boxes');
  expect(nights.every((lying) => count(lying, ({ kind, room }) => kind === 'valuable' && ['dining', 'kitchen', 'store'].includes(room)) === 8), '8 of the valuables in dining room, kitchen and store');
  expect(all.every(({ what, room, kind }) => (kind === 'matches' ? !LOCKED.includes(room) : Boolean(VALUABLES[what].isRare) === LOCKED.includes(room))), 'the rare ones behind the locks, and only they; no matches there');
  expect(nights.every((lying) => new Set(lying.map(({ x, z }) => `${x} ${z}`)).size === lying.length), 'never two in one place');
  expect(nights.every((lying) => new Set(lying.map(({ id }) => id)).size === lying.length), 'each has a name of its own');
  const spots = Object.values(SPOTS).flat().length;
  expect(new Set(all.map(({ x, z }) => `${x.toFixed(2)} ${z.toFixed(2)}`)).size === spots, `all ${spots} places are used`);
  const same = nights.slice(1).map((lying, i) => count(lying, (one) => nights[i].some(({ x, z }) => x === one.x && z === one.z)));
  expect(same.reduce((sum, one) => sum + one, 0) / same.length < 7, `from one night to the next ${(same.reduce((sum, one) => sum + one, 0) / same.length).toFixed(1)} of 17 places are the same`);
  const kinds = nights.map((lying) => new Set(lying.map(({ what }) => what)).size);
  expect(Math.min(...kinds) >= 7, `at least ${Math.min(...kinds)} kinds of things in a night`);
  expect(Object.keys(VALUABLES).every((what) => WORDS.took[what] && SIZES[`loot/${what}`]) && WORDS.took.matches, 'each has its words and its model');
}

// 2. The places: the largest thing for each lies in nothing else, and not over an edge of the room. What stands on furniture is measured by its box.
{
  const wrong = [];
  for (const [id, spots] of Object.entries(SPOTS)) {
    const room = roomOf(id);
    const boxOf = ({ x, y, z, turn = 0 }, prop, size = 1, grown = 0) => {
      const { min, max } = SIZES[prop];
      const angle = (turn * Math.PI) / 180;
      const [mx, mz] = [((min[0] + max[0]) / 2) * size, ((min[2] + max[2]) / 2) * size];
      return { x: x + mx * Math.cos(angle) + mz * Math.sin(angle), z: z - mx * Math.sin(angle) + mz * Math.cos(angle), halfX: ((max[0] - min[0]) / 2) * size + grown, halfZ: ((max[2] - min[2]) / 2) * size + grown, cos: Math.cos(angle), sin: Math.sin(angle), low: y + min[1] * size, high: y + max[1] * size };
    };
    const small = room.things.filter(({ prop, y = 0 }) => y > 0.1 && !['kitchen/shelf', 'chain/clock_door'].includes(prop)).map((thing) => ({ name: thing.prop, ...boxOf({ y: 0, ...thing }, thing.prop, thing.size) }));
    for (const [i, spot] of spots.entries()) {
      const where = `${id} ${spot.x}, ${spot.z}`;
      for (const what of Object.entries(BIGGEST).filter(([size]) => size <= spot.size).flatMap(([, names]) => names)) {
        for (const askew of [-14, 0, 14]) {
          const box = boxOf({ ...spot, turn: (spot.turn ?? 0) + askew }, `loot/${what}`);
          const hit = small.find((one) => one.low < box.high - 0.01 && one.high > box.low + 0.02 && touches(box, one));
          if (hit) wrong.push(`${where}: ${what} is in ${hit.name}`);
          if (room.things.some(({ prop, y = 0, size = 1 }) => prop === 'store/shelf' && y === 0 && size && id === 'store') && box.high - box.low > 0.3 && spot.y > 1.2 && spot.y + (box.high - box.low) > 1.655) wrong.push(`${where}: ${what} is higher than the board above it`);
        }
      }
      for (const other of spots.slice(i + 1)) if (Math.abs(other.y - spot.y) < 0.3 && apart(spot, other) < 0.26) wrong.push(`${where} is too near to ${other.x}, ${other.z}`);
      const [halfX, halfZ] = [(room.x[1] - room.x[0]) / 2, (room.z[1] - room.z[0]) / 2];
      if (Math.abs(spot.x) > halfX - 0.1 || Math.abs(spot.z) > halfZ - 0.1) wrong.push(`${where} is in the wall`);
    }
  }
  expect(!wrong.length, `nothing lies in anything else${wrong.length ? `: ${[...new Set(wrong)].join('; ')}` : ''}`);
}

/** Two upright boxes that are turned. */
function touches(a, b) {
  const corners = ({ x, z, halfX, halfZ, cos, sin }) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => ({ x: x + i * halfX * cos + j * halfZ * sin, z: z - i * halfX * sin + j * halfZ * cos }));
  return [a, b].every((box) => [[box.cos, -box.sin], [box.sin, box.cos]].every(([ax, az]) => {
    const reach = (one) => { const all = corners(one).map(({ x, z }) => x * ax + z * az); return [Math.min(...all), Math.max(...all)]; };
    const [[a0, a1], [b0, b1]] = [reach(a), reach(b)];
    return a0 < b1 && b0 < a1;
  }));
}

// 3. The hand: from enough places one can get everything, whichever spot it lies on, and the four things too when it lies beside them.
{
  const night = createNight({ isUnlocked: true }, dice(3));
  const ways = createWays(night.walls, RADIUS + 0.04);
  const lookAt = (from, find) => ({ yaw: towards(from, find), pitch: Math.atan2((find.low + find.high) / 2 - EYES, apart(from, find)) });
  const openCases = night.finds.filter(({ kind, within }) => kind === 'find' && !within);
  const placesFor = (find, others) => {
    const room = roomOf(find.room);
    const inTheWay = night.walls.filter((box) => !wayOut(box, find.x, find.z, 0.12));
    const places = [];
    for (let x = find.x - 1.7; x <= find.x + 1.7; x += 0.1) for (let z = find.z - 1.7; z <= find.z + 1.7; z += 0.1) {
      const eye = { x, z, height: EYES };
      if (roomAt(x, z) !== room || !ways.isFree(x, z)) continue;
      if (findInReach({ ...eye, ...lookAt(eye, find) }, room, others) === find && !isBetween(eye, find, Math.max(find.high, 1.2), inTheWay)) places.push({ x, z });
    }
    return places;
  };
  const everywhere = Object.entries(SPOTS).flatMap(([id, spots]) => spots.map((spot) => {
    const room = ROOMS.find((one) => one.id === id);
    return { id: `${id} ${spot.x}, ${spot.z}`, kind: 'valuable', room: id, x: middleOf(room.x) + spot.x, z: middleOf(room.z) + spot.z, low: spot.y, high: spot.y + 0.03 };
  }));
  const all = [...everywhere, ...openCases];
  const few = all.map((one) => [one.id, placesFor(one, all).length]).filter(([, places]) => places < 4);
  expect(!few.length, `each of the ${all.length} can be taken, with something on every place at once${few.length ? `, but not ${few.map(([id, places]) => `${id} (${places})`).join('; ')}` : ''}`);

  // 4. A bot takes all of a night.
  Object.assign(night.mistress, { step() {}, hear() {} });
  const { matches } = night.candle;
  const first = [...night.lying];
  const got = [];
  for (const thing of first) {
    const place = placesFor(thing, [...openCases, ...night.lying])[0];
    if (!place) { expect(false, `${thing.what} in ${thing.room} can be reached`); continue; }
    night.thief.standAt({ ...place, yaw: 0 });
    night.room = roomOf(thing.room);
    const look = lookAt(place, thing);
    night.step(DT, { ...STILL, ...look });
    got.push(...night.step(DT, { ...STILL, ...look, hand: true }).filter(([what]) => what === 'took').map(([, one]) => one));
  }
  expect(got.length === first.length && first.every((thing, i) => got[i] === thing) && night.lying.length === 0, `a bot takes all ${got.length} of ${first.length}`);
  expect(night.candle.matches === matches + 3 * IN_A_BOX, `and has ${night.candle.matches} matches then instead of ${matches}`);
  expect(night.chain.wanted === 0 && night.mistress.mood !== 'hunts', 'the mistress does not mind');
  night.begin();
  expect(night.lying.length === first.length && night.candle.matches === matches && night.lying.some(({ x }, i) => x !== first[i].x), 'the next night has them all again, elsewhere');
}

if (faults.length) { console.error(`\n${faults.length} faults`); process.exit(1); }
console.log('There is something to steal, and one can get at it.');
