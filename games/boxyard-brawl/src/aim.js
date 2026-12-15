// Where a throw should go: the point the player aims at, nudged a little towards a car near it.
import { ITEMS } from './items.js';
import { launch, stepFlight } from './flight.js';
import { clearShare } from './collisions.js';

const HELP = 0.65; // share of the way the aim is pulled to the target: helps, but doesn't aim for you
const ROLL_HELP = { angle: 0.13, range: 45 }; // radians (7.5°), metres
const LOB_HELP = 5; // metres from the aimed point
const LOB_FLIGHT = 1.45; // seconds a lob is in the air, near enough to lead a moving car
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

/** The point to launch at. others: the cars that may be hit. */
export function helpAim(arena, item, car, others, point) {
  const { use, speed } = ITEMS[item];
  return use === 'roll' ? rollTarget(arena, car, others, point, speed) : lobTarget(others, point);
}

/** The path a throw would take: points a step apart. A roll is shown for its first moments only. */
export function previewPath(arena, item, car, target) {
  const thrown = launch(item, car, target);
  const isRoll = ITEMS[item].use === 'roll';
  const path = [{ x: thrown.x, y: thrown.y, z: thrown.z }];
  while (!thrown.isDone && !(isRoll && thrown.age >= PREVIEW.seconds)) {
    stepFlight(thrown, arena, PREVIEW.step);
    path.push({ x: thrown.x, y: thrown.y, z: thrown.z });
  }
  return path;
}
