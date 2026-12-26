// Do sound and speed of the mouse come back at the next visit, and does nonsense in the storage do no harm?
import assert from 'node:assert/strict';
import { createSettings, RANGES } from '../src/settings.js';
import { createStore } from '../src/store.js';

function createStorage() {
  const all = new Map();
  return { all, getItem: (place) => all.get(place) ?? null, setItem: (place, text) => all.set(place, text), removeItem: (place) => all.delete(place) };
}

const storage = createStorage();
const first = createSettings(() => storage);
assert.deepEqual([first.sound, first.mouse, first.loudness, first.turning], [100, 100, 1, 1], 'a new player hears and turns as it was before there were settings');
assert.equal(storage.all.size, 0, 'nothing is written before something is set');
first.set('sound', 50);
first.set('mouse', 180);
assert.deepEqual([first.loudness, first.turning], [0.25, 1.8]);
const second = createSettings(() => storage);
assert.deepEqual([second.sound, second.mouse], [50, 180], 'the next visit');
second.set('sound', 0);
assert.equal(createSettings(() => storage).loudness, 0, 'silence is kept too, and is not taken for nothing');

const [place] = storage.all.keys();
for (const bad of ['', '{', 'null', '7', '[]', '{"sound":"loud","mouse":null}', '{"sound":-5,"mouse":1000}', '{"sound":1e999}']) {
  storage.setItem(place, bad);
  const { sound, mouse } = createSettings(() => storage);
  assert.deepEqual([sound, mouse], [RANGES.sound.usual, RANGES.mouse.usual], bad);
}
storage.setItem(place, '{"sound":30,"mouse":"fast"}');
assert.deepEqual([createSettings(() => storage).sound, createSettings(() => storage).mouse], [30, 100], 'what is good of it stays');

for (const refuses of [() => null, () => { throw new Error('refused'); }]) {
  const settings = createSettings(refuses);
  settings.set('mouse', 60);
  assert.equal(settings.turning, 0.6, 'without a storage it holds for this visit');
  assert.equal(createStore(refuses, 'any').write(1), false);
}
console.log('settings: kept from one visit to the next, nonsense refused, no storage does no harm');
