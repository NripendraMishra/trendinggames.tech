// How dangerous she is after three thefts, and the last way: from the ring in the cellar out of the main door, with her after the thief all the time.
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { createNight } from '../src/night.js';
import { roomAt, ROOMS } from '../src/plan.js';
import { RADIUS } from '../src/walker.js';
import { createWays } from '../src/ways.js';
import { apart, caughtOf, dice, mean, percent, play, STILL, towards } from './wanderer.mjs';

const DT = 1 / 60;
const LIMIT = 900; // seconds of a game: whoever hides is slow, and their candle stands still meanwhile
const SIDE_BY_SIDE = 6;
const GAMES = { careful: 30, headlong: 20 }; // with 14 of them chance alone once made 64% out of 29%
const THINKS = 0.4; // seconds between two thoughts about the way
const CAREFUL = { hides: 12, waits: 12, far: 9 }; // metres: nearer than this they hide from her; seconds she must be further away than far
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };
const plain = createNight();
const ways = createWays(plain.walls, RADIUS + 0.05);
const findOf = (night, id) => night.finds.find((one) => one.id === id);

/** The free place that is nearest to a thing, in its room. */
function placeAt(id) {
  const find = findOf(plain, id);
  let best = null;
  for (let x = find.x - 1.5; x < find.x + 1.5; x += 0.1) for (let z = find.z - 1.5; z < find.z + 1.5; z += 0.1) {
    if (ways.isFree(x, z) && roomAt(x, z)?.id === find.room && (!best || apart(find, { x, z }) < apart(find, best))) best = { x, z };
  }
  return best;
}
const PLACES = Object.fromEntries(['ring', 'main-key', 'exit'].map((id) => [id, placeAt(id)]));

/** The thief takes the ring, then the key, and gets out if they can. Returns { isOut, times (caught), seconds }. */
function escape(seed, canHide) {
  const random = dice(seed * 7 + 3);
  const night = createNight({}, dice(seed));
  const { thief, mistress, hiding, doors, chain } = night;
  for (const id of ['library-key', 'diary', 'comb', 'attic-key', 'doll', 'cellar-key', 'ring']) chain.has.add(id);
  for (const door of doors) door.unlock();
  thief.standAt({ ...PLACES.ring, yaw: 0 });
  const elsewhere = ROOMS.filter(({ id }) => !id.startsWith('cellar'));
  const { x, z } = elsewhere[Math.floor(random() * elsewhere.length)];
  let hers;
  do hers = { x: x[0] + random() * (x[1] - x[0]), z: z[0] + random() * (z[1] - z[0]), yaw: random() * 6 }; while (!ways.isFree(hers.x, hers.z));
  mistress.standAt(hers, 3);
  mistress.provoke(4);
  let [way, goesTo, thinks, busy, safe, mustHide] = [[], null, 0, 1, 0, canHide];

  function wish() {
    const controls = { ...STILL, yaw: thief.yaw, hand: false, candle: false };
    const isHunted = mistress.mood === 'hunts' || mistress.mood === 'startled';
    const distance = apart(mistress, thief);
    if (hiding.nook) {
      safe = night.isApart && distance > CAREFUL.far && !isHunted && mistress.mood !== 'suspects' ? safe + DT : 0;
      if (!hiding.isHidden || safe < CAREFUL.waits) return controls;
      mustHide = false;
      return { ...controls, hand: true };
    }
    if ((busy -= DT) > 0) return controls;
    const hasKey = chain.has.has('main-key');
    mustHide ||= canHide && isHunted && night.isApart && distance < CAREFUL.hides;
    const nook = mustHide && hasKey && (night.isApart || distance > 6) && night.nooks.find(({ room }) => room === night.room.id);
    const goal = nook ? nook.front : PLACES[hasKey ? 'exit' : 'main-key'];
    if (nook && night.nook === nook) {
      safe = 0;
      return { ...controls, hand: true };
    }
    if (nook && apart(goal, thief) < 0.3) return { ...controls, yaw: towards(thief, nook) };
    if (apart(goal, thief) < 0.2) {
      busy = 0.8;
      if (hasKey) goesTo = 'out';
      else chain.use(findOf(night, 'main-key'));
      return controls;
    }
    thinks -= DT;
    if (!way.length || goesTo !== goal || thinks < 0) {
      way = ways.to(thief, goal, doors.filter((door) => door.isToOpen && !door.isMoving).map((door) => door.leaf()));
      [goesTo, thinks] = [goal, THINKS];
    }
    while (way.length > 1 && apart(way[0], thief) < 0.15) way.shift();
    if (!way.length) return controls;
    const hand = Boolean(night.reach && !night.reach.isToOpen && apart(night.reach.plan, thief) < 1.1);
    return { ...controls, yaw: towards(thief, way[0]), ahead: 1, isRunning: true, hand };
  }

  let seconds = 0;
  for (; seconds < LIMIT && night.phase !== 'over' && goesTo !== 'out'; seconds += DT) {
    if (night.phase === 'caught') [way, mustHide] = [[], canHide];
    night.step(DT, wish());
  }
  return { isOut: goesTo === 'out', times: night.times, seconds };
}

const seeds = (count) => Array.from({ length: count }, (_, i) => 101 + i * 13);
const share = (games, is) => mean(games.map((game) => (is(game) ? 1 : 0)));

if (isMainThread) await judge();
else parentPort.postMessage(workerData.map(([seed, canHide]) => escape(seed, canHide)));

/** Plays them on several processors at once. Returns their results in the same order. */
async function playAll(games) {
  const parts = Array.from({ length: SIDE_BY_SIDE }, (_, i) => games.filter((_, k) => k % SIDE_BY_SIDE === i));
  const played = await Promise.all(parts.map((part) => new Promise((resolve, reject) => {
    new Worker(new URL(import.meta.url), { workerData: part }).on('message', resolve).on('error', reject);
  })));
  return games.map((_, k) => played[k % SIDE_BY_SIDE][Math.floor(k / SIDE_BY_SIDE)]);
}

async function judge() {
  const all = await playAll([...seeds(GAMES.careful).map((seed) => [seed, true]), ...seeds(GAMES.headlong).map((seed) => [seed, false])]);
  const [careful, headlong] = [all.slice(0, GAMES.careful), all.slice(GAMES.careful)];
  const out = careful.filter(({ isOut }) => isOut);
  console.log(`who hides: out ${percent(share(careful, ({ isOut }) => isOut))} (never caught ${percent(share(careful, ({ isOut, times }) => isOut && !times))}), dead ${percent(share(careful, ({ times }) => times === 3))}, after ${mean(out.map(({ seconds }) => seconds)).toFixed(0)} s`);
  console.log(`who only runs: out ${percent(share(headlong, ({ isOut }) => isOut))}, dead ${percent(share(headlong, ({ times }) => times === 3))}`);
  expect(share(careful, ({ isOut }) => isOut) >= 0.55, 'the last way can be won by hiding');
  expect(share(careful, ({ isOut }) => isOut) > share(headlong, ({ isOut }) => isOut), 'and better than by running only');

  const hunts = seeds(8).flatMap((seed) => play(seed, true, 3).hunts);
  const hid = hunts.filter((hunt) => hunt.hid);
  expect(hid.length >= 5 && caughtOf(hid) < 0.6, `after three thefts who gets into hiding in a hunt is caught in ${percent(caughtOf(hid))} of ${hid.length}`);

  if (faults.length) { console.error(`\n${faults.join('\n')}`); process.exit(1); }
  console.log('She is worse, but one can still get out.');
}
