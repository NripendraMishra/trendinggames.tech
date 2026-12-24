// The rules of a night, and bots that play all five: a careful player gets through, a careless one does not, and every
// night is harder than the one before.
import assert from 'node:assert/strict';
import { createNight, CUTS, MISTAKES, planNight } from '../src/night.js';
import { createPower } from '../src/power.js';
import { nightAfter, NIGHTS } from '../src/nights.js';
import { WORDS } from '../src/words.js';

const DT = 1 / 10;
const ROUNDS = 1500;
const LAST_MOMENTS = ['caught', 'failing', 'gone', 'scream', 'black', 'lost'];

function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Checks one night and its room; returns how often nothing changes, and the middle level of what does. */
function checkNight({ room: { id, things, leaves, changes }, hiding }) {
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
  let levels = 0;
  let count = 0;
  for (let seed = 0; seed < ROUNDS; seed++) {
    const { cuts, spare } = planNight(changes, hiding, randomFrom(seed));
    assert.equal(cuts.length, CUTS);
    assert.ok(cuts[0], 'the first cut always changes something');
    assert.ok(!cuts.some((cut, i) => i && !cut && !cuts[i - 1]), 'nothing changed twice running');
    const real = cuts.filter(Boolean);
    assert.equal(new Set([...real, spare]).size, real.length + 1, 'every change comes once a night');
    assert.ok(real.every((cut, i) => !i || real[i - 1].level <= cut.level), 'it never gets easier');
    nothing += CUTS - real.length;
    count += real.length;
    for (const change of real) {
      seen.add(change.id);
      levels += change.level;
    }
  }
  assert.equal(seen.size, changes.length, 'a change never comes');
  return { nothing: nothing / ROUNDS / CUTS, level: levels / count };
}

/** bot(night, random, names of the things, seconds to search) returns { wait (seconds), act() } for one search. */
function play({ room: { things, leaves, changes }, search, hiding }, bot, seed) {
  const names = [...Object.keys(leaves), ...things.map(({ prop }) => prop)];
  const random = randomFrom(seed);
  let darks = 0;
  const power = createPower();
  const night = createNight({ power, changes, search, hiding, random, onDark(change, mistakes) {
    darks += 1;
    assert.ok(!(change?.id === 'door' && mistakes === MISTAKES - 1), 'the door opens while she stands in it');
    assert.ok(mistakes < MISTAKES || change === null, 'nothing else changes once she is in the room');
  } });
  let seconds = 0;
  let plan = null;
  const phases = [];
  while (night.phase !== 'won' && night.phase !== 'lost') {
    night.step(DT);
    seconds += DT;
    if (night.phase !== phases.at(-1)) phases.push(night.phase);
    if (LAST_MOMENTS.slice(1, -1).includes(night.phase)) assert.ok(power.isDark || night.phase === 'failing', 'the light is back before she is through');
    assert.ok(seconds < 400, 'the night never ends');
    if (night.phase !== 'search') {
      const { mistakes, found } = night;
      night.sayFine();
      night.point(changes[0].things[0]);
      assert.deepEqual([night.mistakes, night.found], [mistakes, found], 'an answer counted outside the search');
      plan = null;
      continue;
    }
    plan ??= { ...bot(night, random, names, search), since: seconds };
    if (seconds - plan.since >= plan.wait) plan.act();
  }
  assert.equal(night.phase === 'lost', night.mistakes === MISTAKES);
  if (night.phase === 'lost') assert.deepEqual(phases.slice(-LAST_MOMENTS.length), LAST_MOMENTS);
  else assert.ok(!phases.includes('scream'), 'she screams at a winner');
  assert.equal(night.found + night.missed.length, night.cut, 'every cut is either found or missed');
  assert.equal(darks, night.cut + (night.phase === 'lost' ? 1 : 0));
  if (night.phase === 'won') assert.equal(night.minutes, 360, 'the morning is at 6');
  return night.phase === 'won';
}

const anything = (names, random) => names[Math.floor(random() * names.length)];

/** Sees a change after a while, the longer the harder it is to see (level 1 to 3); without one in time it says all is fine. */
const looks = (secondsToSee, ghosts) => (night, random, names, search) => {
  const lastMoment = search - 1;
  const seenAt = night.change ? 1 - Math.log(random()) * secondsToSee[night.change.level - 1] : Infinity;
  if (seenAt < lastMoment) return { wait: seenAt, act: () => night.point(night.change.things[0]) };
  const isGhost = random() < ghosts;
  return { wait: lastMoment, act: () => (isGhost ? night.point(anything(names, random)) : night.sayFine()) };
};
// The two in the middle see about 90% and 65% of the changes in the 15 seconds of the first night.
const BOTS = { // the least and the most it may win, on the first night and on the last
  'sees all': [looks([0, 0, 0], 0), [1, 1], [1, 1]],
  careful: [looks([4, 6, 9], 0.1), [0.85, 1], [0.6, 0.85]],
  'half asleep': [looks([8, 13, 20], 0.35), [0.2, 0.6], [0, 0.2]],
  'clicks anything': [(night, random, names) => ({ wait: 1, act: () => night.point(anything(names, random)) }), [0, 0.01], [0, 0.01]],
  'always says fine': [(night) => ({ wait: 1, act: () => night.sayFine() }), [0, 0], [0, 0]],
  'does nothing': [() => ({ wait: Infinity, act() {} }), [0, 0], [0, 0]],
};

const rooms = NIGHTS.map(({ room }) => room);
const ids = rooms.flatMap(({ changes }) => changes.map(({ id }) => id)).filter((id) => id !== 'door');
assert.equal(new Set(ids).size, ids.length, 'two rooms share the words of a change');
assert.ok(rooms.every(({ id }) => WORDS.rooms[id]), 'a room has no name');

assert.equal(NIGHTS.length, 5);
assert.deepEqual([0, 1, 2, 3, 4].map((at) => nightAfter(at, 'won')), [1, 2, 3, 4, 0], 'a night won leads to the next');
assert.deepEqual([0, 1, 2, 3, 4].map((at) => nightAfter(at, 'lost')), [0, 1, 2, 3, 4], 'a night lost comes again');

let before = null;
NIGHTS.forEach((night, i) => {
  const { nothing, level } = checkNight(night);
  if (before) assert.ok(night.search < before.search && level > before.level, `night ${i + 1} is no harder than the one before`);
  before = { search: night.search, level };
  console.log(`night ${i + 1} ok (${night.room.id}): ${night.search} s to find it, level ${level.toFixed(2)}, nothing changes at ${(nothing * 100).toFixed(0)}% of the cuts`);
});
for (const [name, [bot, first, last]] of Object.entries(BOTS)) {
  const wins = NIGHTS.map((night) => Array.from({ length: ROUNDS }, (_, seed) => play(night, bot, seed + 7)).filter(Boolean).length / ROUNDS);
  const tries = wins.reduce((sum, won) => sum + 1 / won, 0);
  console.log(`${name} wins ${wins.map((won) => `${(won * 100).toFixed(0)}%`).join(', ')}${tries < 1000 ? `; ${tries.toFixed(1)} nights to get through all five` : ''}`);
  for (const [at, [least, most]] of [[0, first], [NIGHTS.length - 1, last]]) assert.ok(wins[at] >= least && wins[at] <= most, `${name} wins ${wins[at]} of night ${at + 1}, should be ${least} to ${most}`);
  if (['careful', 'half asleep'].includes(name)) assert.ok(wins.every((won, i) => !i || won < wins[i - 1] + 0.01), `${name}: a later night is easier`);
}
