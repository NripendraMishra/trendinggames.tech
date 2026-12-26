// The small scares: rare, harmless, never near her or in a hunt, never twice at one doorway, and never seen to come. And that she leaves the thief in peace after much fear.
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createNight } from '../src/night.js';
import { HER_WAY } from '../src/scares.js';
import { playNight } from './players.mjs';
import { playAll } from './side-by-side.mjs';
import { apart, dice, mean, STILL, towards } from './wanderer.mjs';

const DT = 1 / 60;
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };
const FAR = { x: -5, z: 20, yaw: 0 }; // the child's room
const HALL = { x: 1.2, z: 11.6, yaw: Math.PI / 2 }; // with the back to the sitting room

/** A night with many scares, the thief in the hall, all doors shut but the one to the sitting room; she stands far away. */
function haunted(seed, thief = HALL, her = FAR) {
  const night = createNight({ isUnlocked: true, scares: 20 }, dice(seed));
  night.thief.standAt(thief);
  night.mistress.standAt(her, 1000);
  night.doors.find(({ plan }) => plan.id === 'hall-sitting').push(thief);
  return night;
}
/** Lets time pass until something happens. Returns [[what, detail]]. */
function pass(night, seconds, until = '', yaw = night.thief.yaw) {
  const all = [];
  for (let t = 0; t < seconds; t += DT) {
    const now = night.step(DT, { ...STILL, yaw });
    all.push(...now);
    if (now.some(([what]) => what === until)) break;
  }
  return all;
}
const has = (all, what) => all.some(([name]) => name === what);
const off = (thief, place) => Math.abs(Math.atan2(Math.sin(towards(thief, place) - thief.yaw), Math.cos(towards(thief, place) - thief.yaw)));

if (isMainThread) await check();
else parentPort.postMessage(workerData.map(([kind, seed]) => playNight(kind, seed, { scares: 1 }).scares));

async function check() {
  // 1. She stands behind their back, and is gone as soon as they have seen her.
  {
    const night = haunted(5);
    expect(has(pass(night, 30, 'appears'), 'appears'), 'she stands in the doorway behind the thief');
    const { ghost } = night;
    pass(night, 3);
    expect(night.ghost === ghost && night.flame === 1, 'as long as nobody looks she stays');
    const seen = pass(night, 5, 'vanishes', towards(night.thief, ghost));
    expect(has(seen, 'vanishes'), 'seen, she goes');
    let darkest = 1;
    let flameThen = 1;
    for (let t = 0; t < 1.5; t += DT) {
      const wasThere = night.ghost !== null;
      pass(night, DT);
      darkest = Math.min(darkest, night.flame);
      if (wasThere && !night.ghost) flameThen = night.flame;
    }
    expect(flameThen < 0.1 && darkest < 0.1 && night.flame === 1, `she vanishes while the flame is down (${flameThen.toFixed(2)}), and it comes back`);
  }
  {
    const night = haunted(5);
    pass(night, 30, 'appears');
    night.mistress.hunt(night.thief);
    pass(night, DT * 2);
    expect(night.ghost === null, 'as soon as the real one hunts, the other one is gone');
    const other = haunted(5);
    pass(other, 30, 'appears');
    other.candle.blowOut();
    pass(other, DT * 2);
    expect(other.ghost === null, 'and without a flame');
  }

  // 2. A door opens by itself, slowly, into the room where the thief is; it wakes nobody.
  {
    const night = haunted(5, { x: 2.6, z: 11.5, yaw: 0.25 });
    night.mistress.standAt({ x: 9.9, z: 1.1, yaw: 0 }, 1000);
    const all = pass(night, 40, 'opensItself');
    const [, door] = all.at(-1);
    expect(has(all, 'opensItself') && door.plan.rooms.includes('hall') && off(night.thief, door.plan) < 0.7, `${door?.plan?.id} opens before the eyes of the thief`);
    let seconds = 0;
    for (; door.isMoving && seconds < 20; seconds += DT) all.push(...pass(night, DT));
    expect(seconds > 3.5 && seconds < 6 && door.isToOpen, `in ${seconds.toFixed(1)} s`);
    expect(!has(all, 'heard') && !has(all, 'door'), 'she does not hear it');
    door.push(night.thief);
    let shuts = 0;
    for (; !door.isShut && shuts < 9; shuts += DT) pass(night, DT);
    expect(shuts < 1.5, 'a hand shuts it as fast as any other');
  }

  // 3. Never without being asked for, never while she is near.
  {
    const near = haunted(7, HALL, { x: 9.5, z: 9, yaw: Math.PI });
    near.mistress.step = () => {};
    expect(!pass(near, 60).some(([what]) => ['appears', 'opensItself'].includes(what)), `nothing while she is ${apart(near.mistress, near.thief).toFixed(0)} m away`);
    const plain = createNight({ isUnlocked: true }, dice(5));
    plain.mistress.standAt(FAR, 1000);
    expect(!pass(plain, 90).some(([what]) => ['appears', 'opensItself'].includes(what)), 'nothing in nights without the wish');
  }

  // 4. She rests after much fear, but not after the fourth theft.
  for (const [thefts, rests] of [[2, true], [4, false]]) {
    const night = createNight({ isUnlocked: true }, dice(9));
    const { mistress, thief } = night;
    mistress.provoke(thefts);
    thief.standAt({ x: 1, z: 13.9, yaw: 0 });
    night.candle.blowOut();
    const nook = { room: 'hall', front: { x: 1, z: 13.9 } }; // out of her sight, as in a hiding place
    mistress.standAt({ x: 4, z: 11, yaw: 0 }, 45);
    const hidden = { ...thief, speed: 0 };
    for (let t = 0; t < 46; t += DT) mistress.step(DT, hidden, false, nook);
    let [t, stands] = [0, 0];
    for (; t < 80; t += DT) {
      mistress.step(DT, hidden, false, nook);
      if (mistress.mood === 'stands' && apart(mistress, thief) > 8) stands += DT;
      else if (stands < 30) stands = 0;
    }
    expect(rests === stands > 30, `after ${thefts} thefts and 45 s of fear she ${stands > 30 ? 'stands far away for a while' : 'does not rest'}`);
  }

  // 5. In whole nights: a few of them, each at another doorway, and always fair.
  const nights = (await playAll(import.meta.url, Array.from({ length: 24 }, (_, i) => [i % 2 ? 'careful' : 'newcomer', 101 + i * 13]), 8));
  const all = nights.flat();
  const kinds = (what) => all.filter((one) => one.what === what);
  expect(all.length > 0 && all.filter(({ what }) => what !== 'vanishes').every(({ metres }) => metres > HER_WAY), `she herself was always more than ${HER_WAY} m away when one began`);
  expect(kinds('appears').every(({ aside, climb }) => aside > 1.2 && climb < 1), 'nobody ever saw her come');
  expect(nights.every((night) => { const at = night.filter(({ what }) => what !== 'appears').map(({ door }) => door); return new Set(at).size === at.length; }), 'never twice at one doorway in a night');
  const count = mean(nights.map((night) => night.filter(({ what }) => what !== 'appears').length));
  expect(count > 0.8 && count < 5, `${count.toFixed(1)} a night: ${kinds('vanishes').length} times she stood there, ${kinds('opensItself').length} doors opened, in ${nights.length} nights`);

  if (faults.length) process.exit(1);
  console.log('Rare, and only to frighten.');
}
