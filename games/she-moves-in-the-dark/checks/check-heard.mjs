// Plays nights and listens: the noises in the dark help, but do not give the answer away, and nothing is heard at a wrong time.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createHearing, EMPTY_NOISES, soundsOf } from '../src/heard.js';
import { createNight, MISTAKES } from '../src/night.js';
import { NIGHTS } from '../src/nights.js';
import { createPower } from '../src/power.js';
import { createVolume } from '../src/volume.js';

const DT = 1 / 60;
const ROUNDS = 400; // of every night

function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** answers(night): called while searching. Returns everything heard: { name, at, start, phase, cut, mistakes, ... }. */
function listen({ room, search, hiding }, seed, answers) {
  const random = createRandom(seed);
  const power = createPower();
  let changedAt = [];
  const night = createNight({ power, changes: room.changes, search, hiding, random, onDark: (change) => { changedAt.push({ change, at: seconds }); } });
  const hearing = createHearing({ night, power, room, search, random });
  const heard = [];
  const air = [];
  let seconds = 0;
  for (; !['won', 'lost'].includes(night.phase); seconds += DT) {
    assert.ok(seconds < 900, 'the night does not end');
    if (night.phase === 'search') answers(night);
    night.step(DT);
    for (const cue of hearing.step(DT)) heard.push({ ...cue, at: seconds, start: seconds + cue.after, phase: night.phase, cut: night.cut, change: night.change, mistakes: night.mistakes });
    air.push({ ...hearing.air(), isDark: power.isDark, mistakes: night.mistakes, phase: night.phase, seconds });
  }
  return { night, heard, air, darks: changedAt };
}

const right = (night) => (night.change ? night.point(night.change.things[0]) : night.sayFine());
const wrong = (night) => (night.change ? night.sayFine() : night.point('nothing of the kind'));

for (const { room } of NIGHTS) {
  for (const name of soundsOf(room)) assert.ok(existsSync(new URL(`../public/sounds/${name}.mp3`, import.meta.url)), `${room.id}: no file for ${name}`);
  assert.ok(room.changes.every(({ noise }) => noise && !EMPTY_NOISES.includes(noise)), `${room.id}: a change without a noise of its own`);
}

const tally = { own: 0, changes: 0, empty: { change: 0, nothing: 0 }, telling: { change: 0, nothing: 0 } };
for (const place of NIGHTS) {
  const noises = new Set([...place.room.changes.map(({ noise }) => noise), ...EMPTY_NOISES]);
  for (let seed = 1; seed <= ROUNDS; seed++) {
    const { night, heard, air, darks } = listen(place, seed, right);
    assert.equal(night.phase, 'won');
    const inTheDark = heard.filter(({ name }) => noises.has(name));
    assert.equal(inTheDark.length, 9, 'one noise in every dark');
    const changed = new Set();
    inTheDark.forEach((noise, i) => {
      const { change, at } = darks[i];
      assert.ok(noise.start - at > 0.2 && noise.start - at < 0.5, 'a noise begins soon after the light is gone');
      const isEmpty = EMPTY_NOISES.includes(noise.name);
      (isEmpty ? tally.empty : tally.telling)[change ? 'change' : 'nothing'] += 1;
      if (change) {
        tally.changes += 1;
        changed.add(change);
        if (!isEmpty) assert.equal(noise.name, change.noise, 'a change sounds like something else');
        if (!isEmpty) assert.equal(noise.where, change.things[0], 'a noise from the wrong side');
        tally.own += !isEmpty;
      } else if (!isEmpty) assert.ok(place.room.changes.some((other) => other.noise === noise.name && other.things[0] === noise.where && !changed.has(other)), 'a noise from what has changed before');
    });
    const count = (name) => heard.filter((cue) => cue.name === name).length;
    assert.deepEqual(['right', 'wrong', 'power-out', 'power-back', 'morning', 'lost', 'heart', 'hurry'].map(count), [9, 0, 9, 9, 1, 0, 0, 0]);
    assert.ok(air.every(({ isDark, hum }) => !isDark || hum === 0), 'the bulb hums in the dark');
    assert.ok(air.every(({ phase, night: outside }) => outside === (phase === 'won' ? 0 : 1)));
  }
}
const share = ({ change, nothing }) => nothing / (change + nothing);
console.log(`own noise at ${((100 * tally.own) / tally.changes).toFixed(0)}% of the changes; nothing has changed after ${(100 * share(tally.telling)).toFixed(0)}% of the telling noises and ${(100 * share(tally.empty)).toFixed(0)}% of the empty ones`);
assert.ok(share(tally.telling) > 0.1, 'a telling noise gives it away');
assert.ok(share(tally.empty) < 0.65, 'an empty noise gives it away');

for (const place of NIGHTS) for (const answers of [wrong, () => {}]) {
  const { night, heard, air } = listen(place, 3, answers);
  assert.equal(night.phase, 'lost');
  const at = (name) => heard.filter((cue) => cue.name === name);
  assert.deepEqual(['wrong', 'her-breath-outside', 'her-steps', 'her-dress', 'her-breath-near', 'scream', 'lost'].map((name) => at(name).length), [3, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual([at('her-breath-outside')[0].mistakes, at('her-steps')[0].mistakes, at('her-dress')[0].mistakes], [1, 2, 3]);
  const silence = at('her-dress')[0].at;
  assert.deepEqual(heard.filter((cue) => cue.at >= silence).map(({ name }) => name), ['her-dress', 'her-breath-near', 'power-out', 'scream', 'lost'], 'something breaks the silence');
  assert.ok(air.filter(({ seconds }) => seconds > silence).every((level) => !level.night && !level.hum && !level[place.room.air]), 'the room is not silent');
  const beats = at('heart').map(({ at: when, mistakes }) => ({ when, mistakes }));
  assert.ok(beats[0].when > at('wrong')[0].at + 1);
  const every = [1, 2, 3].map((mistakes) => { const own = beats.filter((beat) => beat.mistakes === mistakes); return (own.at(-1).when - own[0].when) / (own.length - 1); });
  assert.ok(every[0] > every[1] && every[1] > every[2], `the heart does not go faster: ${every}`);
  if (answers !== wrong) assert.equal(at('hurry').length, 5 * MISTAKES, 'the last five seconds');
}

const shelf = new Map();
const storage = () => ({ getItem: (key) => shelf.get(key) ?? null, setItem: (key, value) => shelf.set(key, value) });
let volume = createVolume(storage);
assert.deepEqual([volume.percent, volume.isMuted], [85, false]);
volume.turnTo(40);
volume.toggle();
volume = createVolume(storage);
assert.deepEqual([volume.percent, volume.isMuted, volume.loudness], [40, true, 0], 'kept for the next visit');
volume.toggle();
assert.ok(Math.abs(volume.loudness - 0.16) < 1e-9);
volume.toggle();
volume.turnTo(60);
assert.equal(volume.isMuted, false, 'whoever moves it wants to hear it');
volume.turnTo(0);
volume.toggle();
assert.equal(volume.percent, 85, 'from nothing it comes back');
for (const rubbish of ['{', 'null', '7', '{"percent":900,"isMuted":false}', '{"percent":"a"}']) {
  shelf.set('she-moves-in-the-dark:volume', rubbish);
  assert.equal(createVolume(storage).percent, 85, rubbish);
}
const refusing = createVolume(() => { throw new Error('blocked'); });
refusing.turnTo(30);
assert.equal(refusing.percent, 30);
console.log('what is heard, and how loud: ok');
