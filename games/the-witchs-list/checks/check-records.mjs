// Are the best score and the endings kept, and does the last card tell the truth about every end of a night?
import assert from 'node:assert/strict';
import { VALUABLES } from '../src/loot.js';
import { createNight, TIMES } from '../src/night.js';
import { createRecords } from '../src/records.js';
import { linesOf } from '../src/result.js';
import { WORDS } from '../src/words.js';
import { DT } from './guide.mjs';
import { dice, STILL } from './wanderer.mjs';

const all = new Map();
const storage = { getItem: (place) => all.get(place) ?? null, setItem: (place, text) => all.set(place, text), removeItem: (place) => all.delete(place) };
const visit = () => createRecords(() => storage);
const things = (what, count) => Array.from({ length: count }, () => ({ what, prop: `loot/${what}`, kind: 'valuable', turn: 0 }));

// 1. From one visit to the next.
{
  const first = visit();
  assert.deepEqual([first.best, first.found, all.size], [null, 0, 0], 'a new player');
  assert.equal(first.add('gave', 0), false, 'an empty bag is no record');
  assert.deepEqual([visit().best, visit().found], [0, 1], 'but they got out');
  assert.equal(visit().add('gave', 760), true);
  assert.equal(visit().add('gave', 760), false, 'the same again is no record');
  assert.equal(visit().add('burned', 300), false);
  assert.deepEqual([visit().best, visit().found], [760, 2], 'the best stays, and both endings are found');
}

// 2. Nonsense, and no storage at all.
{
  const [place] = all.keys();
  for (const bad of ['', '{', 'null', '7', '[]', '{"best":"much","found":"gave"}', '{"best":-5,"found":{}}', '{"best":1.5,"found":["mistress"]}', '{"best":1e999}']) {
    storage.setItem(place, bad);
    assert.deepEqual([visit().best, visit().found], [null, 0], bad);
  }
  storage.setItem(place, '{"best":90,"found":["burned","burned","dragon"]}');
  assert.deepEqual([visit().best, visit().found], [90, 1], 'what is good of it stays');
  const refused = createRecords(() => { throw new Error('refused'); });
  assert.equal(refused.add('gave', 100), true);
  assert.deepEqual([refused.best, refused.found], [100, 1], 'without a storage it holds for this visit');
}

// 3. What the last card tells.
{
  const records = createRecords(() => null);
  const night = createNight({ seconds: 500 }, dice(3));
  const told = () => Object.fromEntries(linesOf(night, records));
  const words = WORDS.result;
  night.bag.put([...things('goblet', 2), ...things('lion', 1)]);
  night.chain.has.add('diary');
  for (let i = 0; i < TIMES; i++) {
    if (i) night.bag.put(things('goblet', i));
    night.mistress.standAt({ x: night.thief.x, z: night.thief.z - 0.9, yaw: Math.PI }, 0);
    for (let t = 0; t < 25 && night.times === i; t += DT) night.step(DT, STILL);
    for (let t = 0; t < 2.1; t += DT) night.step(DT, STILL);
  }
  assert.equal(night.end, 'mistress');
  assert.deepEqual([told()[words.list], told()[words.bag], told()[words.worth], told()[words.caught]], ['1 of 4', '2\u00a0×\u00a0silver goblet', words.lost(160), 'three times'], 'what they had with them the third time, not what they lost before');
  assert.deepEqual([told()[words.best], told()[words.endings]], [words.noBest, '0 of 2']);

  night.begin();
  assert.deepEqual([told()[words.bag], told()[words.caught], told()[words.worth]], [words.empty, 'never', undefined], 'an empty bag has no worth to lose');
  night.bag.put(things('pearls', 1));
  Object.assign(night, { phase: 'over', end: 'burned' });
  records.add('burned', night.bag.worth);
  assert.deepEqual([told()[words.worth], told()[words.best], told()[words.endings]], [undefined, 200, '1 of 2'], 'who gets out has a score instead');
  assert.deepEqual([words.time(0, 0), words.time(0, 7), words.time(12, 0)], ['none', '7 s', '12 min 0 s']);
  assert.deepEqual(Object.keys(WORDS.valuables).sort(), Object.keys(VALUABLES).sort(), 'every valuable has a name');
  assert.equal(words.times.length, TIMES + 1);
  assert.ok(!/undefined|NaN/.test(JSON.stringify(linesOf(night, records))));
}
console.log('records: best score and endings are kept, and the last card tells what was so');
