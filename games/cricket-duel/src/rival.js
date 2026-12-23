// The computer as an opponent: it bowls, and it bats. It is told only what a person in its place could know: the over, the field, the score
// and the balls that are already over, never what the player has picked. No drawing here.
import { wrongsOf } from './batting.js';
import { LENGTHS, LINES, MOVES, STYLES } from './bowling.js';
import { BOUNDARY, MIDDLE } from './field.js';
import { FIELDS, KEEPER, fieldersFor } from './fields.js';
import { needOf } from './match.js';
import { MIDDLE_OF_METER } from './meter.js';
import { BALLS_IN_OVER, canBowl } from './over.js';
import { SHOTS } from './shots.js';

/** timing: seconds it presses wrong, seldom more than twice that; feet: how often it picks the right foot; meter: how far from the middle it
 *  stops the meter; tricks: how often it swings, turns or changes its pace; sense: how much it acts on what it has seen (0 = not at all);
 *  boldness: below 1 it blocks more and seldom hits in the air, so that a weak batter makes few runs instead of being out at once.
 *  The numbers come from scripts/check-rival.js, which plays whole matches. */
export const LEVELS = {
  easy: { name: 'Easy', hint: 'Blocks a lot, bowls straight', timing: 0.1, feet: 0.6, meter: 0.21, tricks: 0.25, sense: 0, boldness: 0.15 },
  medium: { name: 'Medium', hint: 'An even match', timing: 0.07, feet: 0.9, meter: 0.12, tricks: 0.6, sense: 1.6, boldness: 0.8 },
  hard: { name: 'Hard', hint: 'Learns how you play', timing: 0.038, feet: 0.98, meter: 0.07, tricks: 0.8, sense: 4, boldness: 0.6 },
};

const REMEMBERS = 12; // balls
const EXPECTS = 5; // so many balls its first guess is worth against what it has seen
const LINES_AT_FIRST = { outside: 0.3, off: 0.3, middle: 0.2, leg: 0.2 };
const LENGTHS_AT_FIRST = { yorker: 0.1, full: 0.32, good: 0.36, short: 0.22 };
const SHOTS_AT_FIRST = { Defence: 0.4, Drive: 1.4, Cut: 1, Pull: 1, Sweep: 0.6, Loft: 1 };
const WORTH = [1, 0.35, 0.08]; // of a shot with no, one, two or more things wrong for the ball
const TROUBLE = [0.3, 0.75, 1]; // for the batter, in the same way
const NARROW = 22; // degrees to the next fielder that count as a full gap

function pickBy(weights, random) {
  let left = random() * weights.reduce((sum, [, weight]) => sum + weight, 0);
  return (weights.find(([, weight]) => (left -= weight) < 0) ?? weights[0])[0];
}
/** About 0, seldom more than twice `size` away. */
const around = (size, random) => (random() + random() + random() - 1.5) * 2 * size;
const clamp = (value, least, most) => Math.min(most, Math.max(least, value));
const rightFoot = (length) => (length === 'short' ? 'back' : 'front');
const wrongs = (shot, ball) => Math.min(2, wrongsOf({ shot, foot: rightFoot(ball.length), ball }).length);

/** What it remembers of a ball that is over; the last ones only. */
export function remember(seen, { ball, result, isHit }) {
  const { style, line, length } = ball;
  return [...seen, { style, line, length, shot: result?.shot ?? null, foot: result?.foot ?? null, angle: isHit ? result.angle : null, isUp: isHit && result.lift > 15 }].slice(-REMEMBERS);
}

const cells = (style) => Object.keys(LINES).flatMap((line) => Object.keys(LENGTHS).map((length) => ({ style, line, length })));

/** How likely each ball is to come next: { ball, chance }. */
function ballsToExpect(over, seen) {
  return cells(over.style).filter((ball) => canBowl(over, ball)).map((ball) => ({
    ball, chance: EXPECTS * LINES_AT_FIRST[ball.line] * LENGTHS_AT_FIRST[ball.length] + seen.filter(({ line, length }) => line === ball.line && length === ball.length).length,
  }));
}

/** From 0.4 when a fielder stands in the way of a shot to 1 when nobody does. In the air only those at the rope count. */
function gapFor(shot, field, style) {
  const isUp = Boolean(shot.lift);
  const angles = fieldersFor(field, STYLES[style]).slice(0, KEEPER).filter(({ x, z }) => !isUp || Math.hypot(x, z - MIDDLE) > BOUNDARY * 0.7).map(({ x, z }) => (Math.atan2(x, z) * 180) / Math.PI);
  const nearest = Math.min(180, ...angles.map((angle) => Math.abs(angle - shot.angle)));
  return 0.4 + 0.6 * Math.min(1, nearest / NARROW);
}

/** How much it has to risk, 1 = as usual: more when the runs do not come fast enough or wickets are left over, less when few runs are needed. */
function daringOf(innings) {
  const left = Math.max(1, needOf(innings).balls);
  if (innings.target !== null) return clamp(needOf(innings).runs / left, 0.3, 2.5);
  return clamp(((innings.overs - innings.wickets) * BALLS_IN_OVER) / left, 0.4, 2);
}

/** It bats: the shot before the ball, the foot when it sees the length, and the seconds it presses too early or too late. */
export function pickShot({ level, over, field, innings, seen, random }) {
  const { timing, feet, sense, boldness } = LEVELS[level];
  const expected = ballsToExpect(over, seen);
  const daring = daringOf(innings) * boldness;
  const wish = { Defence: 0.3 / daring, Loft: 0.9 * daring };
  const weights = SHOTS.map((shot) => {
    const suits = expected.reduce((sum, { ball, chance }) => sum + chance * WORTH[wrongs(shot, ball)], 0) / expected.reduce((sum, { chance }) => sum + chance, 0);
    return [shot, (suits * gapFor(shot, field, over.style)) ** sense * (wish[shot.name] ?? 1)];
  });
  const [shot, seesIt, offset] = [pickBy(weights, random), random() < feet, around(timing, random)];
  return { shot, offset, footFor: (length) => (seesIt ? rightFoot(length) : rightFoot(length) === 'front' ? 'back' : 'front') };
}

/** How often he has gone the wrong way with his feet when the ball was short, or when it was not. */
function wrongFeet(seen, isShort) {
  const such = seen.filter(({ foot, length }) => foot && (length === 'short') === isShort);
  return such.filter(({ foot, length }) => foot !== rightFoot(length)).length / Math.max(3, such.length);
}

/** It bowls: { picks, meter }. Sense sends the ball where the shots he likes do not work. */
export function pickBall({ level, over, seen, random }) {
  const { meter, tricks, sense } = LEVELS[level];
  const { style } = over;
  const likes = SHOTS.map((shot) => ({ shot, often: SHOTS_AT_FIRST[shot.name] * 0.5 + seen.filter((one) => one.shot === shot).length }));
  const all = likes.reduce((sum, { often }) => sum + often, 0);
  const weights = cells(style).filter((ball) => canBowl(over, ball)).map((ball) => {
    const trouble = likes.reduce((sum, { shot, often }) => sum + often * TROUBLE[wrongs(shot, ball)], 0) / all + wrongFeet(seen, ball.length === 'short') * 0.5;
    const isAgain = over.last?.line === ball.line && over.last.length === ball.length;
    return [ball, LINES_AT_FIRST[ball.line] * LENGTHS_AT_FIRST[ball.length] * trouble ** sense * (isAgain ? 0.4 : 1)];
  });
  const { line, length } = pickBy(weights, random);
  const { moves } = STYLES[style];
  const plain = moves.filter((move) => !MOVES[move].hides);
  const tricky = moves.filter((move) => MOVES[move].hides);
  const from = plain.length && random() >= tricks ? plain : tricky;
  return {
    picks: { style, line, length, move: from[Math.floor(random() * from.length)], speed: pickBy([['normal', 1], ['slower', tricks * 0.5], ['quicker', tricks * 0.5]], random) },
    meter: clamp(MIDDLE_OF_METER + around(meter, random), 0, 1),
  };
}

/** Before an over it bowls: { style, field }. last: the style of the over before. Sense puts the fielders where he hits. */
export function pickOver({ level, last, seen, random }) {
  const { sense } = LEVELS[level];
  const styles = Object.keys(STYLES).filter((style) => style !== last);
  const hits = seen.filter(({ angle }) => angle !== null);
  const share = (is) => (1 + hits.filter(is).length) / (2 + hits.length); // a half before he has hit anything
  const [off, up] = [share(({ angle }) => angle < 0), hits.filter(({ isUp }) => isUp).length / Math.max(3, hits.length)];
  const wish = { attacking: 1 - up * 0.7, balanced: 1.1, defensive: 0.5 + up, offSide: 0.3 + off, legSide: 1.3 - off };
  return { style: styles[Math.floor(random() * styles.length)], field: pickBy(Object.keys(FIELDS).map((field) => [field, wish[field] ** sense]), random) };
}
