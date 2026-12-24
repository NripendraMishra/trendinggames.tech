// The house grows colder with every mistake, but only while the answer is shown: in the dark and while the player looks for
// what has changed, the light stays as it was before.
import assert from 'node:assert/strict';
import { createChill } from '../src/chill.js';
import { createNight, MISTAKES } from '../src/night.js';
import { createPower } from '../src/power.js';
import { NIGHTS } from '../src/nights.js';

const DT = 1 / 30;

/** Plays a night to its end; answers wrongly at the cuts in wrongAt. Returns the cold after each answer. */
function play(wrongAt) {
  const { room, search, hiding } = NIGHTS[0];
  const night = createNight({ power: createPower(), changes: room.changes, search, hiding, onDark: () => {} });
  const chill = createChill();
  const after = [];
  while (!['won', 'lost'].includes(night.phase)) {
    const before = { phase: night.phase, share: chill.share };
    if (night.phase === 'search') {
      const isRight = !wrongAt.includes(night.cut);
      if (isRight && night.change) night.point(night.change.things[0]);
      else if (isRight || night.change) night.sayFine();
      else night.point('nothing');
    }
    night.step(DT);
    chill.step(DT, night.mistakes);
    if (night.phase !== 'answer' && before.phase !== 'answer') assert.equal(chill.share, before.share, `it grows colder in ${night.phase}`);
    if (night.phase !== 'answer' && before.phase === 'answer') after.push(chill.share);
  }
  return after;
}

assert.ok(play([]).every((share) => share === 0), 'without a mistake all stays warm');
const lost = play([2, 3, 4]);
assert.equal(lost.length, MISTAKES + 1);
for (let i = 1; i < lost.length; i++) assert.ok(lost[i] > lost[i - 1], 'every mistake makes it colder');
assert.equal(lost.at(-1), 1);
const once = play([1]);
assert.ok(once.every((share) => share === once[0] && share > 0), 'it never grows warm again in the same night');
console.log('chill ok');
