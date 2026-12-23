// Checks the rules of bowling, the meter and the over, and lets bowlers of every skill bowl: node scripts/check-bowling.js
import assert from 'node:assert/strict';
import { judge, whatStopsIt } from '../src/batting.js';
import { LENGTHS, LINES, MOVES, SPEEDS, STYLES, makeDelivery, pathOf } from '../src/bowling.js';
import { BALL_RADIUS, NEAR_STUMPS, PITCH_WIDTH } from '../src/field.js';
import { MIDDLE_OF_METER, RED_FROM, SWEEP, greenOf, meterAt, ranOut, zoneOf } from '../src/meter.js';
import { afterBall, canBowl, isOver, newOver, readingOf } from '../src/over.js';
import { newInnings } from '../src/innings.js';
import { pickShot } from '../src/rival.js';
import { seededRandom } from '../src/random.js';

const release = { x: -0.7, y: 2.2, z: 17.4 };
const everyPick = [];
for (const style in STYLES) for (const line in LINES) for (const length in LENGTHS) for (const move of STYLES[style].moves) for (const speed in SPEEDS) everyPick.push({ style, line, length, move, speed });
const random = seededRandom(3);
const share = (part, all) => Math.round((1000 * part) / all) / 10;

// green lands where it was aimed, yellow a little off, red is a no-ball
for (const picks of everyPick) {
  const what = Object.values(picks).join(' ');
  const make = (meter) => makeDelivery({ picks, meter, random });
  const green = greenOf(picks);
  for (const meter of [0.5, 0.5 + green * 0.98, 0.5 - green * 0.98]) {
    const ball = make(meter);
    assert.equal(zoneOf(meter, picks), 'green', what);
    assert.deepEqual([ball.x, ball.z, ball.line, ball.length, ball.isStray, ball.isWide, ball.isNoBall], [LINES[picks.line].x, LENGTHS[picks.length].z, picks.line, picks.length, false, false, false], what);
    assert.ok(Math.abs(ball.height - LENGTHS[picks.length].height) < 1e-9, `${what}: height`);
  }
  for (let i = 0; i < 60; i++) {
    const meter = random();
    const ball = make(meter);
    const zone = zoneOf(meter, picks);
    assert.equal(ball.isNoBall, zone === 'red', what);
    assert.equal(ball.isStray, zone !== 'green', what);
    assert.ok(Math.abs(ball.x - LINES[picks.line].x) <= 0.401 && Math.abs(ball.z - LENGTHS[picks.length].z) <= 2.001, `${what}: strays too far`);
    assert.ok(!ball.isWide || picks.line === 'outside' || picks.line === 'leg', `${what}: a wide`);
    const path = pathOf(ball, release);
    assert.ok(Math.abs(path.bounce.x) < PITCH_WIDTH / 2, `${what}: lands beside the pitch at ${path.bounce.x}`);
    for (let t = 0; t < path.time; t += 0.01) assert.ok(path.at(t).y > BALL_RADIUS - 1e-6, `${what}: under the ground`);
  }
}

// each movement goes the way its name says, in the air and off the pitch
const goes = { inSwing: [-1, 1], outSwing: [1, -1], offBreak: [1, 1], armBall: [1, -1], legBreak: [-1, -1], googly: [-1, 1], straight: [0, 0] };
for (const picks of everyPick) {
  const path = pathOf(makeDelivery({ picks, meter: 0.5, random }), release);
  const halfway = path.at(path.landsAt / 2).x - (release.x + path.bounce.x) / 2;
  const turns = path.at(path.time).x - path.bounce.x;
  const sign = (metres) => (Math.abs(metres) < 1e-6 ? 0 : Math.sign(metres));
  assert.deepEqual([sign(halfway), sign(turns)], goes[picks.move], `${picks.style} ${MOVES[picks.move].name}`);
}

// the meter runs from end to end and back, and stops by itself in the yellow
assert.deepEqual([0, 0.5, 1, 1.5, 2].map((n) => Math.round(meterAt(n * SWEEP) * 100) / 100), [0, 0.5, 1, 0.5, 0]);
assert.equal(ranOut(1), null);
for (const picks of everyPick) assert.equal(zoneOf(ranOut(60), picks), 'yellow');

// the over: six good balls, two short ones, and the batter gets to know a ball that comes again and again
{
  const same = { style: 'fast', line: 'off', length: 'good', move: 'straight', speed: 'normal' };
  let over = newOver('fast');
  const readings = [];
  for (let i = 0; i < 6; i++) {
    readings.push(Math.round(readingOf(over, same) * 10) / 10);
    over = afterBall(over, makeDelivery({ picks: same, meter: 0.5, random }));
  }
  assert.deepEqual(readings, [0, 0.1, 0.2, 0.3, 0.3, 0.3]);
  assert.ok(isOver(over));
  assert.equal(readingOf(over, { ...same, line: 'leg' }), 0);
  over = afterBall(over, makeDelivery({ picks: { ...same, line: 'leg' }, meter: 0.5, random }));
  assert.equal(readingOf(over, same), 0, 'another ball in between makes him forget');
  over = afterBall(newOver('fast'), makeDelivery({ picks: same, meter: 0.01, random }));
  assert.equal(over.balls, 0, 'a no-ball does not count');
  const short = { ...same, length: 'short' };
  over = afterBall(afterBall(newOver('fast'), makeDelivery({ picks: short, meter: 0.5, random })), makeDelivery({ picks: short, meter: 0.2, random }));
  assert.ok(!canBowl(over, short) && canBowl(over, same), 'two short balls at most');
}

/** What comes of `balls` balls. hand: seconds by which he stops the meter wrong; choose: his picks. */
function bowlMany({ hand, choose }, balls = 20000) {
  const luck = seededRandom(9);
  const count = { green: 0, noBall: 0, wide: 0, cleanHit: 0, wicketBall: 0 };
  const innings = newInnings(2);
  let over = newOver('fast');
  for (let i = 0; i < balls; i++) {
    if (isOver(over)) over = newOver(Object.keys(STYLES)[Math.floor(luck() * 4)]);
    const picks = choose(over, luck);
    const meter = Math.min(1, Math.max(0, MIDDLE_OF_METER + ((luck() + luck() + luck() - 1.5) * 2 * hand) / SWEEP));
    const ball = makeDelivery({ picks, meter, reading: readingOf(over, picks), random: luck });
    const { shot, offset, footFor } = pickShot({ level: 'medium', over, field: 'balanced', innings, seen: [], random: luck });
    const foot = footFor(ball.length);
    const result = judge({ shot, foot, ball, offset, random: luck });
    const { kind } = whatStopsIt({ path: pathOf(ball, release), shot, foot });
    count.green += !ball.isStray;
    count.noBall += ball.isNoBall;
    count.wide += ball.isWide;
    count.cleanHit += result.kind === 'hit' && result.timing !== 'poor';
    count.wicketBall += result.kind === 'edge' || (result.kind === 'miss' && kind === 'bowled');
    over = afterBall(over, ball);
  }
  return Object.fromEntries(Object.entries(count).map(([key, value]) => [key, share(value, balls)]));
}
const one = (list, luck) => list[Math.floor(luck() * list.length)];
const mixed = (over, luck) => {
  const picks = { style: over.style, line: one(Object.keys(LINES), luck), length: one(Object.keys(LENGTHS), luck), move: one(STYLES[over.style].moves, luck), speed: one(Object.keys(SPEEDS), luck) };
  return canBowl(over, picks) ? picks : { ...picks, length: 'good' };
};
const always = (over) => ({ style: over.style, line: 'off', length: 'good', move: STYLES[over.style].isSpin ? 'armBall' : 'straight', speed: 'normal' });
const results = {
  'steady hand, mixes': bowlMany({ hand: 0.03, choose: mixed }),
  'middling hand, mixes': bowlMany({ hand: 0.06, choose: mixed }),
  'wild hand, mixes': bowlMany({ hand: 0.15, choose: mixed }),
  'steady hand, always the same': bowlMany({ hand: 0.03, choose: always }),
};
console.table(results);
const [steady, middling, wild, same] = Object.values(results);
assert.ok(steady.green > middling.green && middling.green > wild.green, 'a steadier hand, more green');
assert.ok(steady.noBall < 0.5 && wild.noBall > 1, 'no-balls come from a wild hand');
assert.ok(steady.wide < 2 && wild.wide > steady.wide, 'and wides too');
assert.ok(same.cleanHit > steady.cleanHit, 'the same ball again and again is hit more');
console.log(`bowling ok: ${everyPick.length} picks`);
