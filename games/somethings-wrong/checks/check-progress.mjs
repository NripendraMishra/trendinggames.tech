// What is kept from one visit to the next, also when the browser holds rubbish or refuses to keep anything.
import assert from 'node:assert/strict';
import { createProgress } from '../src/progress.js';

const NIGHTS = 5;

function storageWith(text = null) {
  const kept = { text };
  return () => ({ getItem: () => kept.text, setItem: (place, value) => (kept.text = value) });
}

const storage = storageWith();
const visit = () => createProgress(storage, NIGHTS);
const progress = visit();
assert.deepEqual([progress.won, progress.next], [0, 0], 'a new player starts at the first night');
for (let at = 0; at < NIGHTS; at++) {
  progress.win(at);
  const { won, next } = visit();
  assert.deepEqual([won, next], [at + 1, at + 1 < NIGHTS ? at + 1 : 0], `after night ${at + 1}`);
}
progress.win(1);
assert.equal(visit().won, NIGHTS, 'a night played again takes nothing away');

const shared = storageWith();
const tabs = [createProgress(shared, NIGHTS), createProgress(shared, NIGHTS)];
for (const at of [0, 1, 2]) tabs[0].win(at);
tabs[1].win(0);
assert.equal(createProgress(shared, NIGHTS).won, 3, 'an older tab takes nothing away');

for (const rubbish of ['', 'abc', '-1', '2.5', '6', 'NaN', 'null', '{}']) assert.equal(createProgress(storageWith(rubbish), NIGHTS).won, 0, `kept "${rubbish}"`);

const refuse = () => { throw new Error('refused'); };
for (const refusing of [refuse, () => ({ getItem: refuse, setItem: refuse })]) {
  const unkept = createProgress(refusing, NIGHTS);
  unkept.win(0);
  assert.deepEqual([unkept.won, unkept.next], [1, 1], 'without a storage it is still remembered until the page closes');
}
console.log('progress ok');
