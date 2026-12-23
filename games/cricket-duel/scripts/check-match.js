// Plays thousands of innings with batters and bowlers of every skill on every field: node scripts/check-match.js
import assert from 'node:assert/strict';
import { LINES, STYLES, makeDelivery, pathOf } from '../src/bowling.js';
import { BOUNDARY, MIDDLE } from '../src/field.js';
import { FIELDS, fieldersFor } from '../src/fields.js';
import { placeOf } from '../src/fielding.js';
import { afterDecision, isDone, newInnings, oversOf } from '../src/innings.js';
import { afterBall, canBowl, isOver, newOver } from '../src/over.js';
import { pickBall } from '../src/rival.js';
import { seededRandom } from '../src/random.js';
import { decide, lookAtLbw } from '../src/umpire.js';
import { BATTERS, batAs, one, playBall, release } from './bots.js';

const styles = Object.keys(STYLES);
/** A middling bowler. */
const middling = (over, random) => pickBall({ level: 'medium', over, seen: [], random });

// the fields keep the promises of the design note
for (const [field, { places }] of Object.entries(FIELDS)) {
  const men = fieldersFor(field, {});
  assert.equal(places.length, 9, field);
  assert.equal(new Set(places).size, 9, field);
  assert.ok(men.every(({ x, z }) => Math.hypot(x, z - MIDDLE) < BOUNDARY - 3), `${field}: someone stands outside`);
  assert.ok(men.slice(0, 9).filter(({ x, z }) => Math.hypot(x, z - MIDDLE) > 45).length <= 5, `${field}: too many at the rope`);
  assert.ok(men.slice(0, 9).filter(({ x }) => x > 0).length <= 5, `${field}: too many on the leg side`);
}

let looked = 0;
/** The ball never jumps, nobody runs faster than he can, and whoever takes it is there. */
function checkPlay(play, fielders) {
  if (looked++ % 40) return;
  let last = play.ballAt(0);
  for (let t = 0.01; t < play.endsAt; t += 0.01) {
    const p = play.ballAt(t);
    const handed = play.throws && Math.abs(t - play.throws.at) < 0.011; // up from the ground to the shoulder
    assert.ok(Number.isFinite(p.x + p.y + p.z) && p.y > 0, 'the ball is under the ground');
    assert.ok(handed || Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) < 0.5, `the ball jumps at ${t} of ${JSON.stringify({ ...play, errands: 0 })}`);
    last = p;
  }
  if (!play.take) return;
  const there = placeOf(play.errands[play.by], play.take.at);
  assert.ok(Math.hypot(there.x - play.take.place.x, there.z - play.take.place.z) < 1.4, `${fielders[play.by].name} takes a ball he is not at`);
}

/** What the batters made adds up to what the side made. */
function checkScores({ runs, balls, wickets, overs, scores }) {
  const sum = (key) => scores.reduce((all, score) => all + score[key], 0);
  assert.ok(sum('runs') <= runs && sum('balls') >= balls && 4 * sum('fours') + 6 * sum('sixes') <= sum('runs'));
  assert.equal(scores.filter(({ out }) => out).length, wickets);
  assert.equal(scores.length, 2 + Math.min(wickets, overs - 1));
}

function playInnings({ field, batter, count: many = 1500, seed = 11, overs = 2, picksFrom = middling }) {
  const random = seededRandom(seed);
  const sum = { runs: 0, wickets: 0, balls: 0, dot: 0, one: 0, two: 0, four: 0, six: 0, caught: 0, bowled: 0, lbw: 0, dropped: 0, extras: 0 };
  for (let i = 0; i < many; i++) {
    let innings = newInnings(overs);
    let over = newOver(styles[i % 4]);
    let n = i;
    while (!isDone(innings)) {
      if (isOver(over)) over = newOver(styles[++n % 4]);
      const { ball, decision, play, fielders } = playBall({ over, field, innings, ...picksFrom(over, random), bat: (coming) => batAs(batter, coming, random), random });
      if (play) checkPlay(play, fielders);
      innings = afterDecision(innings, { ball, decision });
      over = afterBall(over, ball);
      sum.balls++;
      if (decision.out) sum[decision.out]++;
      else sum[{ 0: 'dot', 1: 'one', 2: 'two', 3: 'two', 4: 'four', 6: 'six' }[decision.runs]]++;
      if (play?.drop) sum.dropped++;
      sum.extras += decision.extras;
    }
    assert.ok(innings.balls <= overs * 6 && innings.wickets <= overs);
    checkScores(innings);
    sum.runs += innings.runs;
    sum.wickets += innings.wickets;
  }
  const row = { 'runs in 2 overs': sum.runs / many, wickets: sum.wickets / many };
  for (const key of ['dot', 'one', 'two', 'four', 'six', 'caught', 'bowled', 'lbw', 'dropped', 'extras']) row[key] = (100 * sum[key]) / sum.balls;
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [key, Math.round(value * 10) / 10]));
}

const fields = {};
for (const [name, batter] of Object.entries(BATTERS)) for (const field of name === 'average' ? Object.keys(FIELDS) : ['balanced']) fields[`${name}, ${field}`] = playInnings({ field, batter, count: 300 });
console.table(fields);

// whatever a bowler sticks to, no plan and field may shut a good batter out
const only = (lines, lengths) => (over, random) => {
  const wanted = one(lengths, random);
  const { picks, meter } = middling(over, random);
  return { picks: { ...picks, line: one(lines, random), length: canBowl(over, { length: wanted }) ? wanted : 'good' }, meter };
};
const PLANS = {
  mixed: middling, 'outside off': only(['outside'], ['full', 'good', 'short']), 'at the legs': only(['middle', 'leg'], ['full', 'good', 'short']),
  'yorkers first': only(['off', 'middle', 'leg'], ['yorker']), 'short first': only(Object.keys(LINES), ['short']),
};
const plans = {};
for (const [plan, picksFrom] of Object.entries(PLANS)) {
  plans[plan] = {};
  for (const field of ['attacking', 'balanced', 'offSide']) plans[plan][field] = playInnings({ field, batter: BATTERS.expert, count: 150, picksFrom })['runs in 2 overs'];
}
console.table(plans);

const [expert, average, beginner] = ['expert', 'average', 'beginner'].map((name) => fields[`${name}, balanced`]);
const runs = 'runs in 2 overs';
assert.ok(expert[runs] > 18 && expert[runs] < 32, `an expert makes ${expert[runs]}`);
assert.ok(average[runs] > 8 && average[runs] < 16, `an average batter makes ${average[runs]}`);
assert.ok(beginner[runs] > 2 && beginner.wickets > average.wickets && average.wickets > expert.wickets, 'less skill, more wickets');
assert.ok(fields['average, attacking'].wickets >= average.wickets && fields['average, defensive'].four < average.four, 'the fields do what they say');
for (const [plan, row] of Object.entries(plans)) for (const [field, made] of Object.entries(row)) assert.ok(made > 10, `${plan} with ${field} holds an expert to ${made}`);

// the umpire
const straight = { style: 'fast', line: 'middle', length: 'good', move: 'straight', speed: 'normal' };
const make = (change, meter = 0.5) => makeDelivery({ picks: { ...straight, ...change }, meter, random: () => 0.9 });
const lbwOf = (change, x, hasShot = true) => lookAtLbw({ path: pathOf(make(change), release), fate: { place: { x } }, hasShot }) === 'out';
assert.ok(lbwOf({}, 0), 'straight ball, on the pads in line');
assert.ok(!lbwOf({ line: 'outside' }, -0.4), 'misses the stumps');
assert.ok(!lbwOf({ length: 'short' }, 0), 'goes over the stumps');
assert.ok(!lbwOf({ line: 'leg', style: 'legSpin', move: 'legBreak' }, 0.05), 'landed outside leg');
assert.ok(!lbwOf({ style: 'offSpin', move: 'offBreak' }, -0.2) && lbwOf({ style: 'offSpin', move: 'offBreak' }, -0.2, false), 'outside off he is safe only if he played a shot');
const bowled = { path: pathOf(make({}), release), fate: { kind: 'bowled', place: { x: 0 } }, result: null, play: null, fielders: [] };
assert.equal(decide({ ...bowled, ball: make({}), isFreeHit: false }).out, 'bowled');
assert.equal(decide({ ...bowled, ball: make({}), isFreeHit: true }).out, null, 'nobody is out on a free hit');
assert.deepEqual(decide({ ...bowled, ball: make({}, 0.01), isFreeHit: false }), { runs: 0, extras: 1, out: null, wouldBeOut: 'bowled', lbw: null, by: '' }, 'nor off a no-ball');

// the score
let innings = newInnings(2);
const add = (runs, { out = null, isWide = false, isNoBall = false } = {}) => { innings = afterDecision(innings, { ball: { isWide, isNoBall }, decision: { runs, extras: isWide || isNoBall ? 1 : 0, out } }); };
add(1);
assert.deepEqual(innings.batters, [1, 0], 'one run, they change ends');
add(4, { isNoBall: true });
assert.ok(innings.isFreeHit && innings.balls === 1 && innings.runs === 6);
add(0, { isWide: true });
assert.ok(innings.isFreeHit, 'a wide does not use up the free hit');
add(0);
assert.ok(!innings.isFreeHit);
add(0, { out: 'bowled' });
assert.deepEqual([innings.batters, innings.wickets], [[2, 0], 1], 'a new batter comes in');
for (let i = 0; i < 3; i++) add(0);
assert.deepEqual([oversOf(innings), innings.batters, innings.thisOver.join(' ')], ['1.0', [0, 2], '1 4Nb Wd 0 W 0 0 0']);
add(2);
assert.deepEqual(innings.thisOver, ['2'], 'a new over, a new row');
add(0, { out: 'lbw' });
assert.ok(isDone(innings), 'two overs, two wickets');
assert.deepEqual(innings.scores.map(({ runs, balls, fours, out }) => [runs, balls, fours, out]), [[3, 3, 0, 'lbw'], [4, 3, 1, 'bowled'], [0, 3, 0, null]], 'each batter has his own runs');
console.log('match ok');
