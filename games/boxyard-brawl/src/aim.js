// Where a throw should go: the point the player aims at, nudged a little towards a car near it, and always
// ahead of the player's own car. Without a point (a phone has no mouse) it picks a car itself.
import { ITEMS, isRocket } from './items.js';
import { launch, planLob, stepFlight } from './flight.js';
import { forwardSpeed } from './car.js';
import { clearShare } from './collisions.js';

const HELP = 0.65; // share of the way the aim is pulled to the target: helps, but doesn't aim for you
const ROLL_HELP = { angle: 0.13, range: 45 }; // radians (7.5°), metres
const LOCK = { angle: 0.3, range: 55 }; // radians (17°) round the aim, metres: where a rocket finds its car
const LOB_HELP = 5; // metres from the aimed point
const LOB_FLIGHT = 1.45; // seconds a lob is in the air, near enough to lead a moving car
const CLEAR_OF_BLAST = { room: 2, fullFrom: 10 }; // metres past its reach; m/s from which the car needs all of it
// without a point: the nearest car counts, and one off to the side counts as farther away
const AUTO = { range: 50, angle: 1.3, angleCost: 1.2, aheadWithoutCar: 18 }; // metres, radians, per radian, metres
const PREVIEW = { seconds: 0.9, step: 1 / 60 };

const isInSight = (arena, from, to) =>
  clearShare(arena, { ...from, y: from.y + 0.8 }, { ...to, y: to.y + 0.8 }, 0) === 1;

function rollTarget(arena, car, others, point, speed) {
  const aimed = Math.atan2(point.x - car.x, point.z - car.z);
  let smallest = ROLL_HELP.angle;
  let nudge = 0;
  for (const other of others) {
    const distance = Math.hypot(other.x - car.x, other.z - car.z);
    if (distance > ROLL_HELP.range) continue;
    const time = distance / speed;
    const angle = Math.atan2(other.x + other.vx * time - car.x, other.z + other.vz * time - car.z);
    const off = Math.atan2(Math.sin(angle - aimed), Math.cos(angle - aimed));
    if (Math.abs(off) > smallest || !isInSight(arena, car, other)) continue;
    smallest = Math.abs(off);
    nudge = off * HELP;
  }
  return { x: car.x + Math.sin(aimed + nudge) * 10, y: 0, z: car.z + Math.cos(aimed + nudge) * 10 };
}

function lobTarget(others, point) {
  let nearest = LOB_HELP;
  let target = { x: point.x, y: 0, z: point.z };
  for (const other of others) {
    const x = other.x + other.vx * LOB_FLIGHT;
    const z = other.z + other.vz * LOB_FLIGHT;
    const distance = Math.hypot(x - point.x, z - point.z);
    if (distance > nearest) continue;
    nearest = distance;
    target = { x: point.x + (x - point.x) * HELP, y: other.y, z: point.z + (z - point.z) * HELP };
  }
  return target;
}

/** Metres a spot lies ahead of the car's middle, along its nose. */
const metresAhead = (car, { x, z }) => (x - car.x) * Math.sin(car.yaw) + (z - car.z) * Math.cos(car.yaw);

const movedAhead = (car, point, metres) => ({ ...point, x: point.x + Math.sin(car.yaw) * metres, z: point.z + Math.cos(car.yaw) * metres });

/** A spot behind the car becomes the same spot ahead of it: the mouse is easily below the car on the screen. */
function turnAhead(car, point) {
  const ahead = metresAhead(car, point);
  return ahead < 0 ? movedAhead(car, point, -2 * ahead) : point;
}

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

/** The car that a throw without a mouse goes for: { car, spot }, or null when there is none in plain sight ahead. */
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

function autoAim(arena, item, car, others) {
  const target = autoTarget(arena, item, car, others);
  if (target) return target.spot;
  const straightOn = movedAhead(car, { x: car.x, y: 0, z: car.z }, AUTO.aheadWithoutCar);
  return ITEMS[item].use === 'lob' ? landAhead(item, car, straightOn) : straightOn;
}

/** The point to launch at. others: the cars that may be hit. point: where the player aims, or null to pick for them. */
export function helpAim(arena, item, car, others, point) {
  if (!point) return autoAim(arena, item, car, others);
  const { use, speed } = ITEMS[item];
  const spot = turnAhead(car, point);
  const reachable = others.filter((other) => metresAhead(car, other) > 0);
  const locked = lockOn(arena, item, car, others, point);
  if (locked) return meetingSpot(item, car, locked) ?? locked;
  return use === 'lob' ? landAhead(item, car, lobTarget(reachable, spot)) : rollTarget(arena, car, reachable, spot, speed);
}

/** The car a rocket will go after: the one nearest to the aim, in plain sight and ahead; null when there is none. */
export function lockOn(arena, item, car, others, point) {
  if (!isRocket(item)) return null;
  if (!point) return autoTarget(arena, item, car, others)?.car ?? null;
  const spot = turnAhead(car, point);
  const aimed = Math.atan2(spot.x - car.x, spot.z - car.z);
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

/** The path a throw would take: points a step apart. Only a lob is shown to its end. locked: the car from lockOn(). */
export function previewPath(arena, item, car, target, locked = null) {
  const thrown = launch(item, car, target, locked && { car: locked });
  const isLob = ITEMS[item].use === 'lob';
  const path = [{ x: thrown.x, y: thrown.y, z: thrown.z }];
  while (!thrown.isDone && !(!isLob && thrown.age >= PREVIEW.seconds)) {
    stepFlight(thrown, arena, PREVIEW.step);
    path.push({ x: thrown.x, y: thrown.y, z: thrown.z });
  }
  return path;
}
