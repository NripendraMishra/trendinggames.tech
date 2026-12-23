// The rules of a night, and bots that play it: a careful player gets through, a careless one does not.
import assert from 'node:assert/strict';
import { createNight, CUTS, MISTAKES, planNight } from '../src/night.js';
import { createPower } from '../src/power.js';
import { SITTING_ROOM_CHANGES as CHANGES } from '../src/sitting-room-changes.js';
import { SITTING_ROOM } from '../src/sitting-room.js';
import { WORDS } from '../src/words.js';

const DT = 1 / 20;
const NIGHTS = 1500;
const THINGS = ['door', ...SITTING_ROOM.map(({ prop }) => prop)];

function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// the list of changes
const touched = CHANGES.flatMap(({ things }) => things);
assert.equal(CHANGES.length, 12);
assert.equal(new Set(touched).size, touched.length, 'a thing is in two changes');
for (const { id, things } of CHANGES) {
  assert.ok(WORDS.changes[id], `no words for ${id}`);
  for (const name of things) assert.ok(THINGS.includes(name), `no thing ${name}`);
}

// the plan of a night
const seen = new Set();
let nothing = 0;
for (let seed = 0; seed < NIGHTS; seed++) {
  const { cuts, spare } = planNight(CHANGES, randomFrom(seed));
  assert.equal(cuts.length, CUTS);
  assert.ok(cuts[0], 'the first cut always changes something');
  assert.ok(!cuts.some((cut, i) => i && !cut && !cuts[i - 1]), 'nothing changed twice running');
  const real = cuts.filter(Boolean);
  assert.equal(new Set([...real, spare]).size, real.length + 1, 'every change comes once a night');
  assert.ok(real.every((cut, i) => !i || real[i - 1].level <= cut.level), 'it never gets easier');
  nothing += CUTS - real.length;
  for (const { id } of real) seen.add(id);
}
assert.equal(seen.size, CHANGES.length, 'a change never comes');

/** bot(night, random) returns { wait (seconds), act() } for one search. */
function play(bot, seed) {
  const random = randomFrom(seed);
  let darks = 0;
  const night = createNight({ power: createPower(), changes: CHANGES, random, onDark(change, mistakes) {
    darks += 1;
    assert.ok(!(change?.id === 'door' && mistakes === MISTAKES - 1), 'the door opens while she stands in it');
    assert.ok(mistakes < MISTAKES || change === null, 'nothing else changes once she is in the room');
  } });
  let seconds = 0;
  let plan = null;
  while (night.phase !== 'won' && night.phase !== 'lost') {
    night.step(DT);
    seconds += DT;
    assert.ok(seconds < 400, 'the night never ends');
    if (night.phase !== 'search') {
      const { mistakes, found } = night;
      night.sayFine();
      night.point('bust');
      assert.deepEqual([night.mistakes, night.found], [mistakes, found], 'an answer counted outside the search');
      plan = null;
      continue;
    }
    plan ??= { ...bot(night, random), since: seconds };
    if (seconds - plan.since >= plan.wait) plan.act();
  }
  assert.equal(night.phase === 'lost', night.mistakes === MISTAKES);
  assert.equal(darks, night.cut + (night.phase === 'lost' ? 1 : 0));
  if (night.phase === 'won') assert.equal(night.minutes, 360, 'the morning is at 6');
  return { isWon: night.phase === 'won', seconds };
}

const sees = (chance) => (night, random) => ({
  wait: 2 + random() * 9,
  act: () => {
    const isSeen = random() < chance;
    if (night.change && isSeen) night.point(night.change.things[0]);
    else if (night.change || isSeen) night.sayFine(); // saw nothing
    else night.point(THINGS[Math.floor(random() * THINGS.length)]); // saw a ghost
  },
});
const BOTS = {
  'sees all': [sees(1), 1, 1],
  careful: [sees(0.9), 0.85, 1],
  'half asleep': [sees(0.65), 0.1, 0.6],
  'clicks anything': [(night, random) => ({ wait: 1, act: () => night.point(THINGS[Math.floor(random() * THINGS.length)]) }), 0, 0.01],
  'always says fine': [(night) => ({ wait: 1, act: () => night.sayFine() }), 0, 0],
  'does nothing': [() => ({ wait: Infinity, act() {} }), 0, 0],
};
for (const [name, [bot, least, most]] of Object.entries(BOTS)) {
  const nights = Array.from({ length: NIGHTS }, (_, seed) => play(bot, seed + 7));
  const won = nights.filter(({ isWon }) => isWon).length / NIGHTS;
  const long = nights.reduce((sum, { seconds }) => sum + seconds, 0) / NIGHTS;
  console.log(`${name}: wins ${(won * 100).toFixed(1)}% of nights, ${long.toFixed(0)} s each`);
  assert.ok(won >= least && won <= most, `${name} should win ${least} to ${most}`);
}
console.log(`night ok: nothing changes at ${((nothing / NIGHTS / CUTS) * 100).toFixed(0)}% of the cuts`);
