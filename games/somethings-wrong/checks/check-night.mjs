// The rules of a night, and bots that play it: a careful player gets through, a careless one does not.
import assert from 'node:assert/strict';
import { createNight, CUTS, MISTAKES, planNight } from '../src/night.js';
import { createPower } from '../src/power.js';
import { ROOMS } from '../src/rooms/index.js';
import { WORDS } from '../src/words.js';

const DT = 1 / 20;
const NIGHTS = 1500;

function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Checks one room and its night; returns how often nothing changes. */
function checkRoom({ id, things, leaves, changes }) {
  const names = [...Object.keys(leaves), ...things.map(({ prop }) => prop)];
  const touched = changes.flatMap(({ things }) => things);
  assert.equal(changes.length, 12, id);
  assert.equal(new Set(names).size, names.length, `${id}: a thing stands there twice`);
  assert.equal(new Set(touched).size, touched.length, `${id}: a thing is in two changes`);
  assert.ok(changes.some((change) => change.id === 'door'), `${id}: she needs a door`);
  for (const change of changes) {
    assert.ok(WORDS.changes[change.id], `no words for ${change.id}`);
    assert.equal([change.to, change.swap, change.open].filter(Boolean).length, 1, `${change.id} must do one thing`);
    if (change.open) assert.ok(leaves[change.things[0]], `${change.id} opens what is no leaf`);
    for (const name of change.things) assert.ok(names.includes(name), `no thing ${name}`);
  }

  const seen = new Set();
  let nothing = 0;
  for (let seed = 0; seed < NIGHTS; seed++) {
    const { cuts, spare } = planNight(changes, randomFrom(seed));
    assert.equal(cuts.length, CUTS);
    assert.ok(cuts[0], 'the first cut always changes something');
    assert.ok(!cuts.some((cut, i) => i && !cut && !cuts[i - 1]), 'nothing changed twice running');
    const real = cuts.filter(Boolean);
    assert.equal(new Set([...real, spare]).size, real.length + 1, 'every change comes once a night');
    assert.ok(real.every((cut, i) => !i || real[i - 1].level <= cut.level), 'it never gets easier');
    nothing += CUTS - real.length;
    for (const change of real) seen.add(change.id);
  }
  assert.equal(seen.size, changes.length, 'a change never comes');
  return nothing / NIGHTS / CUTS;
}

/** bot(night, random, names of the things) returns { wait (seconds), act() } for one search. */
function play({ things, leaves, changes }, bot, seed) {
  const names = [...Object.keys(leaves), ...things.map(({ prop }) => prop)];
  const random = randomFrom(seed);
  let darks = 0;
  const night = createNight({ power: createPower(), changes, random, onDark(change, mistakes) {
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
      night.point(changes[0].things[0]);
      assert.deepEqual([night.mistakes, night.found], [mistakes, found], 'an answer counted outside the search');
      plan = null;
      continue;
    }
    plan ??= { ...bot(night, random, names), since: seconds };
    if (seconds - plan.since >= plan.wait) plan.act();
  }
  assert.equal(night.phase === 'lost', night.mistakes === MISTAKES);
  assert.equal(darks, night.cut + (night.phase === 'lost' ? 1 : 0));
  if (night.phase === 'won') assert.equal(night.minutes, 360, 'the morning is at 6');
  return { isWon: night.phase === 'won', seconds };
}

const anything = (names, random) => names[Math.floor(random() * names.length)];
const sees = (chance) => (night, random, names) => ({
  wait: 2 + random() * 9,
  act: () => {
    const isSeen = random() < chance;
    if (night.change && isSeen) night.point(night.change.things[0]);
    else if (night.change || isSeen) night.sayFine(); // saw nothing
    else night.point(anything(names, random)); // saw a ghost
  },
});
const ids = ROOMS.flatMap(({ changes }) => changes.map(({ id }) => id)).filter((id) => id !== 'door');
assert.equal(new Set(ids).size, ids.length, 'two rooms share the words of a change');
const BOTS = {
  'sees all': [sees(1), 1, 1],
  careful: [sees(0.9), 0.85, 1],
  'half asleep': [sees(0.65), 0.1, 0.6],
  'clicks anything': [(night, random, names) => ({ wait: 1, act: () => night.point(anything(names, random)) }), 0, 0.01],
  'always says fine': [(night) => ({ wait: 1, act: () => night.sayFine() }), 0, 0],
  'does nothing': [() => ({ wait: Infinity, act() {} }), 0, 0],
};
for (const room of ROOMS) {
  const nothing = checkRoom(room);
  const results = Object.entries(BOTS).map(([name, [bot, least, most]]) => {
    const nights = Array.from({ length: NIGHTS }, (_, seed) => play(room, bot, seed + 7));
    const won = nights.filter(({ isWon }) => isWon).length / NIGHTS;
    assert.ok(won >= least && won <= most, `${room.id}: ${name} wins ${won}, should be ${least} to ${most}`);
    return `${name} ${(won * 100).toFixed(0)}%`;
  });
  console.log(`${room.id} ok: nothing changes at ${(nothing * 100).toFixed(0)}% of the cuts; wins: ${results.join(', ')}`);
}
