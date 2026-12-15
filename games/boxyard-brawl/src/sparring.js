// A stand-in until the bots come in step 4: a parked car that throws at the player now and then, so that being
// hit, healing and getting wrecked can be tried out.
import { clearShare } from './collisions.js';
import { isSheltered, isWrecked } from './fighter.js';

const EVERY = 3.5; // seconds
const RANGE = 38; // metres
const ERROR = 1.5; // metres it aims wide at most
const THROWS = ['tyre', 'barrel'];
const wide = () => (Math.random() - 0.5) * 2 * ERROR;

/** Returns a function that gives the car's controls for each step. */
export function createSparring(arena, fighter, target) {
  let waits = EVERY;
  let count = 0;
  return (dt) => {
    waits -= dt;
    const { car } = fighter;
    const isReady = waits <= 0 && !isWrecked(fighter) && !isWrecked(target) && !isSheltered(target)
      && Math.hypot(target.car.x - car.x, target.car.z - car.z) < RANGE
      && clearShare(arena, { ...car, y: car.y + 1 }, { ...target.car, y: target.car.y + 1 }, 0) === 1;
    if (!isReady) return undefined;
    waits = EVERY;
    fighter.items = [THROWS[count++ % THROWS.length], null];
    return { throttle: 0, steer: 0, isDrifting: false, isUsing: true, aim: { x: target.car.x + wide(), z: target.car.z + wide() } };
  };
}
