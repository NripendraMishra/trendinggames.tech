// The rules of bowling: what the bowler can pick, and the ball that comes of it. No drawing here: the page, the server and the
// checks can all run it. Tables: docs/CRICKET_2P_DESIGN.md, section 4.
import { delivery } from './ball-path.js';
import { BALL_RADIUS, NEAR_STUMPS } from './field.js';
import { MIDDLE_OF_METER, RED_FROM, greenOf } from './meter.js';

/** time: seconds from the hand to the stumps, slower than real cricket so that the batter can choose. bend: metres of swing in the
 *  air; turn: metres it moves sideways after it lands. */
export const STYLES = {
  fast: { name: 'Fast', time: 0.9, bend: 0.16, turn: 0.06, moves: ['straight', 'inSwing', 'outSwing'] },
  medium: { name: 'Medium pace', time: 1.05, bend: 0.26, turn: 0.1, moves: ['straight', 'inSwing', 'outSwing'] },
  offSpin: { name: 'Off-spin', time: 1.36, bend: 0.06, turn: 0.3, isSpin: true, moves: ['offBreak', 'armBall'] },
  legSpin: { name: 'Leg-spin', time: 1.36, bend: 0.06, turn: 0.3, isSpin: true, moves: ['legBreak', 'googly'] },
};
/** bend, turn: how much of its style's it takes; turn above 0 goes to the leg side, bend above 0 bulges that way before it comes back.
 *  hides: how much of the batter's timing window it takes away. */
export const MOVES = {
  straight: { name: 'Straight', bend: 0, turn: 0, hides: 0 },
  inSwing: { name: 'In-swing', bend: -1, turn: 1, hides: 0.1 },
  outSwing: { name: 'Out-swing', bend: 1, turn: -1, hides: 0.1 },
  offBreak: { name: 'Off-break', bend: 1, turn: 1, hides: 0.1 },
  armBall: { name: 'Arm ball', bend: 1, turn: -0.12, hides: 0 },
  legBreak: { name: 'Leg-break', bend: -1, turn: -1, hides: 0.1 },
  googly: { name: 'Googly', bend: -1, turn: 0.8, hides: 0.1 },
};
/** time: times its style's; moves: how much more or less it swings and turns. */
export const SPEEDS = {
  slower: { name: 'Slower', time: 1.14, moves: 1.3 },
  normal: { name: 'Normal', time: 1, moves: 1 },
  quicker: { name: 'Quicker', time: 0.88, moves: 0.8 },
};
/** x: where it passes the stumps; upTo: a ball that strays is still of this line up to there. */
export const LINES = {
  outside: { name: 'outside off', x: -0.44, upTo: -0.25 },
  off: { name: 'off stump', x: -0.1, upTo: -0.05 },
  middle: { name: 'middle stump', x: 0, upTo: 0.05 },
  leg: { name: 'leg stump', x: 0.1, upTo: Infinity },
};
/** z: where it lands, metres in front of the crease; height: how high it passes the stumps; upTo: as for the lines. */
export const LENGTHS = {
  yorker: { name: 'yorker', z: 0.45, height: 0.14, upTo: 1.4 },
  full: { name: 'full', z: 2.7, height: 0.42, upTo: 3.85 },
  good: { name: 'good length', z: 5, height: 0.6, upTo: 6.7 },
  short: { name: 'short', z: 8.4, height: 1.08, upTo: Infinity },
};
const WIDE_OFF = -0.7; // a ball that passes the stumps farther out than this is a wide
const WIDE_LEG = 0.42;
const FIRST_LANDING = 0.3; // metres in front of the crease; nearer than that it would not land at all
const LAST_LANDING = 10.2;

const kindOf = (kinds, value) => Object.keys(kinds).find((key) => value <= kinds[key].upTo);

function heightFrom(z) {
  const known = Object.values(LENGTHS);
  const next = known.findIndex((length) => z <= length.z);
  const i = next < 0 ? known.length - 1 : Math.max(1, next);
  const [a, b] = [known[i - 1], known[i]];
  return a.height + ((z - a.z) / (b.z - a.z)) * (b.height - a.height);
}

/** The ball that comes of the picks { style, line, length, move, speed } and the place where the meter was stopped. `line` and `length`
 *  of the result are what it really is, `aimed` what was meant. reading: how well the batter knows this ball (see over.js). */
export function makeDelivery({ picks, meter, reading = 0, random }) {
  const { style, line, length, move, speed } = picks;
  const off = Math.abs(meter - MIDDLE_OF_METER);
  const green = greenOf(picks);
  const isNoBall = off >= RED_FROM;
  const stray = off <= green ? 0 : Math.min(1, 0.15 + (0.85 * (off - green)) / (RED_FROM - green));
  // always the same number of throws, so that the same seed gives the same ball everywhere
  const [side, far] = [random() < 0.5 ? -1 : 1, random() < 0.5 ? -1 : 1];
  const x = LINES[line].x + side * stray * 0.4;
  const z = Math.min(LAST_LANDING, Math.max(FIRST_LANDING, LENGTHS[length].z + far * stray * 2));
  return {
    style, move, speed, x, z, isNoBall,
    height: heightFrom(z),
    line: stray ? kindOf(LINES, x) : line,
    length: stray ? kindOf(LENGTHS, z) : length,
    aimed: { line, length },
    isStray: stray > 0,
    isWide: !isNoBall && (x < WIDE_OFF || x > WIDE_LEG),
    reading,
    window: (1 + reading) * (1 - MOVES[move].hides * SPEEDS[speed].moves),
  };
}

/** The path of a ball made by makeDelivery. */
export function pathOf({ style, move, speed, x, z, height }, release) {
  const { time, bend, turn } = STYLES[style];
  const amount = SPEEDS[speed].moves;
  const share = Math.min(1, z / 5); // a ball that lands at his feet has no room to turn
  return delivery({
    release,
    bounce: { x: x - turn * MOVES[move].turn * amount * share, y: BALL_RADIUS, z },
    through: { x, y: height, z: NEAR_STUMPS },
    time: time * SPEEDS[speed].time,
    swing: bend * MOVES[move].bend * amount,
  });
}
