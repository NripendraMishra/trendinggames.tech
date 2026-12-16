// One step of a match as a page guesses it while the server's word is still on its way. Everything moves by the real
// rules; what costs health or earns points is left to the server.
import { stepCar } from './car.js';
import { bumpCars } from './contacts.js';
import { isWrecked, stepFighter } from './fighter.js';
import { stepFlight } from './flight.js';
import { awayFrom, endDash, hasCrashed, isCrash, isHelpless } from './helpless.js';
import { isTouching } from './hits.js';
import { isFighting, MATCH } from './match.js';
import { IDLE, normalOf, slideWreck } from './world.js';

const STILL_WRECKED = 0.001; // seconds: the server says when the new car comes

function predictCar(fighter, controls, arena, dt) {
  if (isWrecked(fighter)) {
    slideWreck(fighter.car, arena, dt);
    fighter.wreckTime = Math.max(STILL_WRECKED, fighter.wreckTime - dt);
    return;
  }
  stepFighter(fighter, arena, dt);
  stepCar(fighter.car, isHelpless(fighter) ? IDLE : controls, arena, dt);
  if (hasCrashed(fighter)) endDash(fighter, normalOf(fighter.car.hit));
}

function predictBump(one, other) {
  const strength = bumpCars(one.car, other.car);
  if (isCrash(one, strength)) endDash(one, awayFrom(other.car, one.car));
  if (isCrash(other, strength)) endDash(other, awayFrom(one.car, other.car));
}

/** Takes a thrown thing out of sight where it hits something; the server says what it did. */
function predictThrown(world, dt) {
  for (const thrown of world.thrown) {
    thrown.before = { x: thrown.x, y: thrown.y, z: thrown.z };
    stepFlight(thrown, world.arena, dt);
    if (world.fighters.some((fighter) => fighter !== thrown.owner && isTouching(thrown, fighter.car))) thrown.isDone = true;
  }
  world.thrown = world.thrown.filter(({ isDone }) => !isDone);
}

function predictClock(match, dt) {
  const isCountingUp = match.phase === 'sudden' || match.phase === 'over';
  match.time = isCountingUp ? match.time + dt : Math.max(0, match.time - dt);
  if (match.phase === 'countdown' && match.time === 0) Object.assign(match, { phase: 'running', time: MATCH.length });
}

/** controls: for each fighter. */
export function predictStep(match, controls, dt) {
  const { world } = match;
  const { arena, fighters, boxes } = world;
  fighters.forEach((fighter, i) => predictCar(fighter, isFighting(match) ? controls[i] ?? IDLE : IDLE, arena, dt));
  fighters.forEach((one, i) => { for (const other of fighters.slice(i + 1)) predictBump(one, other); });
  for (const box of boxes) box.waits = Math.max(0, box.waits - dt);
  predictThrown(world, dt);
  predictClock(match, dt);
}
