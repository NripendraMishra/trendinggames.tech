// The computer ghost of 2 Player mode (design Q2: offered when nobody else is waiting): what it bowls and how it
// bats. Plain logic, no DOM. random = a () => [0, 1) function.
import { createBall, TRICK_NAMES, LENGTH_NAMES } from './duel.js';
import { step, timesOf, WAIT_TIME, RUNUP_TIME } from './sim.js';

// about as good as a casual player (check-duel's casual batter wins about half the duels against it: npm run
// check-ghost): its timing spread in seconds, and how often a trick fools it into a wild swing (from a sweep, 2026-12-11)
const SPREAD = 0.08;
const FOOLED = 0.15;
const WILD = 0.25;

/** A random ghost and length. */
export function botChoice(random) {
  return {
    trick: TRICK_NAMES[Math.floor(random() * TRICK_NAMES.length)],
    length: LENGTH_NAMES[Math.floor(random() * LENGTH_NAMES.length)],
  };
}

/**
 * The ghost's swing at a ball: { code, after }. code = the swing as a page would send it (the flight second the bat
 * reaches the ball); after = seconds from the 'ball' message to the moment its tap would come, when it sends it.
 */
export function botSwing(seed, choice, over, random) {
  const ball = createBall(seed, choice, over);
  while (!ball.delivery) step(ball); // the delivery is made when the run-up starts
  const spread = random() < FOOLED ? WILD : SPREAD;
  const code = Math.max(0.05, timesOf(ball.delivery).contact + gauss(random) * spread);
  return { code, after: WAIT_TIME + RUNUP_TIME + code };
}

function gauss(random) {
  return Math.sqrt(-2 * Math.log(random() + 1e-12)) * Math.cos(2 * Math.PI * random());
}
