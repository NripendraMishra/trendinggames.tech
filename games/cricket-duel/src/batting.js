// The rules of batting: what a shot, a foot and a press at a certain moment do to a ball. No drawing here: the page, the
// server and the checks can all run it. Tables: docs/CRICKET_2P_DESIGN.md, section 3.
import { groundShot, liftedShot } from './ball-path.js';
import { LINES, STYLES } from './bowling.js';
import { NEAR_STUMPS, STUMP_HEIGHT, WICKET_WIDTH } from './field.js';

export const LEAD = 0.28; // seconds from a perfect press to the ball at the crease: the time his swing needs
const PERFECT = 0.05;
const GOOD = 0.1;
export const POOR = 0.16;
const WINDOW = [1, 0.7, 0.4]; // of those times is left with no, one, two or more things wrong
const POWER = [1, 0.6, 0.3];
const TIMING_POWER = { perfect: 1, good: 0.84, poor: 0.5 };
const EDGE = { perfect: [0, 0.05, 0.2], good: [0, 0.2, 0.45], poor: [0.35, 0.6, 0.85] }; // how often it takes the edge
const POPS_UP = { perfect: [0, 0, 0.3], good: [0, 0.3, 0.5], poor: [0.35, 0.5, 0.6] }; // how often a shot along the ground goes up
const TURN = 34; // degrees the ball goes more to the leg side at the earliest press, to the off side at the latest

/** What was wrong with the choice for this ball: some of 'foot', 'length', 'line', 'pace'. */
export function wrongsOf({ shot, foot, ball }) {
  const wrongs = [];
  if (foot !== (ball.length === 'short' ? 'back' : 'front')) wrongs.push('foot');
  if (!shot.lengths.includes(ball.length)) wrongs.push('length');
  if (!shot.lines.includes(ball.line)) wrongs.push('line');
  if (shot.onlySpin && !STYLES[ball.style].isSpin) wrongs.push('pace');
  return wrongs;
}

/** ball: as made by makeDelivery. offset: seconds from the perfect moment, below 0 = early. Returns { kind: 'hit' | 'edge' | 'miss', timing, wrongs, angle, speed, lift }. */
export function judge({ shot, foot, ball, offset, random }) {
  const wrongs = wrongsOf({ shot, foot, ball });
  const wrong = Math.min(wrongs.length, 2);
  const off = Math.abs(offset) / WINDOW[wrong] / ball.window;
  if (off > POOR || ball.isWide) return { kind: 'miss', timing: offset < 0 ? 'early' : 'late', wrongs };
  const timing = off <= PERFECT ? 'perfect' : off <= GOOD ? 'good' : 'poor';
  const isDefence = shot.name === 'Defence';
  const isSafe = isDefence && !wrongs.includes('foot');
  // always the same number of throws, so that the same seed gives the same ball everywhere
  const [edge, up, aim, pace, height] = [random(), random(), random(), random(), random()];
  if (!isSafe && edge < EDGE[timing][wrong]) {
    const isInside = offset < 0; // early closes the face
    return { kind: 'edge', timing, wrongs, angle: isInside ? 118 + aim * 30 : -(140 + aim * 38), speed: 13 + pace * 9, lift: 3 + height * 17 };
  }
  const angle = shot.angle - (offset / POOR) * TURN + (aim - 0.5) * 8;
  if (isDefence) return { kind: 'hit', timing, wrongs, angle, speed: shot.speed * (0.7 + pace * 0.6), lift: 0 };
  const speed = shot.speed * POWER[wrong] * TIMING_POWER[timing] * (0.97 + pace * 0.06);
  let lift = shot.lift ?? 0;
  if (lift && timing === 'poor') lift += 14; // straight up, a catch
  if (!lift && shot.perfectLift && timing === 'perfect' && !wrong && up < 0.5) lift = shot.perfectLift;
  else if (!lift && up < POPS_UP[timing][wrong]) lift = 18 + height * 22;
  return { kind: 'hit', timing, wrongs, angle, speed, lift };
}

/** The ball's way off the bat. */
export function shotPath({ from, angle, speed, lift }) {
  return lift > 0.5 ? liftedShot({ from, angle, speed, lift }) : groundShot({ from, angle, speed });
}

// What stands in the way of a ball he does not hit: { x, z } of each shin and of his middle, as the moves in art/shots.py put
// them, with the batter standing at BATTER_X.
export const BATTER_X = 0.12;
const WAITING = { legs: [{ x: 0.19, z: 0.15 }, { x: 0.19, z: -0.17 }], middle: { x: 0.2, z: 0 } };
const BODY = {
  frontoff: { legs: [{ x: 0.04, z: 0.77 }, { x: 0.17, z: -0.06 }], middle: { x: 0.08, z: 0.45 } },
  frontleg: { legs: [{ x: 0.17, z: 0.75 }, { x: 0.17, z: -0.06 }], middle: { x: 0.12, z: 0.45 } },
  backoff: { legs: [{ x: 0.09, z: -0.29 }, { x: 0.12, z: -0.56 }], middle: { x: 0.1, z: -0.44 } },
  backleg: { legs: [{ x: 0.32, z: -0.2 }, { x: 0.13, z: -0.56 }], middle: { x: 0.12, z: -0.44 } },
};
const THIGH = 0.78; // up to here a ball is on the pads
const SHOULDER = 1.5;
const LEG_ROOM = 0.125; // half a pad and the ball
const BODY_ROOM = 0.2;

/** Where a ball that is not hit ends: { kind: 'bowled' | 'pads' | 'body' | 'past', at (seconds after release), place }. */
export function whatStopsIt({ path, shot, foot }) {
  const isClosed = shot?.name === 'Defence'; // both defences use the same move
  const { legs, middle } = foot ? BODY[foot + (isClosed ? 'off' : shot.side)] : WAITING;
  const meets = [...legs.map((leg) => ({ ...leg, kind: 'pads', room: LEG_ROOM, low: 0, high: THIGH })), { ...middle, kind: 'body', room: BODY_ROOM, low: THIGH, high: SHOULDER }];
  for (const { x, z, kind, room, low, high } of meets.sort((a, b) => b.z - a.z)) {
    const at = path.timeAt(z);
    const place = path.at(at);
    if (Math.abs(place.x - x) < room && place.y >= low && place.y < high) return { kind, at, place };
  }
  const at = path.timeAt(NEAR_STUMPS);
  const place = path.at(at);
  if (Math.abs(place.x) < WICKET_WIDTH / 2 + 0.03 && place.y < STUMP_HEIGHT + 0.03) return { kind: 'bowled', at, place };
  return { kind: 'past', at, place };
}

const FOOT_ADVICE = { short: 'short ball: back foot', yorker: 'yorker: front foot', full: 'full ball: front foot', good: 'good length: front foot' };

/** The wrong choices in words. */
export function adviceOf({ wrongs, shot, ball }) {
  const words = {
    foot: () => FOOT_ADVICE[ball.length],
    length: () => (ball.length === 'yorker' ? 'a yorker can only be defended' : ball.length === 'short' ? `too short for the ${shot.name.toLowerCase()}` : `not short enough for the ${shot.name.toLowerCase()}`),
    line: () => `wrong line for this shot: ${LINES[ball.line].name}`,
    pace: () => 'sweep only against spin',
  };
  return wrongs.map((wrong) => words[wrong]());
}
