// The thumb's stick on a phone: does each push do what it should, and does nobody run who does not want to? Running is heard far away.
import assert from 'node:assert/strict';
import { readStick } from '../src/stick.js';
import { createWalker, PACE } from '../src/walker.js';

const DEGREE = Math.PI / 180;
/** way: 0 to 1, angle: degrees to the right of straight ahead. */
const push = (way, angle = 0) => ({ x: Math.sin(angle * DEGREE) * way, y: Math.cos(angle * DEGREE) * way });

assert.deepEqual(readStick(push(0.15)), { ahead: 0, turn: 0, isRunning: false }, 'a resting thumb');
assert.deepEqual(readStick(push(0.6)), { ahead: 1, turn: 0, isRunning: false }, 'half a push: the full walk');
assert.deepEqual(readStick(push(1)), { ahead: 1, turn: 0, isRunning: true }, 'a full push: a run');
assert.ok(readStick(push(0.35)).ahead > 0.3 && readStick(push(0.35)).ahead < 0.7, 'a small push: slowly');
for (const angle of [-11, -5, 5, 11]) assert.ok(readStick(push(1, angle)).turn === 0, 'a thumb never pushes quite straight');
for (const [angle, side] of [[90, 1], [-90, -1]]) {
  const { ahead, turn, isRunning } = readStick(push(1, angle));
  assert.ok(Math.abs(ahead) < 1e-9 && Math.abs(turn - side) < 1e-9 && !isRunning, 'sideways: turns on the spot');
}
assert.ok(readStick(push(1, 45)).isRunning && readStick(push(1, 45)).turn > 0.3, 'one can run round a corner');
for (let angle = 100; angle <= 260; angle += 10) {
  const { ahead, isRunning } = readStick(push(1, angle));
  assert.ok(ahead <= 0 && !isRunning, 'nobody runs backwards');
}
for (let way = 0; way < 0.9; way += 0.01) for (let angle = 0; angle < 360; angle += 5) assert.ok(!readStick(push(way, angle)).isRunning, 'nobody runs before the rim');
for (let way = 0.01, before = 0; way <= 1; way += 0.01) {
  const { ahead } = readStick(push(way));
  assert.ok(ahead >= before && ahead - before < 0.05, 'without a jump');
  before = ahead;
}
assert.ok(readStick(push(0.85), true).isRunning && !readStick(push(0.75), true).isRunning, 'who runs goes on until the thumb comes back');

for (const [way, wanted] of [[0.6, PACE.walk], [1, PACE.run]]) {
  const thief = createWalker({ x: 0, z: 0, yaw: 0 });
  for (let i = 0; i < 120; i++) thief.step(1 / 60, { ...readStick(push(way)), aside: 0, yaw: 0, pitch: 0 }, []);
  assert.ok(Math.abs(thief.speed - wanted) < 0.02 && thief.z < 0, `a push of ${way}: ${thief.speed.toFixed(2)} m/s`);
}
console.log('stick ok: half a push walks, only the rim runs, sideways turns');
