// Does the picture get coarser on a slow machine only, and stop there?
import assert from 'node:assert/strict';
import { createQuality, SHARPNESS } from '../src/quality.js';

const after = (seconds, frames) => {
  let changes = 0;
  const quality = createQuality(() => (changes += 1));
  for (let i = 0; i < frames; i++) quality.note(typeof seconds === 'function' ? seconds(i) : seconds);
  return { most: quality.most, changes };
};
assert.equal(after(1 / 60, 5000).most, SHARPNESS[0], 'a quick machine keeps the sharpest picture');
assert.equal(after(1 / 40, 5000).most, SHARPNESS[0], 'a little under 60 is no reason');
assert.equal(after((i) => (i % 20 ? 1 / 60 : 0.3), 5000).most, SHARPNESS[0], 'neither are hiccups');
assert.deepEqual(after(0.05, 5000), { most: SHARPNESS.at(-1), changes: SHARPNESS.length - 1 }, 'a slow one goes down to the last, and no further');

const chosen = (seconds) => { // of a frame at one pixel per pixel, with the doors shut
  const quality = createQuality(() => {});
  quality.settle(() => seconds * quality.most ** 2);
  return quality.most;
};
assert.equal(chosen(0.016), 1, 'before the game it is chosen by measuring');
assert.equal(chosen(0.02), 0.85, 'with room for a second room behind an open door');
console.log('The picture fits the machine.');
