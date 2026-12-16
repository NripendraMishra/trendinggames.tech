// A fighter: a car plus what its driver carries and what has been done to it.
import { createCar, knockCar, resetCar } from './car.js';
import { groundHeightAt } from './collisions.js';
import { FULL_HEALTH, stepHealing } from './health.js';
import { isHelpless, stepHelpless } from './helpless.js';
import { ITEMS } from './items.js';

const PULL = { speed: 20, rate: 5, hover: 0.5, letsGoAt: 4.5 }; // m/s, per second, metres, metres from the thrower
const FLUNG_FOR = 1; // seconds after a magnet lets go in which a bump is still the magnet's doing
export const WRECK = { time: 3, safeTime: 2 }; // seconds out of the fight, then seconds nothing can hurt the new car
const WRECK_KNOCK = { lift: 7, spin: 4 };
const RESCUE_BELOW = 4; // m/s: the reset key is for a stuck car, not a way out of a fight

export function createFighter(id, start) {
  return {
    id,
    car: createCar(start),
    items: [null, null], // [in hand, in reserve]
    health: FULL_HEALTH,
    healLeft: 0, // health a repair kit has still to give
    wreckTime: 0, // seconds until a wrecked car is replaced, 0 = it drives
    safeTime: 0, // seconds left of the new car's protection
    shieldTime: 0,
    paintTime: 0,
    pull: null, // { by: fighter, time } while a magnet has the car
    flung: null, // the same, for a moment after it let go
    flipTime: 0, // seconds until a car on its roof is back on its wheels
    dash: null, // { by, time, yaw } while a turbo rocket drives the car
    peaceTime: 0, // seconds in which no rocket can take the wheel away again
  };
}

export const hasFreeHand = (fighter) => fighter.items.includes(null);

/** Takes what came out of a box: one item into a free slot, two into both. */
export function takeItems(fighter, items) {
  if (items.length === fighter.items.length) fighter.items = [...items];
  else [fighter.items[fighter.items.indexOf(null)]] = items;
}

/** Empties the hand; the reserve moves up. Returns what was in it. */
export function spendItem(fighter) {
  const [item, reserve] = fighter.items;
  fighter.items = [reserve, null];
  return item;
}

export function swapItems(fighter) {
  if (fighter.items[1]) fighter.items.reverse();
}

export const isWrecked = (fighter) => fighter.wreckTime > 0;
export const isSheltered = (fighter) => fighter.shieldTime > 0 || fighter.safeTime > 0;

/** True while a car is pulled in by this thrower, or has just been. */
export const isReeledInBy = (fighter, thrower) => fighter.pull?.by === thrower || fighter.flung?.by === thrower;

/** The car blows up: it hops, loses all it carried and lies there until it is replaced. */
export function wreckFighter(fighter) {
  const { id, car } = fighter;
  Object.assign(fighter, createFighter(id, car), { car, health: 0, wreckTime: WRECK.time });
  knockCar(car, { x: 0, y: WRECK_KNOCK.lift, z: 0 }, WRECK_KNOCK.spin);
}

/** A new car on a start spot, safe for its first moments. */
export function replaceCar(fighter, start) {
  const { id, car } = fighter;
  Object.assign(car, createCar(start));
  Object.assign(fighter, createFighter(id, start), { car, safeTime: WRECK.safeTime });
}

/** Puts a car that is stuck back on the nearest start spot. False when it is not stuck. */
export function rescueFighter(fighter, arena) {
  const { car } = fighter;
  if (isWrecked(fighter) || isHelpless(fighter) || Math.hypot(car.vx, car.vz) >= RESCUE_BELOW) return false;
  resetCar(car, arena);
  fighter.pull = null;
  return true;
}

/** True if something took the hit instead. A shield takes only one. */
export function blockHit(fighter) {
  if (fighter.safeTime > 0) return true;
  if (fighter.shieldTime <= 0) return false;
  fighter.shieldTime = 0;
  return true;
}

/** direction: (x, z), one metre long; share 0..1 of the item's full knock. */
export function knockFighter(fighter, item, direction, share) {
  const { push, lift, spin } = ITEMS[item].knock;
  const { car } = fighter;
  fighter.pull = null;
  const fromRight = Math.cos(car.yaw) * direction.x - Math.sin(car.yaw) * direction.z >= 0;
  knockCar(car, { x: direction.x * push * share, y: lift * share, z: direction.z * push * share }, (fromRight ? 1 : -1) * spin * share);
}

/** The magnet lifts the car off its tyres and reels it in. */
function pullCar(fighter, arena, dt) {
  const { car, pull } = fighter;
  const x = pull.by.car.x - car.x;
  const z = pull.by.car.z - car.z;
  const distance = Math.hypot(x, z);
  pull.time -= dt;
  if (pull.time <= 0 || distance < PULL.letsGoAt || isWrecked(pull.by)) {
    fighter.pull = null;
    fighter.flung = { by: pull.by, time: FLUNG_FOR };
    return;
  }
  const share = 1 - Math.exp(-PULL.rate * dt);
  car.vx += ((x / distance) * PULL.speed - car.vx) * share;
  car.vz += ((z / distance) * PULL.speed - car.vz) * share;
  car.vy = (groundHeightAt(arena, car.x, car.z, car.y + 0.1) + PULL.hover - car.y) * 8;
  car.isGrounded = false;
}

/** Runs the clocks on whatever is affecting the fighter. */
export function stepFighter(fighter, arena, dt) {
  fighter.shieldTime = Math.max(0, fighter.shieldTime - dt);
  fighter.paintTime = Math.max(0, fighter.paintTime - dt);
  fighter.safeTime = Math.max(0, fighter.safeTime - dt);
  if (fighter.flung && (fighter.flung.time -= dt) <= 0) fighter.flung = null;
  stepHealing(fighter, dt);
  stepHelpless(fighter, dt);
  if (fighter.pull) pullCar(fighter, arena, dt);
}
