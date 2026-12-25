// The chain of clues: a bot that knows it goes from clue to clue, unlocks the doors and gets out with all four things. Nothing can be
// had too early, the witch whispers the right thing to who does not get on, and the mistress never goes behind a locked door.
import { WANTED } from '../src/chain.js';
import { roomsWithin } from '../src/locks.js';
import { createNight } from '../src/night.js';
import { DOORS, roomAt, roomOf, START } from '../src/plan.js';
import { findInReach } from '../src/reach.js';
import { isBetween, wayOut } from '../src/solids.js';
import { EYES, RADIUS } from '../src/walker.js';
import { createWays } from '../src/ways.js';
import { WORDS } from '../src/words.js';

const DT = 1 / 60;
const STILL = { ahead: 0, aside: 0, isRunning: false, yaw: 0, pitch: 0 };
const ROUTE = ['clock', 'library-key', 'diary', 'comb', 'drawer', 'attic-key', 'doll', 'ring', 'main-key', 'exit'];
const CANDLE = 15 * 60; // seconds
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };
const dice = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const towards = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));

/** A night without her. */
function quiet() {
  const night = createNight({}, dice(3));
  Object.assign(night.mistress, { step() {}, hear() {} });
  night.step(DT, STILL);
  return night;
}
const ways = createWays(quiet().walls, RADIUS + 0.04);
const lookAt = (from, find) => ({ yaw: towards(from, find), pitch: Math.atan2((find.low + find.high) / 2 - EYES, apart(from, find)) });
const findOf = (night, id) => night.finds.find((one) => one.id === id);

/** Free places from which the hand gets the thing and the eyes see it. */
function placesFor(night, find) {
  const places = [];
  const room = roomOf(find.room);
  const inTheWay = night.walls.filter((box) => !wayOut(box, find.x, find.z, 0.12)); // not what it lies in or on
  for (let x = find.x - 1.8; x <= find.x + 1.8; x += 0.1) for (let z = find.z - 1.8; z <= find.z + 1.8; z += 0.1) {
    const eye = { x, z, height: EYES };
    if (roomAt(x, z) !== room || !ways.isFree(x, z)) continue;
    const others = night.finds.filter((one) => night.chain.canUse(one));
    if (findInReach({ ...eye, ...lookAt(eye, find) }, room, others) === find && !isBetween(eye, find, Math.max(find.high, 1.2), inTheWay)) places.push({ x, z });
  }
  return places;
}

/** Walks there, opens and unlocks what is in the way. Returns the seconds, or Infinity when it does not arrive. */
function goTo(night, target, isRunning) {
  const { thief } = night;
  let way = [];
  for (let t = 0; t < 90; t += DT) {
    if (apart(thief, target) < 0.12) return t;
    if (Math.floor(t * 2) !== Math.floor((t - DT) * 2)) way = ways.to(thief, target, night.doors.filter((door) => (door.isLocked && !night.chain.hasKey(door.plan.lock)) || (door.isToOpen && !door.isMoving)).map((door) => door.leaf()));
    while (way.length > 1 && apart(way[0], thief) < 0.15) way.shift();
    if (!way.length || (way.length === 1 && apart(way[0], thief) < 0.05)) return Infinity;
    const hand = Boolean(night.reach && !night.reach.isToOpen && apart(night.reach.plan, thief) < 1.1);
    night.step(DT, { ...STILL, yaw: towards(thief, way[0]), ahead: 1, isRunning, hand });
  }
  return Infinity;
}

/** Uses the thing before the thief. Returns what happened. */
function use(night, find) {
  const look = lookAt(night.thief, find);
  night.step(DT, { ...STILL, ...look });
  if (night.find !== find) return [];
  const all = night.step(DT, { ...STILL, ...look, hand: true });
  for (let t = 0; t < 1; t += DT) night.step(DT, { ...STILL, ...look });
  return all;
}

// 1. The whole chain, walking and running.
for (const isRunning of [false, true]) {
  const night = quiet();
  let seconds = 0;
  const story = [];
  for (const id of ROUTE) {
    const find = findOf(night, id);
    const places = placesFor(night, find).sort((a, b) => apart(a, find) - apart(b, find));
    if (!isRunning) expect(places.length > 3, `${id}: ${places.length} places to stand and reach it`);
    const place = places[Math.floor(places.length / 3)];
    const needed = place ? goTo(night, place, isRunning) : Infinity;
    if (needed === Infinity) { expect(false, `${id}: the bot gets there`); break; }
    const happened = use(night, find).map(([what, detail]) => `${what} ${detail ?? ''}`.trim());
    seconds += needed + 1;
    story.push(`${id} ${seconds.toFixed(0)} s`);
    const wanted = { case: `opened ${id}`, find: `found ${id}`, exit: 'over' }[find.kind];
    if (!happened.includes(wanted)) { expect(false, `${id}: ${wanted}, but ${happened}`); break; }
  }
  expect(night.phase === 'over' && night.isOut && night.chain.wanted === WANTED.length, `${isRunning ? 'running' : 'walking'}: out with all four things. ${story.join(', ')}`);
  expect(seconds < CANDLE * 0.6, `the way alone takes ${Math.round((seconds / CANDLE) * 100)}% of the candle`);
  if (isRunning) {
    night.begin();
    expect(night.phase === 'free' && !night.isOut && night.chain.has.size === 0 && night.doors.every((door) => door.isLocked === Boolean(door.plan.lock)), 'a new night begins with nothing, and with locked doors');
  }
}

// 2. Nothing too early.
{
  const night = quiet();
  const within = roomsWithin('hall', night.doors);
  const shut = ['library', 'attic-stairs', 'attic', 'cellar-stairs', 'cellar'];
  expect(shut.every((id) => !within.has(id)) && within.size === 15 - shut.length, `without keys one gets into ${within.size} of 15 rooms`);
  const needs = { library: ['library-key'], attic: ['attic-key'], cellar: ['doll'] };
  for (const [lock, keys] of Object.entries(needs)) expect(keys.every((id) => { const { room } = findOf(night, id); return roomsWithin('hall', night.doors.map((door) => ({ ...door, plan: door.plan, isLocked: door.plan.lock === lock }))).has(room); }), `the key of the ${lock} does not lie behind its own door`);
  expect(!night.finds.filter((one) => night.chain.canUse(one)).some(({ within: box }) => box), 'what lies in a shut case cannot be taken');
  for (const plan of DOORS.filter(({ lock }) => lock)) {
    const door = night.doors.find((one) => one.plan === plan);
    const side = within.has(plan.rooms[0]) ? roomOf(plan.rooms[0]) : roomOf(plan.rooms[1]);
    const place = [0.8, -0.8].map((away) => (plan.across === 'x' ? { x: plan.x + away, z: plan.z } : { x: plan.x, z: plan.z + away })).find(({ x, z }) => roomAt(x, z) === side);
    night.thief.standAt({ ...place, yaw: towards(place, plan) });
    night.step(DT, { ...STILL, yaw: night.thief.yaw });
    const happened = night.step(DT, { ...STILL, yaw: night.thief.yaw, hand: true });
    expect(happened.some(([what, lock]) => what === 'locked' && lock === plan.lock) && door.isShut && !door.isToOpen, `${plan.id} stays shut without the key`);
  }
  night.thief.standAt(START);
  const exit = findOf(night, 'exit');
  const places = placesFor(night, exit);
  expect(goTo(night, places[places.length >> 1], false) < 10 && use(night, exit).some(([what, lock]) => what === 'locked' && lock === 'main'), 'the main door is locked at first');
  night.chain.has.add('main-key').add('diary');
  expect(use(night, exit).some(([what, count]) => what === 'refused' && count === 1) && night.phase === 'free', 'and with its key but only one of the four things the thief stays inside');
}

// 3. The witch whispers.
{
  const night = quiet();
  const wait = (seconds) => { const all = []; for (let t = 0; t < seconds; t += DT) for (const [what, id] of night.step(DT, STILL)) if (what === 'whisper') all.push([id, t]); return all; };
  const first = wait(250);
  expect(first.length === 2 && first.every(([id]) => id === 'library-key') && Math.abs(first[0][1] - 120) < 1, 'stuck for two minutes: she tells where the first key is, and again after two more');
  night.chain.use(findOf(night, 'clock'));
  night.chain.use(findOf(night, 'library-key'));
  night.candle.blowOut();
  expect(wait(130).length === 0, 'without a flame she is silent');
  night.candle.use();
  const [next] = wait(3);
  expect(next?.[0] === 'diary', 'and speaks when it burns again: about the next thing');
  const ids = night.finds.filter(({ kind }) => kind === 'find').map(({ id }) => id);
  expect(ids.every((id) => WORDS.found[id] && WORDS.whisper[id]) && WORDS.whisper.exit && WANTED.every((id) => WORDS.list[id]) && DOORS.every(({ lock }) => !lock || (WORDS.lockedOut[lock] && WORDS.keyNames[lock])), 'there are words for everything');
}

// 4. The mistress and the locks. The thief stands somewhere and never moves.
{
  const visited = new Set();
  const wrong = new Set();
  for (const [seed, place] of [[2, { x: 1, z: 13.9 }], [5, { x: -2.6, z: 13.9 }], [9, { x: 5.6, z: 6.2 }]]) {
    const night = createNight({}, dice(seed));
    for (let t = 0; t < 400; t += DT) {
      night.thief.standAt({ ...place, yaw: 0 });
      if (night.phase !== 'free') night.begin();
      night.step(DT, STILL);
      const room = roomAt(night.mistress.x, night.mistress.z);
      if (!room) continue;
      visited.add(room.id);
      if (!roomsWithin('hall', night.doors).has(room.id)) wrong.add(room.id);
    }
  }
  expect(visited.size >= 7 && wrong.size === 0, `she roams ${[...visited].join(', ')}${wrong.size ? `, and wrongly ${[...wrong]}` : ', and goes behind no locked door'}`);
}

if (faults.length) { console.error(`\n${faults.join('\n')}`); process.exit(1); }
console.log('The chain holds: every clue leads to the next one, and the last one out.');
