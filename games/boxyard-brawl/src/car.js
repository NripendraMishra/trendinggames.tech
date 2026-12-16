// How a car drives: plain numbers in, plain numbers out (no drawing, no keyboard), so the player, the bots and
// later the online server all drive the same car. Forward is (sin yaw, cos yaw); a growing yaw turns left.
import { findBlockers, groundHeightAt } from './collisions.js';

export const CAR = {
  topSpeed: 22.5, // m/s, about 80 km/h
  radius: 0.95, // the body is two circles, one over each axle
  axle: 0.8, // metres from the middle to each circle
  height: 1.6,
};

const ENGINE = { push: 17, brake: 34, reversePush: 12, reverseSpeed: 9, rolling: 5 }; // m/s² and m/s
const STEER = {
  rate: 2.7, // rad/s at town speed
  rateAtTop: 1.75, // less at top speed, or the car twitches
  fullFrom: 6, // m/s from which the wheels bite fully
  response: 11, // per second: how quickly the turn follows the key
};
const GRIP = { hold: 8, keptSpeed: 0.75 }; // per second; keptSpeed = share of a slide that becomes forward speed
const DRIFT = {
  startsFrom: 8, endsBelow: 5, // m/s
  turn: 1.35, turnReach: 0.85, // rad/s the car's path bends, and how far steering changes that
  slip: 0.52, slipReach: 0.24, // radians the nose points into the bend: 16° to 44°
  response: 8, // per second: how quickly the nose swings to that angle
  speed: 19.5, // m/s it settles at: a little slower than straight driving, paid back by the boost
  levels: [{ after: 0.65, boost: 0.6 }, { after: 1.5, boost: 1.2 }], // seconds of drift → seconds of boost
};
const BOOST = { push: 75, topSpeed: 29, fade: 7 }; // m/s², m/s, m/s²
// rub = share of speed lost per m/s of impact: a glancing scrape costs next to nothing
const WALL = { bounce: 0.4, softHit: 3, rub: 0.012, maxRub: 0.25, spin: 0.22, align: 0.5, endsDrift: 7 };
// a hit at a slant slides on: slant = the steepest that does (the sine of 40°), keeps = share of the speed the wall
// took that goes on along it, follow = share of the way the nose turns to the wall in each step
const GLANCE = { slant: 0.64, keeps: 0.7, follow: 0.08 };
const SPIN_FADE = 6; // per second: the knock a wall gives dies out
const GRAVITY = 20;
const STEP_UP = 0.4; // metres of ledge the tyres climb
const STICK = 0.25; // metres: a car on the ground follows small dips rather than hopping
const TILT_RATE = 10;
const MAX_TILT = 0.45;
const LONGEST_MOVE = 0.6; // metres at once: a faster car goes in two moves, or it could jump through a thin wall

const approach = (rate, dt) => 1 - Math.exp(-rate * dt);
const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

export function createCar(start) {
  return {
    x: start.x, y: 0, z: start.z, yaw: start.yaw,
    vx: 0, vy: 0, vz: 0,
    turnRate: 0, // rad/s from the steering
    spin: 0, // rad/s left over from a knock
    pitch: 0, roll: 0,
    steer: 0, // -1..1, for the front wheels
    isGrounded: true,
    driftSide: 0, // 1 = drifting left, -1 = right, 0 = not drifting
    driftTime: 0,
    boostTime: 0, // seconds of boost left
    hit: null, // the hardest wall hit of this step: { strength, isGlancing, x, y, z, normalX, normalZ }
    landing: 0, // m/s the car came down at in this step
  };
}

/** Metres per second along the car's nose; negative in reverse. */
export const forwardSpeed = (car) => car.vx * Math.sin(car.yaw) + car.vz * Math.cos(car.yaw);

function enginePush(car, speed, throttle) {
  if (car.boostTime > 0) return BOOST.push * Math.max(0, 1 - speed / BOOST.topSpeed);
  if (speed > CAR.topSpeed) return -BOOST.fade; // a boost's extra speed runs out
  if (throttle > 0) return speed < 0 ? ENGINE.brake : ENGINE.push * Math.max(0, 1 - (speed / CAR.topSpeed) ** 3);
  if (throttle < 0) {
    if (speed > 0.5) return -ENGINE.brake;
    return speed > -ENGINE.reverseSpeed ? -ENGINE.reversePush : 0;
  }
  return 0;
}

function steerCar(car, speed, dt) {
  const bite = Math.min(1, Math.abs(speed) / STEER.fullFrom) * Math.sign(speed);
  const share = Math.min(1, Math.abs(speed) / CAR.topSpeed);
  const rate = STEER.rate + (STEER.rateAtTop - STEER.rate) * share;
  car.turnRate += (car.steer * rate * bite - car.turnRate) * approach(STEER.response, dt);
}

function driveOnGrip(car, controls, dt) {
  const sin = Math.sin(car.yaw);
  const cos = Math.cos(car.yaw);
  let along = car.vx * sin + car.vz * cos;
  let sideways = car.vx * cos - car.vz * sin;
  steerCar(car, along, dt);

  const isCoasting = controls.throttle === 0 && car.boostTime <= 0;
  along += enginePush(car, along, controls.throttle) * dt;
  if (isCoasting) along -= Math.sign(along) * Math.min(Math.abs(along), ENGINE.rolling * dt);

  const slideBefore = Math.abs(sideways);
  sideways *= Math.exp(-GRIP.hold * dt);
  const regained = (slideBefore - Math.abs(sideways)) * GRIP.keptSpeed;
  if (along > 1) along = Math.max(along, Math.min(CAR.topSpeed, along + regained)); // a slide never adds past top speed

  car.vx = along * sin + sideways * cos;
  car.vz = along * cos - sideways * sin;
}

/** 0 = no boost earned yet, 1 = small, 2 = big. */
export const driftLevel = (car) => DRIFT.levels.filter((level) => car.driftTime >= level.after).length;

function endDrift(car, isRewarded) {
  const level = driftLevel(car);
  if (isRewarded && level > 0) car.boostTime = Math.max(car.boostTime, DRIFT.levels[level - 1].boost);
  car.driftSide = 0;
  car.driftTime = 0;
}

function updateDrift(car, controls) {
  const speed = Math.hypot(car.vx, car.vz);
  if (car.driftSide !== 0) {
    if (!controls.isDrifting || controls.throttle < 0 || speed < DRIFT.endsBelow) endDrift(car, controls.throttle >= 0);
  } else if (controls.isDrifting && controls.steer !== 0 && forwardSpeed(car) > DRIFT.startsFrom) {
    car.driftSide = Math.sign(controls.steer);
  }
}

/**
 * A drift is steered, not simulated: the car travels round a bend with its nose turned in by a set angle.
 * Steering into the bend tightens both, steering out opens them, so the player holds the line they want.
 */
function driveInDrift(car, controls, dt) {
  const side = car.driftSide;
  const into = car.steer * side; // 1 = into the bend, -1 = out of it
  let speed = Math.hypot(car.vx, car.vz);
  const heading = Math.atan2(car.vx, car.vz);
  const slip = wrapAngle(car.yaw - heading);

  const nextHeading = heading + side * (DRIFT.turn + DRIFT.turnReach * into) * dt;
  const wantedSlip = side * (DRIFT.slip + DRIFT.slipReach * into);
  const nextSlip = slip + (wantedSlip - slip) * approach(DRIFT.response, dt);
  car.turnRate = wrapAngle(nextHeading + nextSlip - car.yaw) / dt;

  const wantedSpeed = controls.throttle > 0 ? DRIFT.speed : 0;
  speed += (wantedSpeed - speed) * approach(controls.throttle > 0 ? 1.2 : 0.5, dt);
  car.vx = Math.sin(nextHeading) * speed;
  car.vz = Math.cos(nextHeading) * speed;
  car.driftTime += dt;
}

/** Takes the wall's share out of the car's speed and sends the rest on along the wall. */
function slideAlong(car, wall, closing) {
  const before = Math.hypot(car.vx, car.vz);
  car.vx += wall.x * closing;
  car.vz += wall.z * closing;
  const along = Math.hypot(car.vx, car.vz);
  const gain = (along + (before - along) * GLANCE.keeps) / along;
  car.vx *= gain;
  car.vz *= gain;
  if (car.driftSide !== 0) return; // a drift turns the nose itself
  const heading = Math.atan2(car.vx, car.vz) + (forwardSpeed(car) < 0 ? Math.PI : 0);
  car.yaw += wrapAngle(heading - car.yaw) * GLANCE.follow;
}

/** Throws the car back from a wall it ran straight into. */
function bounceOff(car, wall, closing) {
  if (closing > WALL.endsDrift) endDrift(car, false);
  const push = closing * (1 + (closing > WALL.softHit ? WALL.bounce : 0));
  const kept = 1 - Math.min(WALL.maxRub, closing * WALL.rub);
  car.vx = (car.vx + wall.x * push) * kept;
  car.vz = (car.vz + wall.z * push) * kept;
}

/** Pushes the car out of whatever it ran into, bounces it off or lets it slide on, and turns it along the wall. */
function hitWalls(car, arena) {
  for (const axle of [CAR.axle, -CAR.axle]) {
    const armX = Math.sin(car.yaw) * axle;
    const armZ = Math.cos(car.yaw) * axle;
    const circle = { x: car.x + armX, y: car.y, z: car.z + armZ, radius: CAR.radius, height: CAR.height, stepUp: STEP_UP };
    for (const wall of findBlockers(arena, circle)) {
      car.x += wall.x * wall.depth;
      car.z += wall.z * wall.depth;
      const lever = armZ * wall.x - armX * wall.z;
      car.yaw += lever * wall.depth * WALL.align;
      const closing = -(car.vx * wall.x + car.vz * wall.z);
      if (closing <= 0) continue;
      const isGlancing = closing < Math.hypot(car.vx, car.vz) * GLANCE.slant;
      if (!car.hit || closing > car.hit.strength) {
        car.hit = {
          strength: closing, isGlancing, normalX: wall.x, normalZ: wall.z,
          x: circle.x - wall.x * CAR.radius, y: car.y + 0.6, z: circle.z - wall.z * CAR.radius,
        };
      }
      if (isGlancing) slideAlong(car, wall, closing);
      else bounceOff(car, wall, closing);
      car.spin += lever * closing * WALL.spin;
    }
  }
}

function moveUpAndDown(car, arena, groundBefore, dt) {
  const wasGrounded = car.isGrounded;
  car.vy -= GRAVITY * dt;
  car.y += car.vy * dt;
  const ground = groundHeightAt(arena, car.x, car.z, Math.max(car.y, groundBefore) + STEP_UP);
  const isFollowingDip = wasGrounded && car.y - ground < STICK && car.vy < 1;
  car.isGrounded = car.y <= ground || isFollowingDip;
  if (!car.isGrounded) return;
  if (!wasGrounded) car.landing = -car.vy;
  car.y = ground;
  // the climb rate carries on into the air at a ramp's end; it can't be steeper than the car is fast
  const climb = wasGrounded ? (ground - groundBefore) / dt : 0;
  car.vy = clamp(climb, Math.hypot(car.vx, car.vz) * 0.4);
}

function tiltCar(car, arena, dt) {
  let pitch;
  let roll = 0;
  if (car.isGrounded) {
    const sin = Math.sin(car.yaw);
    const cos = Math.cos(car.yaw);
    const heightAt = (ahead, left) =>
      groundHeightAt(arena, car.x + sin * ahead + cos * left, car.z + cos * ahead - sin * left, car.y + 0.6);
    pitch = Math.atan2(heightAt(-1.2, 0) - heightAt(1.2, 0), 2.4);
    roll = Math.atan2(heightAt(0, 0.9) - heightAt(0, -0.9), 1.8);
  } else {
    pitch = Math.atan2(-car.vy, Math.max(8, Math.hypot(car.vx, car.vz)));
  }
  car.pitch += (clamp(pitch, MAX_TILT) - car.pitch) * approach(TILT_RATE, dt);
  car.roll += (clamp(roll, MAX_TILT) - car.roll) * approach(TILT_RATE, dt);
}

/** One fixed step. controls: { throttle: -1..1, steer: -1..1 (left is +), isDrifting: the drift key }. */
export function stepCar(car, controls, arena, dt) {
  const groundBefore = car.y;
  car.steer += (controls.steer - car.steer) * approach(14, dt);
  car.hit = null;
  car.landing = 0;
  car.boostTime = Math.max(0, car.boostTime - dt);
  if (car.isGrounded) {
    updateDrift(car, controls);
    if (car.driftSide !== 0) driveInDrift(car, controls, dt);
    else driveOnGrip(car, controls, dt);
  } else if (car.driftSide !== 0) {
    endDrift(car, true); // drifting off a ramp keeps what it earned
  }

  car.spin *= Math.exp(-SPIN_FADE * dt);
  car.yaw += (car.turnRate + car.spin) * dt;
  const moves = Math.max(1, Math.ceil((Math.hypot(car.vx, car.vz) * dt) / LONGEST_MOVE));
  for (let i = 0; i < moves; i++) {
    car.x += (car.vx * dt) / moves;
    car.z += (car.vz * dt) / moves;
    hitWalls(car, arena);
  }
  moveUpAndDown(car, arena, groundBefore, dt);
  tiltCar(car, arena, dt);
}

/** Throws the car: push is the speed added (m/s, y is up), spin in rad/s. It can't grip until it lands. */
export function knockCar(car, push, spin) {
  endDrift(car, false);
  car.boostTime = 0;
  car.vx += push.x;
  car.vz += push.z;
  car.vy = Math.max(car.vy, push.y);
  car.spin += spin;
  car.isGrounded = false;
}

/** The middles of the two circles the body is made of. */
export const bodyCircles = (car) => [CAR.axle, -CAR.axle].map((axle) => ({
  x: car.x + Math.sin(car.yaw) * axle, z: car.z + Math.cos(car.yaw) * axle,
}));

/** Puts the car back on the start spot nearest to where it is now, standing still. */
export function resetCar(car, arena) {
  const distanceTo = (start) => Math.hypot(start.x - car.x, start.z - car.z);
  const nearest = arena.starts.reduce((best, start) => (distanceTo(start) < distanceTo(best) ? start : best));
  Object.assign(car, createCar(nearest));
}
