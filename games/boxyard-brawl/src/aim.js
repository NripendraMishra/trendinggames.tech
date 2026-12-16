// Where a player's throw goes: always straight along the nose of the car, however the camera stands. On a phone,
// which is steered with one thumb, it picks a car ahead itself.
import { ITEMS, isRocket } from './items.js';
import { launch, planLob, stepFlight } from './flight.js';
import { forwardSpeed } from './car.js';
import { clearShare } from './collisions.js';

const LOCK = { angle: 0.3, range: 55 }; // radians (17°) round the aim, metres: where a rocket finds its car
const CLEAR_OF_BLAST = { room: 2, fullFrom: 10 }; // metres past its reach; m/s from which the car needs all of it
// on a phone: the nearest car counts, and one off to the side counts as farther away
const AUTO = { range: 50, angle: 1.3, angleCost: 1.2, aheadWithoutCar: 18 }; // metres, radians, per radian, metres
const LEAST_AHEAD = 1; // metres: a spot right under the car gives no direction
const PREVIEW = { seconds: 0.9, step: 1 / 60 };

const isInSight = (arena, from, to) =>
  clearShare(arena, { ...from, y: from.y + 0.8 }, { ...to, y: to.y + 0.8 }, 0) === 1;

/** Metres a spot lies ahead of the car's middle, along its nose. */
const metresAhead = (car, { x, z }) => (x - car.x) * Math.sin(car.yaw) + (z - car.z) * Math.cos(car.yaw);

const movedAhead = (car, point, metres) => ({ ...point, x: point.x + Math.sin(car.yaw) * metres, z: point.z + Math.cos(car.yaw) * metres });

/** The spot this many metres in front of the car's nose. */
export const spotAhead = (car, metres) => movedAhead(car, { x: car.x, y: 0, z: car.z }, Math.max(LEAST_AHEAD, metres));

/** Moves a lob's landing on until the car, driving on, is still behind it and out of its blast. */
function landAhead(item, car, target) {
  const speed = Math.max(0, forwardSpeed(car));
  const room = (ITEMS[item].reach + CLEAR_OF_BLAST.room) * Math.min(1, speed / CLEAR_OF_BLAST.fullFrom);
  let landing = target;
  for (let i = 0; i < 12; i++) { // a longer throw takes longer and has a limit: a few rounds settle it
    const { range, time } = planLob(car, landing);
    const share = range / (Math.hypot(landing.x - car.x, landing.z - car.z) || 1);
    const reached = { ...landing, x: car.x + (landing.x - car.x) * share, z: car.z + (landing.z - car.z) * share };
    const missing = speed * time + room - metresAhead(car, reached);
    if (missing <= 0) break;
    landing = movedAhead(car, reached, missing);
  }
  return landing;
}

/** Where this throw would meet the other car if it drives on as it does now, or null when it can't get there. */
function meetingSpot(item, car, other) {
  const { use, speed, reach } = ITEMS[item];
  let spot = other;
  for (let i = 0; i < 3; i++) { // the farther it is, the longer it takes: a few rounds settle it
    const time = use !== 'lob' ? Math.hypot(spot.x - car.x, spot.z - car.z) / speed : planLob(car, spot).time;
    spot = { x: other.x + other.vx * time, y: other.y, z: other.z + other.vz * time };
  }
  if (metresAhead(car, spot) <= 0) return null;
  if (use !== 'lob') return spot;
  const distance = Math.hypot(spot.x - car.x, spot.z - car.z);
  const landing = landAhead(item, car, spot);
  const isTooNear = Math.hypot(landing.x - spot.x, landing.z - spot.z) > reach / 2;
  return isTooNear || distance > planLob(car, spot).range + reach / 2 ? null : landing;
}

/** The car that a phone's throw goes for: { car, spot }, or null when there is none in plain sight ahead. */
export function autoTarget(arena, item, car, others) {
  let best = null;
  let least = Infinity;
  for (const other of others) {
    const distance = Math.hypot(other.x - car.x, other.z - car.z);
    const off = Math.atan2(other.x - car.x, other.z - car.z) - car.yaw;
    const angle = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
    const cost = distance * (1 + AUTO.angleCost * angle);
    if (cost >= least || distance > AUTO.range || angle > AUTO.angle || !isInSight(arena, car, other)) continue;
    const spot = meetingSpot(item, car, other);
    if (!spot) continue;
    least = cost;
    best = { car: other, spot };
  }
  return best;
}

/** The point to launch at. others: the cars that may be hit. ahead: metres, or null on a phone, to pick a car. */
export function throwSpot(arena, item, car, others, ahead) {
  const target = ahead === null ? autoTarget(arena, item, car, others) : null;
  if (target) return target.spot;
  const straightOn = spotAhead(car, ahead ?? AUTO.aheadWithoutCar);
  return ITEMS[item].use === 'lob' ? landAhead(item, car, straightOn) : straightOn;
}

/** The car a rocket will go after: the one nearest to the line to the aimed point, in plain sight and ahead, or null.
 *  Without a point it is the one a phone picks. */
export function lockOn(arena, item, car, others, point) {
  if (!isRocket(item)) return null;
  if (!point) return autoTarget(arena, item, car, others)?.car ?? null;
  const aimed = Math.atan2(point.x - car.x, point.z - car.z);
  let smallest = LOCK.angle;
  let locked = null;
  for (const other of others) {
    const off = Math.atan2(other.x - car.x, other.z - car.z) - aimed;
    const angle = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
    const isFar = Math.hypot(other.x - car.x, other.z - car.z) > LOCK.range;
    if (angle >= smallest || isFar || metresAhead(car, other) <= 0 || !isInSight(arena, car, other)) continue;
    smallest = angle;
    locked = other;
  }
  return locked;
}

/** The path a throw would take: points a step apart. Only a lob is shown to its end. locked: a car for a
 *  rocket to chase; without one its line stays straight. */
export function previewPath(arena, item, car, target, locked = null) {
  const thrown = launch(item, car, target, locked && { car: locked });
  const isLob = ITEMS[item].use === 'lob';
  const path = [{ x: thrown.x, y: thrown.y, z: thrown.z }];
  let hasBounced = false; // the line ends at the first wall, so it never bends
  while (!thrown.isDone && !hasBounced && (isLob || thrown.age < PREVIEW.seconds)) {
    hasBounced = stepFlight(thrown, arena, PREVIEW.step);
    path.push({ x: thrown.x, y: thrown.y, z: thrown.z });
  }
  return path;
}
