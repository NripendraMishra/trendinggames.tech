// The headlights' battery (night only): plain logic, no Three.js or DOM (the view and the Node checks both use it).
// The lights drain it, a boost drains it faster; spare batteries lie at the road's edge every few hundred metres.
// At empty the lights die until the next one is picked up.
import { seededRandom } from './random.js';
import { poseAt, roadWidthAt } from './course.js';
import { createDetours, isInDetour } from './detours.js';

export const BATTERY = {
  drainSeconds: 120, // a full battery lasts this long with the lights on
  boostDrain: 2, // a boost drains it this many times faster
  pickupEvery: 350, // metres of road between spare batteries
  pickupCharge: 0.3, // share of a full battery each one gives
  // metres inside the road's edge a spare lies: on the road everywhere, so never behind the bridge's railing,
  // in the river or in a lamp post, but the car has to pull over to that side to take it
  edgeInset: 0.6,
  reach: 2.5, // metres from the driver within which the car takes one
  low: 0.2, // below this share the dashboard's bar turns red
};
const DETOUR_STEP = 5; // metres a spare moves on until it is clear of a gali and its block
const SEED = 707;

/** Returns { charge: 0..1, pickups: [{ s, lateral, x, z, isTaken }] }. */
export function createBattery(course) {
  const { detours } = createDetours(course);
  const random = seededRandom(SEED);
  const pickups = [];
  for (let s = BATTERY.pickupEvery; s < course.length; s += BATTERY.pickupEvery) {
    let at = s;
    while (isInDetour(detours, at)) at += DETOUR_STEP; // never in a gali, nor at a block
    const side = random() < 0.5 ? 1 : -1;
    const lateral = side * (roadWidthAt(course, at) / 2 - BATTERY.edgeInset);
    const pose = poseAt(course, at, lateral);
    pickups.push({ s: at, lateral, x: pose.x, z: pose.z, isTaken: false });
  }
  return { charge: 1, pickups };
}

/** The lights have power. */
export function hasCharge(battery) {
  return battery.charge > 0;
}

/**
 * Drains the battery while the lights are lit and takes a spare the car reaches. car: { x, z }.
 * use: { isLit, isBoosting }. Returns the spare taken this step (for its click), or null.
 */
export function stepBattery(battery, car, use, dt) {
  if (use.isLit) {
    const drain = (use.isBoosting ? BATTERY.boostDrain : 1) / BATTERY.drainSeconds;
    battery.charge = Math.max(0, battery.charge - drain * dt);
  }
  const reached = battery.pickups.find((pickup) => !pickup.isTaken && Math.hypot(pickup.x - car.x, pickup.z - car.z) < BATTERY.reach);
  if (!reached) return null;
  reached.isTaken = true;
  battery.charge = Math.min(1, battery.charge + BATTERY.pickupCharge);
  return reached;
}
