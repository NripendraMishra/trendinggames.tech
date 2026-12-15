// Where a throw should go: the point the player aims at, nudged a little towards a car near it, and always
// ahead of the player's own car.
import { ITEMS } from './items.js';
import { launch, planLob, stepFlight } from './flight.js';
import { forwardSpeed } from './car.js';
import { clearShare } from './collisions.js';

const HELP = 0.65; // share of the way the aim is pulled to the target: helps, but doesn't aim for you
const ROLL_HELP = { angle: 0.13, range: 45 }; // radians (7.5°), metres
const LOB_HELP = 5; // metres from the aimed point
const LOB_FLIGHT = 1.45; // seconds a lob is in the air, near enough to lead a moving car
const CLEAR_OF_BLAST = { room: 2, fullFrom: 10 }; // metres past its reach; m/s from which the car needs all of it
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

/** The point to launch at. others: the cars that may be hit. */
export function helpAim(arena, item, car, others, point) {
  const { use, speed } = ITEMS[item];
  const spot = turnAhead(car, point);
  const reachable = others.filter((other) => metresAhead(car, other) > 0);
  return use === 'roll' ? rollTarget(arena, car, reachable, spot, speed) : landAhead(item, car, lobTarget(reachable, spot));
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
