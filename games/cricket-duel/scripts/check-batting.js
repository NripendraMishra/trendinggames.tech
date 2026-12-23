// Checks the batting rules and plays thousands of balls with batters of every skill: node scripts/check-batting.js
import assert from 'node:assert/strict';
import { POOR, judge, shotPath, whatStopsIt, wrongsOf } from '../src/batting.js';
import { LENGTHS, LINES, STYLES, makeDelivery, pathOf } from '../src/bowling.js';
import { newOver } from '../src/over.js';
import { pickBall } from '../src/rival.js';
import { seededRandom } from '../src/random.js';
import { FEET, SHOTS, shotTowards, usualFoot } from '../src/shots.js';

const release = { x: -0.7, y: 2.2, z: 17.4 };
const middle = () => 0.5;
/** A ball that goes where it was aimed and does nothing on the way. */
const plain = (style, line, length) => makeDelivery({ picks: { style, line, length, move: STYLES[style].isSpin ? 'armBall' : 'straight', speed: 'normal' }, meter: 0.5, random: middle });
const rightFoot = (ball) => (ball.length === 'short' ? 'back' : 'front');

// every shot has balls it is right for, and a perfect press on them always gives a clean hit
for (const shot of SHOTS) {
  let right = 0;
  for (const style in STYLES) for (const line in LINES) for (const length in LENGTHS) for (const foot of FEET) {
    const ball = plain(style, line, length);
    if (wrongsOf({ shot, foot, ball }).length) continue;
    right++;
    for (const luck of [0, 0.3, 0.6, 0.99]) {
      const result = judge({ shot, foot, ball, offset: 0, random: () => luck });
      assert.ok(result.kind === 'hit' && result.timing === 'perfect', `${shot.side} ${shot.name} on ${style} ${line} ${length}: ${JSON.stringify(result)}`);
    }
    // early goes to the leg side of a perfect one, late to the off side
    const angles = [-0.09, 0, 0.09].map((offset) => judge({ shot, foot, ball, offset, random: middle }).angle);
    assert.ok(angles[0] > angles[1] && angles[1] > angles[2], `${shot.name}: angles ${angles}`);
    assert.equal(judge({ shot, foot, ball, offset: POOR + 0.01, random: middle }).kind, 'miss');
  }
  assert.ok(right, `${shot.side} ${shot.name} is right for no ball`);
}
// against every ball there is a right shot, or else only its line keeps it out
for (const style in STYLES) for (const line in LINES) for (const length in LENGTHS) {
  const ball = plain(style, line, length);
  const best = Math.min(...SHOTS.map((shot) => wrongsOf({ shot, foot: rightFoot(ball), ball }).length));
  assert.ok(best === 0 || (line === 'outside' && length === 'yorker'), `no shot for ${style} ${line} ${length}`);
}

// a batter who only picks a side: the right foot whenever the shot suits the length, and never a better one than the shot deserves
for (const shot of SHOTS) for (const length in LENGTHS) {
  const wrongs = wrongsOf({ shot, foot: usualFoot(shot, length), ball: plain('offSpin', 'middle', length) });
  if (shot.lengths.includes(length)) assert.ok(!wrongs.includes('foot'), `${shot.name} on ${length}: wrong foot`);
  else assert.ok(wrongs.includes('length'), `${shot.name} on ${length}`);
}
for (const shot of SHOTS) {
  assert.equal(shotTowards(shot.side, shot), shot);
  const other = shotTowards(shot.side === 'off' ? 'leg' : 'off', shot);
  assert.equal(other.name, { Cut: 'Pull', Pull: 'Cut', Sweep: 'Drive' }[shot.name] ?? shot.name);
  assert.notEqual(other.side, shot.side);
}

/** skill: seconds his presses are off by; eye: how often he picks a shot that suits the ball. */
function play({ skill, eye, footSense }, balls = 20000) {
  const random = seededRandom(5);
  const count = { hit: 0, edge: 0, bowled: 0, pads: 0, body: 0, past: 0, far: 0 };
  for (let i = 0; i < balls; i++) {
    const ball = makeDelivery({ ...pickBall({ level: 'medium', over: newOver(Object.keys(STYLES)[i % 4]), seen: [], random }), random });
    const suits = SHOTS.filter((shot) => !wrongsOf({ shot, foot: rightFoot(ball), ball }).length);
    const shot = random() < eye && suits.length ? suits[Math.floor(random() * suits.length)] : SHOTS[Math.floor(random() * SHOTS.length)];
    const foot = random() < footSense ? rightFoot(ball) : FEET[Math.floor(random() * 2)];
    const offset = (random() + random() + random() - 1.5) * 2 * skill;
    const result = judge({ shot, foot, ball, offset, random });
    if (result.kind === 'miss') count[whatStopsIt({ path: pathOf(ball, release), shot, foot }).kind]++;
    else {
      count[result.kind]++;
      const path = shotPath({ from: { x: -0.2, y: 0.4, z: 0.6 }, ...result });
      const p = path.at(3.2);
      assert.ok(Number.isFinite(p.x + p.y + p.z) && p.y > 0, JSON.stringify(result));
      if (Math.hypot(p.x, p.z) > 60) count.far++;
    }
  }
  return Object.fromEntries(Object.entries(count).map(([k, v]) => [k, Math.round((1000 * v) / balls) / 10]));
}
const levels = {
  expert: { skill: 0.03, eye: 0.7, footSense: 1 },
  average: { skill: 0.08, eye: 0.3, footSense: 0.85 },
  beginner: { skill: 0.2, eye: 0, footSense: 0.5 },
};
const results = Object.fromEntries(Object.entries(levels).map(([name, level]) => [name, play(level)]));
console.table(results);
const { expert, average, beginner } = results;
assert.ok(expert.hit > average.hit && average.hit > beginner.hit, 'more skill, more clean hits');
assert.ok(expert.bowled < average.bowled && average.bowled < beginner.bowled, 'more skill, bowled less');
assert.ok(beginner.bowled > 3 && beginner.bowled < 30, `a beginner is bowled ${beginner.bowled}% of the time`);
const waiting = whatStopsIt({ path: pathOf(plain('fast', 'off', 'good'), release) });
assert.equal(waiting.kind, 'bowled', 'leaving a straight ball is bowled');
console.log('batting ok');
