// A fighter: a car plus what its driver carries and what has been done to it.
import { createCar, knockCar } from './car.js';
import { groundHeightAt } from './collisions.js';
import { ITEMS, JACKPOT } from './items.js';

const PULL = { speed: 20, rate: 5, hover: 0.5, letsGoAt: 4.5 }; // m/s, per second, metres, metres from the thrower

export function createFighter(id, start) {
  return {
    id,
    car: createCar(start),
    items: [null, null], // [in hand, in reserve]
    shieldTime: 0,
    paintTime: 0,
    pull: null, // { by: fighter, time } while a magnet has the car
  };
}

/** Takes a box's item into a free slot. False when there is no room. */
export function takeItem(fighter, item) {
  if (item === 'jackpot') {
    if (fighter.items.every(Boolean)) return false;
    fighter.items = [...JACKPOT];
    return true;
  }
  const slot = fighter.items.indexOf(null);
  if (slot === -1) return false;
  fighter.items[slot] = item;
  return true;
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

/** True if a shield took the hit instead. It takes only one. */
export function blockHit(fighter) {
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
  if (pull.time <= 0 || distance < PULL.letsGoAt) {
    fighter.pull = null;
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
  if (fighter.pull) pullCar(fighter, arena, dt);
}
