// What is kept from one visit to the next, also when the browser holds rubbish or refuses to keep anything.
import assert from 'node:assert/strict';
import { createProgress } from '../src/progress.js';

const NIGHTS = 5;
const CUTS = 9;

function storageWith(text = null) {
  const kept = { text };
  return () => ({ getItem: () => kept.text, setItem: (place, value) => (kept.text = value) });
}

const visit = (storage) => createProgress(storage, NIGHTS, CUTS);
const all = ({ best, lost, won, next }) => ({ best, lost, won, next });

const storage = storageWith();
const progress = visit(storage);
assert.deepEqual(all(progress), { best: [], lost: 0, won: 0, next: 0 }, 'a new player starts at the first night');
const found = [9, 7, 8, 7, 8];
for (let at = 0; at < NIGHTS; at++) {
  progress.lose(at);
  progress.win(at, found[at]);
  assert.deepEqual(all(visit(storage)), { best: found.slice(0, at + 1), lost: at + 1, won: at + 1, next: at + 1 < NIGHTS ? at + 1 : 0 }, `after night ${at + 1}`);
}
progress.win(1, 9);
progress.win(2, 7);
progress.lose(3);
assert.deepEqual(all(visit(storage)), { best: [9, 9, 8, 7, 8], lost: 5, won: 5, next: 0 }, 'a night played again can only make it better');

const shared = storageWith();
const tabs = [visit(shared), visit(shared)];
for (const at of [0, 1, 2]) tabs[0].win(at, 8);
tabs[0].lose(3);
tabs[1].win(0, 9);
tabs[1].lose(3);
assert.deepEqual(all(visit(shared)), { best: [9, 8, 8], lost: 2, won: 3, next: 3 }, 'an older tab takes nothing away');

const rubbish = ['', 'abc', '3', 'null', '{}', '[]', '{"best":[9]}', '{"best":[10],"lost":0}', '{"best":[-1],"lost":0}', '{"best":["9"],"lost":0}', '{"best":[9,9,9,9,9,9],"lost":0}', '{"best":[9],"lost":-1}', '{"best":9,"lost":0}'];
for (const text of rubbish) assert.deepEqual(all(visit(storageWith(text))), { best: [], lost: 0, won: 0, next: 0 }, `kept "${text}"`);

const refuse = () => { throw new Error('refused'); };
for (const refusing of [refuse, () => ({ getItem: refuse, setItem: refuse })]) {
  const unkept = visit(refusing);
  unkept.lose(0);
  unkept.win(0, 7);
  assert.deepEqual(all(unkept), { best: [7], lost: 1, won: 1, next: 1 }, 'without a storage it is still remembered until the page closes');
}
console.log('progress ok');
