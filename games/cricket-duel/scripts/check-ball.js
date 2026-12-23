// Checks the paths of the ball: node scripts/check-ball.js
import assert from 'node:assert/strict';
import { groundShot, led, liftedShot } from '../src/ball-path.js';
import { LENGTHS, LINES, SPEEDS, STYLES, makeDelivery, pathOf } from '../src/bowling.js';
import { BALL_RADIUS, NEAR_STUMPS, STUMP_HEIGHT, WICKET_WIDTH } from '../src/field.js';

const release = { x: -0.7, y: 2.2, z: 17.4 };
const near = (a, b, what) => ['x', 'y', 'z'].forEach((k) => assert.ok(Math.abs(a[k] - b[k]) < 1e-6, `${what}: ${k} is ${a[k]}, not ${b[k]}`));
let balls = 0;
for (const style in STYLES) for (const line in LINES) for (const length in LENGTHS) for (const move of STYLES[style].moves) for (const speed in SPEEDS) {
  const what = `${style} ${line} ${length} ${move} ${speed}`;
  const ball = pathOf(makeDelivery({ picks: { style, line, length, move, speed }, meter: 0.5, random: Math.random }), release);
  near(ball.at(0), release, what);
  near(ball.at(ball.landsAt), ball.bounce, what);
  for (const z of [10, 3, 1, 0, -0.5]) assert.ok(Math.abs(ball.at(ball.timeAt(z)).z - z) < 1e-6, `${what}: timeAt(${z})`);
  let last = ball.at(0);
  for (let t = 0.005; t < 4; t += 0.005) {
    const p = ball.at(t);
    assert.ok(p.y > BALL_RADIUS - 1e-6, `${what}: under the ground at ${t}`);
    assert.ok(Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) < 0.27, `${what}: jumps at ${t}`);
    last = p;
  }
  const stumps = ball.at(ball.timeAt(NEAR_STUMPS));
  const hits = Math.abs(stumps.x) < WICKET_WIDTH / 2 && stumps.y < STUMP_HEIGHT;
  assert.equal(hits, line !== 'outside' && length !== 'short', `${what}: hits the stumps is ${hits}`);
  const place = { x: -0.3, y: 0.4, z: 0.7 };
  near(led(ball, { place, from: 0.4, at: ball.timeAt(0.7) })(ball.timeAt(0.7)), place, `${what}: led`);
  balls++;
}

const contact = { x: -0.3, y: 0.32, z: 0.8 };
const shot = groundShot({ from: contact, angle: -32, speed: 30 });
near(shot.at(0), contact, 'shot start');
let last = 0;
for (let t = 0; t < 6; t += 0.01) {
  const p = shot.at(t);
  const far = Math.hypot(p.x - contact.x, p.z - contact.z);
  assert.ok(p.y >= BALL_RADIUS - 1e-6 && p.y < 0.6, `height ${p.y} at ${t}`);
  assert.ok(far >= last, `runs backwards at ${t}`);
  last = far;
}
assert.ok(last > 66, `stops ${last} m away, short of the rope`);

const loft = liftedShot({ from: contact, angle: -24, speed: 27.6, lift: 41 });
near(loft.at(0), contact, 'loft start');
assert.ok(Math.abs(loft.at(loft.landsAt - 1e-9).y - BALL_RADIUS) < 1e-6, 'the loft lands on the ground');
for (let t = 0; t < 8; t += 0.01) assert.ok(loft.at(t).y >= BALL_RADIUS - 1e-6, `the loft is under the grass at ${t}`);
assert.ok(loft.carry > 74 && loft.carry < 82, `the loft carries ${loft.carry} m`);
console.log(`ball paths ok: ${balls} balls; the drive runs ${last.toFixed(0)} m, the loft carries ${loft.carry.toFixed(0)} m`);
