// A computer driver for the checks: it presses the same keys as a player, full left, full right or nothing.
import { LANE } from '../src/road.js';
import { HEAP, safeSpeedAt } from '../src/brakes.js';

const SIDE_PULL = 4.5; // m/s²: what it dares in a bend
const LOOK_AHEAD = [2, 8, 14, 20, 26]; // metres

const PASSING = { before: 16, after: 5 }; // metres of road round a fallen tree or an old car on which it keeps to the free side
const PULLS_IN = 24; // metres before the pump
const HEAP_FROM = { before: 22, speed: 13 }; // metres; m/s: slower than that it needs no gravel
const FETCHES = { before: 22, past: 2.5, from: 1.5 }; // metres before Naina's thing; past what blocks the way to it; from the road's edge
const SCRAPES = 1.3; // metres past the road's edge that it steers for, to press against what stands there

/** isCareful: brakes for bends. Otherwise it drives at full speed and only steers. blocks: findBlocks(course), to drive round. fuel: the course's: it pulls in at the pump. brakes: the course's: once they have gone, it takes the heaps, and scrapes along the side before a bend that is too sharp. keepsake: the course's, if it is to fetch that. */
export function createBotDriver(road, car, { isCareful = true, blocks = [], fuel, brakes, keepsake } = {}) {
  const laneAt = (s) => {
    if (fuel && s > fuel.pump - PULLS_IN && s < fuel.pump + 2 && car.s < fuel.pump) return fuel.side * (road.halfWidthAt(s) + 0.7);
    const isRolling = isCareful && brakes && car.s > brakes.failAt;
    const heap = isRolling && car.speed > HEAP_FROM.speed && brakes.heaps.find((one) => s > one.s - HEAP.length / 2 - HEAP_FROM.before / 2 && car.s < one.s + HEAP.length / 2);
    if (heap) return heap.side * (road.halfWidthAt(s) - 0.7);
    const free = keepsake && s > keepsake.s - FETCHES.before && car.s < keepsake.s + 1 && !blocks.some((one) => s > one.s - PASSING.before && car.s < one.s + FETCHES.past);
    if (free) return Math.max(FETCHES.from - road.halfWidthAt(s), Math.min(road.halfWidthAt(s) - FETCHES.from, keepsake.offset));
    const block = blocks.find((one) => s > one.s - PASSING.before && s < one.s + PASSING.after);
    if (block) return (block.to - block.side * road.halfWidthAt(s)) / 2;
    if (isRolling && car.speed > safeSpeedAt(road, car.s) + 0.5) return hillSide(s) * (road.halfWidthAt(s) + SCRAPES);
    return LANE * 0.8;
  };
  const hillSide = (s) => (road.hillAt(s, -1) > 0.9 ? -1 : 1);
  return () => {
    const reach = 5 + car.speed * 0.6;
    const aim = road.at(Math.min(road.end, car.s + reach), laneAt(car.s + reach));
    const wanted = Math.atan2(car.x - aim.x, car.z - aim.z);
    const off = Math.atan2(Math.sin(wanted - car.heading), Math.cos(wanted - car.heading));
    const sharpest = Math.max(...LOOK_AHEAD.map((ahead) => Math.abs(road.curvatureAt(car.s + ahead))));
    return {
      steer: Math.abs(off) < 0.05 ? 0 : Math.sign(off),
      isBraking: isCareful && car.speed > Math.sqrt(SIDE_PULL / Math.max(sharpest, 1e-4)),
      isBoosting: !isCareful,
      isReversing: false,
    };
  };
}
