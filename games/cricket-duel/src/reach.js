// Where the hand lets the ball go and where a bat can meet it, without the figures: the page, the server and the checks need the very same
// numbers, or the same ball would end differently for each. No drawing here.
import { BATS, HANDS } from './reach-table.js';

export const OVERSTEPS = 0.32; // metres the bowler's foot is too far on a no-ball
const BLADE = [0.28, 0.74]; // from between the hands to the ends of the part of the bat that can hit, in metres
const FARTHEST_STEP = 0.3; // the batter moves sideways to the ball by this much at most

/** The bowler's move for a style (art/moves.py). */
export const moveOfStyle = (style) => (style === 'offSpin' || style === 'legSpin' ? 'BowlSpin' : 'Bowl');

/** Where a ball of this kind leaves his hand. */
export function releaseOf({ style, isNoBall = false }) {
  const [x, y, z] = HANDS[moveOfStyle(style)];
  return { x, y, z: z - (isNoBall ? OVERSTEPS : 0) };
}

/** Where bat and ball can meet in this move: the part of the blade nearest to the ball, and the step sideways that it takes. */
export function meet(move, path) {
  const { hands, down } = BATS[move];
  let best = null;
  for (let i = 0; BLADE[0] + i * 0.02 <= BLADE[1]; i++) {
    const [px, py, pz] = hands.map((value, axis) => value + down[axis] * (BLADE[0] + i * 0.02));
    const at = path.timeAt(pz);
    const ball = path.at(at);
    const [x, y] = [ball.x - px, ball.y - py];
    const miss = x * x * 0.4 + y * y;
    if (best && miss >= best.miss) continue;
    const step = Math.min(FARTHEST_STEP, Math.max(-FARTHEST_STEP, x));
    best = { miss, at, place: { x: px + step, y: py, z: pz }, step };
  }
  return best;
}
