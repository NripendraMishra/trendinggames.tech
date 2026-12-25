// One night in the house: the thief, the doors, the candle and the mistress, and what they do to each other. Rules only, no picture.
import { createCandle } from './candle.js';
import { createDoor } from './door.js';
import { createMistress, HER_RADIUS } from './mistress.js';
import { DOORS, roomAt, START } from './plan.js';
import { doorInReach } from './reach.js';
import { isBetween, solidsOfHouse } from './solids.js';
import { createWalker, PACE, RADIUS } from './walker.js';

const NOISE = { walk: 2.2, run: 9, door: 7 }; // metres
const HER_PLACE = { x: 9.9, z: 1.1, yaw: 0 }; // at the window of the dining room, as far from the main door as one can be, with her back to the room
const WAITS = { first: 20, later: 14 }; // seconds she leaves the thief alone, at the start and after she caught them
const CAUGHT = 2; // seconds that the player sees her face
export const TIMES = 3; // the third time she keeps the thief
const PRICE = 120; // seconds of candle, each time

/**
 * wishes: see candle.js. Returns { phase: 'free', 'caught' or 'over', since (seconds of being caught), times (caught so far), doors,
 * walls, thief, candle, mistress, room, reach (the door in reach), isApart (a wall between the two), begin(), step(dt, controls) }.
 * step returns what happened: [name, detail] each: 'foot' (runs?), 'door' (door), 'candle' (see there), 'heard', 'saw', 'lost',
 * 'caught', 'woke', 'over'.
 */
export function createNight(wishes = {}, random = Math.random) {
  const doors = DOORS.map(createDoor);
  const walls = solidsOfHouse();
  const thief = createWalker(START);
  const candle = createCandle(wishes);
  let happened = [];
  const tell = (what, detail) => happened.push([what, detail]);
  const mistress = createMistress({ walls, doors, random, tell });
  const night = { phase: 'free', since: 0, times: 0, doors, walls, thief, candle, mistress, room: null, reach: null, isApart: true, begin, step };
  begin();

  function begin() {
    candle.renew();
    for (const door of doors) door.shutAtOnce();
    night.times = 0;
    wake(WAITS.first);
  }

  function wake(seconds) {
    thief.standAt(START);
    mistress.standAt(HER_PLACE, seconds);
    Object.assign(night, { phase: 'free', since: 0, room: roomAt(START.x, START.z), reach: null, isApart: true });
  }

  /** controls: as walker.js wants them, and { hand, candle }: pressed just now. */
  function step(dt, controls) {
    happened = [];
    if (night.phase === 'free') live(dt, controls);
    else if (night.phase === 'caught') suffer(dt);
    return happened;
  }

  function live(dt, controls) {
    const solids = [...walls, ...doors.map((door) => door.leaf())];
    const { steps } = thief;
    thief.step(dt, controls, solids);
    for (const door of doors) door.step(dt, [{ x: thief.x, z: thief.z, radius: RADIUS }, { x: mistress.x, z: mistress.z, radius: HER_RADIUS - 0.04 }]);
    night.room = roomAt(thief.x, thief.z, night.room);
    if (thief.steps !== steps) {
      const isRunning = thief.speed > (PACE.walk + PACE.run) / 2;
      tell('foot', isRunning);
      mistress.hear(thief, isRunning ? NOISE.run : NOISE.walk);
    }
    night.reach = doorInReach(thief, doors);
    if (controls.hand && night.reach) {
      night.reach.push(thief);
      tell('door', night.reach);
      mistress.hear(night.reach.plan, NOISE.door);
    }
    for (const what of [controls.candle ? candle.use() : '', candle.step(dt)]) if (what) tell('candle', what);
    mistress.step(dt, thief, candle.state === 'lit' || candle.state === 'striking');
    night.isApart = isBetween(mistress, thief, 1.45, solids);
    if (!happened.some(([what]) => what === 'caught')) return;
    night.phase = 'caught';
    night.times += 1;
  }

  function suffer(dt) {
    night.since += dt;
    if (night.since < CAUGHT) return;
    if (night.times === TIMES) {
      night.phase = 'over';
      return tell('over');
    }
    candle.shorten(PRICE);
    wake(WAITS.later);
    tell('woke');
  }

  return night;
}
