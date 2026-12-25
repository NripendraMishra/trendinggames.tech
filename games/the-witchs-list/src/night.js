// One night in the house: the thief, the doors, the candle and the mistress, and what they do to each other. Rules only, no picture.
import { createCandle } from './candle.js';
import { createDoor } from './door.js';
import { createHiding } from './hiding.js';
import { createMistress, HER_RADIUS } from './mistress.js';
import { nooksOfHouse } from './nooks.js';
import { DOORS, roomAt, START } from './plan.js';
import { doorInReach, nookInReach } from './reach.js';
import { isBetween, solidsOfHouse } from './solids.js';
import { createWalker, PACE, RADIUS } from './walker.js';

const NOISE = { walk: 2.2, run: 9, door: 7, nook: 3 }; // metres
const HER_PLACE = { x: 9.9, z: 1.1, yaw: 0 }; // at the window of the dining room, as far from the main door as one can be, with her back to the room
const WAITS = { first: 20, later: 14 }; // seconds she leaves the thief alone, at the start and after she caught them
const CAUGHT = 2; // seconds that the player sees her face
export const TIMES = 3; // the third time she keeps the thief
const PRICE = 120; // seconds of candle, each time

/**
 * wishes: see candle.js. Returns { phase: 'free', 'caught' or 'over', since (seconds of being caught), times (caught so far), doors,
 * walls, nooks, thief, candle, mistress, hiding (see hiding.js), room, reach (the door in reach), nook (the hiding place in reach),
 * foundIn (the nook she pulled them out of the last time, or null), isApart (a wall between the two), begin(), step(dt, controls) }.
 * step returns what happened: [name, detail] each: 'foot' (runs?), 'door' (door), 'hide' (nook, on the way in or out), 'candle' (see
 * there), 'heard', 'saw', 'lost', 'caught' (nook, when she pulled them out of one), 'woke', 'over'.
 */
export function createNight(wishes = {}, random = Math.random) {
  const doors = DOORS.map(createDoor);
  const walls = solidsOfHouse();
  const nooks = nooksOfHouse();
  const hiding = createHiding();
  const thief = createWalker(START);
  const candle = createCandle(wishes);
  let happened = [];
  const tell = (what, detail) => happened.push([what, detail]);
  const mistress = createMistress({ walls, doors, nooks, random, tell });
  const night = { phase: 'free', since: 0, times: 0, doors, walls, nooks, thief, candle, mistress, hiding, room: null, reach: null, nook: null, foundIn: null, isApart: true, begin, step };
  begin();

  function begin() {
    candle.renew();
    for (const door of doors) door.shutAtOnce();
    night.times = 0;
    wake(WAITS.first);
  }

  function wake(seconds) {
    hiding.reset();
    thief.standAt(START);
    mistress.standAt(HER_PLACE, seconds);
    Object.assign(night, { phase: 'free', since: 0, room: roomAt(START.x, START.z), reach: null, nook: null, isApart: true });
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
    if (hiding.nook) stayHidden(dt, controls);
    else walk(dt, controls, solids);
    for (const door of doors) door.step(dt, [{ x: thief.x, z: thief.z, radius: RADIUS }, { x: mistress.x, z: mistress.z, radius: HER_RADIUS - 0.04 }]);
    night.room = roomAt(thief.x, thief.z, night.room);
    night.reach = hiding.nook ? null : doorInReach(thief, doors);
    night.nook = hiding.nook || night.reach ? null : nookInReach(thief, night.room, nooks);
    if (controls.hand && night.reach) {
      night.reach.push(thief);
      tell('door', night.reach);
      mistress.hear(night.reach.plan, NOISE.door);
    } else if (controls.hand && night.nook) hide(night.nook);
    for (const what of [controls.candle && !hiding.nook ? candle.use() : '', candle.step(dt)]) if (what) tell('candle', what);
    mistress.step(dt, thief, candle.state === 'lit' || candle.state === 'striking', hiding.isHidden ? hiding.nook : null);
    night.isApart = isBetween(mistress, thief, 1.45, solids);
    const caught = happened.find(([what]) => what === 'caught');
    if (!caught) return;
    night.foundIn = caught[1] ?? null;
    night.phase = 'caught';
    night.times += 1;
  }

  function walk(dt, controls, solids) {
    const { steps } = thief;
    thief.step(dt, controls, solids);
    if (thief.steps === steps) return;
    const isRunning = thief.speed > (PACE.walk + PACE.run) / 2;
    tell('foot', isRunning);
    mistress.hear(thief, isRunning ? NOISE.run : NOISE.walk);
  }

  /** No light in there: she would see it through every crack. The next flame costs a match. */
  function hide(nook) {
    night.nook = null;
    hiding.enter(nook, thief);
    const what = candle.blowOut();
    if (what) tell('candle', what);
    stir(nook);
  }

  function stayHidden(dt, controls) {
    if (controls.hand && hiding.isHidden) {
      stir(hiding.nook);
      hiding.leave();
    }
    hiding.step(dt, thief, controls);
  }

  /** A door creaks, or the thief knocks against the table. */
  function stir(nook) {
    tell('hide', nook);
    mistress.hear(nook.front, NOISE.nook);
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
