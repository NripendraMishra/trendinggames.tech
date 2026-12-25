// Does the work for the next rooms stop when its time is over, in the right order, and does a fault reach the one who asked?
import assert from 'node:assert/strict';
import { createTurns } from '../src/turns.js';

let time = 0;
const { inTurn, step } = createTurns(() => time);
const done = [];
for (let i = 0; i < 6; i++) inTurn(() => { time += 3; done.push(i); });
step(4);
assert.deepEqual(done, [0, 1], 'it stops as soon as the time is over');
step(4);
step(100);
assert.deepEqual(done, [0, 1, 2, 3, 4, 5], 'the rest comes later, in the same order');
const [fault, answer] = [inTurn(() => { throw new Error('broken'); }), inTurn(() => 7)];
step(4);
await assert.rejects(fault, /broken/);
assert.equal(await answer, 7, 'and the next one is done all the same');
console.log('The work is done in small portions.');
