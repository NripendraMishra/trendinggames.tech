// A fast machine keeps the best picture, a slow one steps down to what it can carry, hiccups change nothing.
import assert from 'node:assert/strict';
import { createQuality, QUALITIES } from '../src/quality.js';

function play(frames, secondsAt) {
  let changes = 0;
  const chooser = createQuality(() => (changes += 1));
  for (let i = 0; i < frames; i++) chooser.note(secondsAt(i, QUALITIES.indexOf(chooser.quality)));
  return { step: QUALITIES.indexOf(chooser.quality), changes };
}

assert.deepEqual(play(2000, () => 1 / 60), { step: 0, changes: 0 });
assert.deepEqual(play(2000, (i) => (i % 10 ? 1 / 60 : 0.2)), { step: 0, changes: 0 }, 'hiccups');
assert.deepEqual(play(2000, (i, step) => 0.05 / (step + 1)), { step: 1, changes: 1 }, 'stops where it is fast enough');
assert.deepEqual(play(5000, () => 0.2), { step: QUALITIES.length - 1, changes: QUALITIES.length - 1 }, 'ends at the lowest');

const settled = (secondsAt) => {
  const chooser = createQuality(() => {});
  chooser.settle(() => secondsAt[QUALITIES.indexOf(chooser.quality)]);
  return QUALITIES.indexOf(chooser.quality);
};
assert.equal(settled([0.01]), 0, 'a fast machine starts at the best');
assert.equal(settled([0.09, 0.05, 0.02]), 2, 'it starts where it is fast enough');
assert.equal(settled([1, 1, 1, 1]), QUALITIES.length - 1);
console.log('quality ok');
