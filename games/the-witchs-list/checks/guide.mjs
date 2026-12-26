// A bot that knows the way: it walks to a thing, opens and unlocks what is in between, and uses it. For the checks of the chain and of the ends.
import { createNight } from '../src/night.js';
import { roomAt, roomOf } from '../src/plan.js';
import { findInReach } from '../src/reach.js';
import { isBetween, wayOut } from '../src/solids.js';
import { EYES, RADIUS } from '../src/walker.js';
import { createWays } from '../src/ways.js';
import { apart, dice, STILL, towards } from './wanderer.mjs';

export const DT = 1 / 60;

/** A night without her. */
export function quiet(wishes = {}) {
  const night = createNight(wishes, dice(3));
  Object.assign(night.mistress, { step() {}, hear() {} });
  night.step(DT, STILL);
  return night;
}
const ways = createWays(quiet().walls, RADIUS + 0.04);
export const lookAt = (from, find) => ({ yaw: towards(from, find), pitch: Math.atan2((find.low + find.high) / 2 - EYES, apart(from, find)) });
export const findOf = (night, id) => night.finds.find((one) => one.id === id);

/** Free places from which the hand gets the thing and the eyes see it. */
export function placesFor(night, find) {
  const places = [];
  const room = roomOf(find.room);
  const inTheWay = night.walls.filter((box) => !wayOut(box, find.x, find.z, 0.12)); // not what it lies in or on
  for (let x = find.x - 1.8; x <= find.x + 1.8; x += 0.1) for (let z = find.z - 1.8; z <= find.z + 1.8; z += 0.1) {
    const eye = { x, z, height: EYES };
    if (roomAt(x, z) !== room || !ways.isFree(x, z)) continue;
    const others = night.finds.filter((one) => night.chain.canUse(one));
    if (findInReach({ ...eye, ...lookAt(eye, find) }, room, others) === find && !isBetween(eye, find, Math.max(find.high, 1.2), inTheWay)) places.push({ x, z });
  }
  return places;
}

/** Walks there, opens and unlocks what is in the way. Returns the seconds, or Infinity when it does not arrive. */
export function goTo(night, target, isRunning) {
  const { thief } = night;
  let way = [];
  for (let t = 0; t < 90; t += DT) {
    if (apart(thief, target) < 0.12) return t;
    if (Math.floor(t * 2) !== Math.floor((t - DT) * 2)) way = ways.to(thief, target, night.doors.filter((door) => (door.isLocked && !night.chain.hasKey(door.plan.lock)) || (door.isToOpen && !door.isMoving)).map((door) => door.leaf()));
    while (way.length > 1 && apart(way[0], thief) < 0.15) way.shift();
    if (!way.length || (way.length === 1 && apart(way[0], thief) < 0.05)) return Infinity;
    const hand = Boolean(night.reach && !night.reach.isToOpen && apart(night.reach.plan, thief) < 1.1);
    night.step(DT, { ...STILL, yaw: towards(thief, way[0]), ahead: 1, isRunning, hand });
  }
  return Infinity;
}

/** Uses the thing before the thief. Returns what happened. */
export function use(night, find) {
  const look = lookAt(night.thief, find);
  night.step(DT, { ...STILL, ...look });
  if (night.find !== find) return [];
  const all = night.step(DT, { ...STILL, ...look, hand: true });
  for (let t = 0; t < 1; t += DT) night.step(DT, { ...STILL, ...look });
  return all;
}
