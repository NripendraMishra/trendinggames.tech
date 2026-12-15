// Drives a car to a spot with the same keys a player has: steering, gas, brake and drift, and backs out when stuck.
import { forwardSpeed } from './car.js';

const REPLAN = 0.7; // seconds a way is kept while the goal moves
const OFF_WAY_AFTER = 0.15; // seconds: a new way at once when a wall has come between
const LOOK_AHEAD = { least: 4, perSpeed: 0.45 }; // metres, plus metres per m/s: where on the way to steer at
const PASSED = 2; // metres: a spot this near is done with
const STEER_GAIN = 2.6; // full lock from about 22° off
const TURN = { rate: 1.9, least: 5 }; // rad/s the car surely turns; m/s it always keeps
// brakes for the bends ahead: radians that count as a bend, m/s lost per radian of it, m/s² it trusts its brakes for
const BEND = { from: 0.4, speed: 14, perRadian: 9, least: 5.5, brakes: 18, sees: 20, over: 4, early: 4 }; // sees, early: metres; over: cells
const DRIFT = { from: 0.6, until: 0.2, speed: 13, room: 3 }; // radians off course, m/s, how open it has to be
// the goal is behind: a slow car swings round backwards, as a driver would. radians off course, m/s
const SWING = { from: 1.9, until: 1, speed: 9 };
const STUCK = { speed: 3, after: 0.6, backFor: 0.6 }; // m/s, seconds, seconds; scraping along a wall counts too

const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

export const createDriver = () => ({ goal: null, path: [], age: 0, stuckFor: 0, freesFor: 0, freeWay: -1, isDrifting: false, isReversing: false });

function followGoal(driver, nav, car, goal, dt) {
  driver.age += dt;
  const hasMoved = !driver.goal || Math.hypot(goal.x - driver.goal.x, goal.z - driver.goal.z) > 1.5;
  const isOffWay = driver.path.length > 0 && driver.age > OFF_WAY_AFTER && !nav.canDriveStraight(car, driver.path[0]);
  if (driver.path.length > 0 && !isOffWay && driver.age < (hasMoved ? REPLAN : REPLAN * 4)) return;
  driver.path = nav.findPath(car, goal);
  driver.goal = { x: goal.x, z: goal.z };
  driver.age = 0;
}

/** m/s at which every bend on the way ahead can still be taken. */
function speedForBends(path, car) {
  let along = Math.hypot(path[0].x - car.x, path[0].z - car.z);
  let fastest = Infinity;
  for (let i = 1; i < path.length && along < BEND.sees; i++) {
    const from = path[i - 1];
    const to = path[Math.min(path.length - 1, i - 1 + BEND.over)]; // over a few cells, or the grid's own zigzag looks like bends
    const off = Math.abs(wrapAngle(Math.atan2(to.x - from.x, to.z - from.z) - car.yaw));
    if (off > BEND.from) {
      const inBend = Math.max(BEND.least, BEND.speed - BEND.perRadian * (off - BEND.from));
      fastest = Math.min(fastest, Math.sqrt(inBend ** 2 + 2 * BEND.brakes * Math.max(0, along - BEND.early)));
    }
    along += Math.hypot(path[i].x - from.x, path[i].z - from.z);
  }
  return fastest;
}

/** The furthest spot on the way that is near enough and can be driven to in a straight line. */
function spotAhead({ path }, nav, car, speed) {
  const reach = LOOK_AHEAD.least + LOOK_AHEAD.perSpeed * speed;
  let chosen = 0;
  while (chosen < path.length - 1 && Math.hypot(path[chosen].x - car.x, path[chosen].z - car.z) < PASSED) chosen++;
  for (let i = chosen; i < path.length; i++) {
    if (i > chosen && Math.hypot(path[i].x - car.x, path[i].z - car.z) > reach) break;
    if (nav.canDriveStraight(car, path[i])) chosen = i;
  }
  path.splice(0, chosen); // what lies behind is done with
  return path[0];
}

/** Backs off from what is in the way; if it got stuck going backwards, drives forwards. */
function getFree(driver, off, dt) {
  driver.freesFor -= dt;
  if (driver.freesFor <= 0) driver.path = []; // then find a new way
  const side = Math.sign(off) || 1;
  return { throttle: driver.freeWay, steer: side * driver.freeWay, isDrifting: false };
}

/** Straight out of a container tail first, anywhere else swinging the nose to the goal. Reverse steers the other way round. */
function reverse(off, isNarrow) {
  const steer = isNarrow ? -wrapAngle(off - Math.PI) * STEER_GAIN : -Math.sign(off);
  return { throttle: -1, steer: clamp(steer, 1), isDrifting: false };
}

function chooseReverse(driver, off, speed, isNarrow) {
  if (driver.isReversing) return Math.abs(off) > (isNarrow ? Math.PI / 2 : SWING.until);
  return Math.abs(off) > SWING.from && speed < SWING.speed;
}

function chooseDrift(driver, nav, car, off, speed) {
  if (driver.isDrifting) return Math.abs(off) > DRIFT.until && Math.sign(off) === car.driftSide;
  const isBend = Math.abs(off) > DRIFT.from && Math.abs(off) < 1.8;
  return isBend && speed > DRIFT.speed && nav.roomAt(car.x, car.z) >= DRIFT.room;
}

/** Controls for one step towards goal { x, z }, no faster than pace (m/s) outside a drift or boost. */
export function driveTo(driver, nav, car, goal, pace, dt) {
  followGoal(driver, nav, car, goal, dt);
  const speed = forwardSpeed(car);
  const next = spotAhead(driver, nav, car, Math.max(0, speed));
  const distance = Math.hypot(next.x - car.x, next.z - car.z);
  const off = wrapAngle(Math.atan2(next.x - car.x, next.z - car.z) - car.yaw);

  if (driver.freesFor > 0) return getFree(driver, off, dt);
  driver.stuckFor = Math.hypot(car.vx, car.vz) < STUCK.speed ? driver.stuckFor + dt : 0;
  if (driver.stuckFor > STUCK.after) {
    Object.assign(driver, { stuckFor: 0, freesFor: STUCK.backFor, freeWay: driver.isReversing ? 1 : -1, isReversing: false });
    return getFree(driver, off, dt);
  }

  const isNarrow = nav.isNarrow(car.x, car.z);
  driver.isReversing = chooseReverse(driver, off, speed, isNarrow);
  if (driver.isReversing) return reverse(off, isNarrow);

  driver.isDrifting = chooseDrift(driver, nav, car, off, speed);
  // the tightest bend that still reaches the spot sets the speed
  const bend = Math.abs(off) < Math.PI / 2 ? distance / (2 * Math.abs(Math.sin(off)) + 0.01) : 0;
  const fastest = driver.isDrifting ? Infinity : Math.min(pace, speedForBends(driver.path, car), Math.max(TURN.least, TURN.rate * bend));
  const isTooFast = speed > fastest + 1.5;
  return {
    throttle: speed < fastest ? 1 : -Number(isTooFast),
    steer: clamp(off * STEER_GAIN, 1),
    isDrifting: driver.isDrifting,
  };
}
