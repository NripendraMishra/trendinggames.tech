// What takes the wheel out of a driver's hands: lying on the roof after a flip rocket, and the mad dash into a
// container that a turbo rocket starts. Afterwards a car is left in peace for a while, or rockets could keep it so.
import { CAR, knockCar } from './car.js';
import { clearShare } from './collisions.js';

const FLIP = { air: 0.8, lies: 1.5, rights: 0.4, turns: 1.5 }; // seconds; whole turns in the air, so it ends on its roof
const FLIP_TIME = FLIP.air + FLIP.lies + FLIP.rights;
const ROOF_DRAG = 2.5; // per second
const DASH = { speed: CAR.topSpeed * 3, push: 190, turn: 7, longest: 1.6 }; // m/s, m/s², rad/s, seconds
const DASH_ENDS = { from: 10, back: 7, lift: 5, spin: 5 }; // m/s of impact, then how the car comes off the wall
// which way to dash: what is nearly ahead and not too near, or there is nothing to see
const WAYS = { spread: 1.4, step: 0.2, sees: 90, least: 20, angleCost: 22, tooNearCost: 4 }; // radians, metres
const PEACE = 3; // seconds

const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

export const isHelpless = (fighter) => fighter.flipTime > 0 || Boolean(fighter.dash);

/** Can a rocket do more to this car than hurt it? */
export const canUpset = (fighter) => fighter.peaceTime <= 0;

/** To be called for everything that robs a driver of the wheel. time: seconds it lasts. */
export function upset(fighter, time) {
  Object.assign(fighter, { pull: null, flipTime: 0, dash: null, peaceTime: time + PEACE });
}

export function startFlip(fighter) {
  upset(fighter, FLIP_TIME);
  fighter.flipTime = FLIP_TIME;
}

/** Radians the car is rolled over, from the seconds its flip still has to go. */
export function flipAngle(timeLeft) {
  if (timeLeft <= 0) return 0;
  const onRoof = FLIP.turns * Math.PI * 2;
  const age = FLIP_TIME - timeLeft;
  if (age < FLIP.air) return onRoof * Math.sin(((age / FLIP.air) * Math.PI) / 2);
  const righted = Math.max(0, 1 - timeLeft / FLIP.rights);
  return onRoof + Math.PI * righted * righted * (3 - 2 * righted);
}

/** The yaw in which a car finds something to crash into soonest, without having to turn round for it. */
function findCrashWay(arena, car) {
  let best = car.yaw;
  let least = Infinity;
  for (let off = -WAYS.spread; off <= WAYS.spread + 1e-6; off += WAYS.step) {
    const yaw = car.yaw + off;
    const from = { x: car.x, y: car.y + 0.8, z: car.z };
    const to = { x: car.x + Math.sin(yaw) * WAYS.sees, y: 0.8, z: car.z + Math.cos(yaw) * WAYS.sees };
    const distance = WAYS.sees * clearShare(arena, from, to, 0);
    const cost = distance + Math.abs(off) * WAYS.angleCost + Math.max(0, WAYS.least - distance) * WAYS.tooNearCost;
    if (cost >= least) continue;
    least = cost;
    best = yaw;
  }
  return best;
}

/** by: the fighter whose rocket it was. */
export function startDash(fighter, by, arena) {
  upset(fighter, DASH.longest);
  fighter.dash = { by, time: DASH.longest, yaw: findCrashWay(arena, fighter.car) };
}

/** Has the dash just run into something hard enough to end it? */
export const hasCrashed = ({ dash, car }) => Boolean(dash) && car.hit?.strength > DASH_ENDS.from;
export const isCrash = ({ dash }, strength) => Boolean(dash) && strength > DASH_ENDS.from; // the same, into a car

/** (x, z), one metre long, from the other car to this one. */
export function awayFrom(other, car) {
  const distance = Math.hypot(car.x - other.x, car.z - other.z) || 1;
  return { x: (car.x - other.x) / distance, z: (car.z - other.z) / distance };
}

/** Throws the car back from what it crashed into, and gives its driver the wheel again. */
export function endDash(fighter, normal) {
  const { car } = fighter;
  fighter.dash = null;
  Object.assign(car, { vx: 0, vy: 0, vz: 0 });
  knockCar(car, { x: normal.x * DASH_ENDS.back, y: DASH_ENDS.lift, z: normal.z * DASH_ENDS.back }, DASH_ENDS.spin);
}

function stepDash(fighter, dt) {
  const { car, dash } = fighter;
  dash.time -= dt;
  if (dash.time <= 0) {
    fighter.dash = null;
    return;
  }
  const speed = Math.min(DASH.speed, Math.hypot(car.vx, car.vz) + DASH.push * dt);
  const turn = wrapAngle(dash.yaw - car.yaw);
  car.yaw += Math.sign(turn) * Math.min(Math.abs(turn), DASH.turn * dt);
  Object.assign(car, { vx: Math.sin(car.yaw) * speed, vz: Math.cos(car.yaw) * speed, vy: Math.min(0, car.vy) });
}

function stepFlip(fighter, dt) {
  const { car } = fighter;
  fighter.flipTime = Math.max(0, fighter.flipTime - dt);
  if (fighter.pull || fighter.flipTime > FLIP.lies + FLIP.rights) return;
  const kept = Math.exp(-ROOF_DRAG * dt);
  car.vx *= kept;
  car.vz *= kept;
}

/** Before the car's own step. Its wheels have no grip for as long as this goes on. */
export function stepHelpless(fighter, dt) {
  fighter.peaceTime = Math.max(0, fighter.peaceTime - dt);
  if (!isHelpless(fighter)) return;
  Object.assign(fighter.car, { turnRate: 0, boostTime: 0, isGrounded: false });
  if (fighter.dash) stepDash(fighter, dt);
  else stepFlip(fighter, dt);
}
