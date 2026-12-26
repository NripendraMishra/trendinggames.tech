// The bag: heavier is louder, what is thrown lies where the hand gets it and draws her there, and who is caught finds the bag where it happened.
import { createBag } from '../src/bag.js';
import { VALUABLES } from '../src/loot.js';
import { createNight } from '../src/night.js';
import { DOORS, roomAt, roomOf, ROOMS } from '../src/plan.js';
import { findInReach } from '../src/reach.js';
import { isBetween, wayOut } from '../src/solids.js';
import { EYES, RADIUS } from '../src/walker.js';
import { createWays } from '../src/ways.js';
import { apart, dice, play, STILL, towards } from './wanderer.mjs';

const DT = 1 / 60;
const AWAY = { x: 19, z: 27, yaw: 0 };
const faults = [];
const expect = (isSo, what) => { console.log(`${isSo ? 'ok   ' : 'WRONG'} ${what}`); if (!isSo) faults.push(what); };
const things = (what, count) => Array.from({ length: count }, () => ({ what, prop: `loot/${what}`, kind: 'valuable', turn: 0 }));
const ways = createWays(createNight().walls, RADIUS + 0.05);
const lookAt = (from, thing) => ({ yaw: towards(from, thing), pitch: Math.atan2((thing.low + thing.high) / 2 - EYES, apart(from, thing)) });

/** A night with nothing in the house but what is in the bag, and with her far away and deaf unless she is wanted. */
function nightWith(load, { her = null, at = null } = {}) {
  const night = createNight({ isUnlocked: true }, dice(5));
  night.lying.length = 0;
  night.bag.put(load);
  if (her) night.mistress.standAt(her, 1000);
  else {
    Object.assign(night.mistress, { step() {}, hear() {} });
    night.mistress.standAt(AWAY, 1000);
  }
  if (at) {
    night.thief.standAt({ yaw: 0, ...at });
    night.room = roomAt(at.x, at.z);
  }
  return night;
}

/** Lets time pass. Returns everything that happened. */
function pass(night, seconds, controls = {}) {
  const all = [];
  for (let t = 0; t < seconds; t += DT) all.push(...night.step(DT, { ...STILL, yaw: night.thief.yaw, pitch: night.thief.pitch, ...controls, throw: t === 0 && controls.throw, hand: t === 0 && controls.hand }));
  return all;
}

/** A place from where the hand gets a thing, or undefined. */
function placeFor(thing, { walls, lying }) {
  const inTheWay = walls.filter((box) => !wayOut(box, thing.x, thing.z, 0.1));
  for (let far = 0.5; far < 1.5; far += 0.1) for (let turn = 0; turn < 6.3; turn += 0.35) {
    const eye = { x: thing.x + far * Math.sin(turn), z: thing.z + far * Math.cos(turn), height: EYES };
    if (roomAt(eye.x, eye.z)?.id !== thing.room || !ways.isFree(eye.x, eye.z) || isBetween(eye, thing, 1.2, inTheWay)) continue;
    if (findInReach({ ...eye, ...lookAt(eye, thing) }, roomOf(thing.room), lying) === thing) return eye;
  }
}

// 1. What is in it.
{
  const bag = createBag();
  bag.put(things('coins', 1));
  bag.put(things('lion', 2));
  expect(bag.weight === 18.6 && bag.worth === 1050 && bag.fullness > 0.9 && bag.takeLast().what === 'lion' && bag.worth === 550, 'the bag knows its weight and its worth, and what came last');
  bag.put(things('lion', 30));
  expect(bag.fullness === 1 && bag.things.length === 32, 'it is never too full for more');
  const sorted = Object.values(VALUABLES).filter(({ isRare }) => !isRare).sort((a, b) => a.size - b.size);
  expect(sorted.every((one, i) => !i || one.size === sorted[i - 1].size || (one.worth > sorted[i - 1].worth && one.weight > sorted[i - 1].weight)), 'larger things are worth more and weigh more');
}

// 2. The heavier, the further one hears it.
{
  const farthest = (load, isRunning, at = { x: 1, z: 13.9 }, seconds = 1.5) => {
    const night = nightWith(load, { at });
    let most = 0;
    night.mistress.hear = (_, loud) => { most = Math.max(most, loud); };
    pass(night, seconds, { ahead: 1, isRunning });
    return most;
  };
  const [walk, half, full, run, fullRun] = [farthest([], false), farthest(things('goblet', 12), false), farthest(things('goblet', 40), false), farthest([], true), farthest(things('goblet', 40), true)];
  expect(walk < half && half < full && Math.abs(full - 9.2) < 0.1 && run < fullRun && Math.abs(fullRun - 17) < 0.1, `walking one is heard ${walk}, ${half.toFixed(1)} and ${full} metres away with an empty, a half and a full bag, running ${run} and ${fullRun}`);
  const { carpet } = ROOMS.find(({ id }) => id === 'hall').look;
  const [soft, softRun] = [false, true].map((isRunning) => farthest([], isRunning, { x: carpet.x, z: carpet.z }, 0.6)); // before they are off it
  expect(soft < walk && softRun < run, `on a carpet only ${soft.toFixed(1)} and ${softRun.toFixed(1)}`);
}

// 3. Thrown away: from everywhere, in every direction, it comes to lie on the floor, in nothing, and the hand gets it again.
{
  const random = dice(77);
  const [lost, inside, far] = [[], [], []];
  let count = 0;
  for (const room of ROOMS) for (let i = 0; i < 14; i++) {
    let at;
    do at = { x: room.x[0] + random() * (room.x[1] - room.x[0]), z: room.z[0] + random() * (room.z[1] - room.z[0]) }; while (!ways.isFree(at.x, at.z));
    const what = ['coins', 'goblet', 'lion'][i % 3];
    const night = nightWith(things(what, 1), { at });
    if (i % 2) for (const door of night.doors) door.push(at);
    pass(night, 1.3);
    const all = pass(night, 2, { yaw: random() * 6.28, pitch: (random() - 0.5) * 2, throw: true });
    const [thing] = night.lying;
    count += 1;
    if (!thing || night.bag.things.length || night.flying.length || !all.some(([name]) => name === 'landed')) { lost.push(`${what} in ${room.id}`); continue; }
    far.push(apart(at, thing));
    if (night.walls.some((box) => wayOut(box, thing.x, thing.z, 0.05)) || roomAt(thing.x, thing.z)?.id !== thing.room) inside.push(`${what} in ${thing.room} ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`);
    else if (!placeFor(thing, night)) lost.push(`${what} in ${thing.room} ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`);
  }
  expect(!inside.length, `nothing that is thrown ends up in a wall or a cupboard${inside.length ? `: ${inside.join('; ')}` : ''}`);
  expect(lost.length <= count * 0.02, `${count - lost.length} of ${count} can be taken again${lost.length ? `, not ${lost.join('; ')}` : ''}; they flew up to ${Math.max(...far).toFixed(1)} m`);
}

{
  const night = nightWith([...things('goblet', 6), ...things('coins', 6)], { at: { x: 4.6, z: 13.2 } });
  for (let i = 0; i < 12; i++) pass(night, 0.3, { yaw: 0.35, throw: true });
  pass(night, 2);
  const { lying } = night;
  expect(lying.length === 12 && lying.every((one, i) => lying.slice(i + 1).every((other) => apart(one, other) > 0.2)), 'twelve that are thrown the same way do not lie in one another');
}

// 4. She goes to where it falls, and not to the thief.
{
  const goes = (what) => {
    const night = nightWith(things(what, 1), { her: { x: 8.2, z: 12.9, yaw: 1.57 }, at: { x: 1, z: 13.6 } });
    night.candle.blowOut();
    night.doors.find(({ plan }) => plan.id === 'hall-sitting').push(night.thief);
    pass(night, 1.5);
    night.mistress.standAt({ x: 8.2, z: 12.9, yaw: -1.57 }, 1000);
    pass(night, 0.9, { yaw: 0, pitch: 0, throw: true });
    const [thing] = night.lying;
    let [toIt, toThief] = [Infinity, Infinity];
    for (let t = 0; t < 12; t += DT) {
      pass(night, DT);
      toIt = Math.min(toIt, apart(night.mistress, thing));
      toThief = Math.min(toThief, apart(night.mistress, night.thief));
    }
    return { toIt, toThief };
  };
  const { toIt, toThief } = goes('clock');
  expect(toIt < 2.2 && toThief > toIt, `she comes to ${toIt.toFixed(1)} m from where a clock falls, and not nearer than ${toThief.toFixed(1)} m to the thief`);

  // In a hunt: once she has lost sight of them.
  const lure = (isThrown) => {
    let lured = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const night = nightWith(things('goblet', 1), { her: { x: 9.5, z: 9 + seed * 0.5, yaw: 0 }, at: { x: 5.6, z: 8.2 } });
      night.candle.blowOut();
      night.doors.find(({ plan }) => plan.id === 'hall-sitting').push(night.thief);
      night.mistress.hunt({ x: 6, z: 11.6 });
      pass(night, 1.1);
      const all = pass(night, 1, { yaw: Math.PI, pitch: 0, throw: isThrown });
      const thing = night.lying[0] ?? { x: 5.6, z: 13 };
      let near = Infinity;
      for (let t = 0; t < 6 && night.phase === 'free'; t += DT) { all.push(...pass(night, DT)); near = Math.min(near, apart(night.mistress, thing)); }
      if (near < 1) lured += 1;
    }
    return lured;
  };
  const [without, thrown] = [lure(false), lure(true)];
  expect(thrown > without, `in a hunt she runs to it in ${thrown} of 6, without it she passes there in ${without}`);
}

// 5. Caught: the bag lies where it happened, all of it, and the four things are still theirs.
{
  const load = [...things('coins', 1), ...things('clock', 1), ...things('pearls', 1)];
  const night = nightWith(load, { her: { x: 3, z: 3, yaw: 0 }, at: { x: 3.6, z: 5.9 } });
  night.chain.has.add('diary');
  const { worth } = night.bag;
  night.mistress.hunt(night.thief);
  const where = { ...night.thief };
  const woke = pass(night, 8).find(([what]) => what === 'woke');
  const sack = night.lying.find(({ kind }) => kind === 'sack');
  expect(woke?.[1].hasLostBag && sack?.room === 'kitchen' && apart(sack, where) < 0.5 && night.bag.worth === 0 && night.chain.has.has('diary'), 'she caught them: the bag lies where they stood, the diary is still theirs');
  Object.assign(night.mistress, { step() {}, hear() {} });
  const place = placeFor(sack, night);
  night.thief.standAt({ ...place, yaw: 0 });
  night.room = roomOf('kitchen');
  const took = pass(night, 0.1, { ...lookAt(place, sack), hand: false }).length + pass(night, 0.1, { ...lookAt(place, sack), hand: true }).filter(([what]) => what === 'took').length;
  expect(took >= 1 && night.bag.worth === worth && night.bag.things.length === 3 && !night.lying.includes(sack), 'one reach, and all of it is back');

  const empty = nightWith([], { her: { x: 3, z: 3, yaw: 0 }, at: { x: 3.6, z: 5.9 } });
  empty.mistress.hunt(empty.thief);
  expect(pass(empty, 8).find(([what]) => what === 'woke')?.[1].hasLostBag === false && !empty.lying.length, 'who has nothing loses nothing');

  // In every doorway and hiding place it must be within reach afterwards.
  const [spots, wrong] = [[], []];
  for (const door of DOORS) for (const aside of [-0.05, 0.05]) spots.push({ name: door.id, door, x: door.x + (door.across === 'x' ? aside : 0), z: door.z + (door.across === 'z' ? aside : 0), room: door.rooms[aside < 0 ? 0 : 1] });
  for (const nook of empty.nooks) spots.push({ name: `the hiding place in ${nook.room}`, nook, ...nook.front, room: nook.room });
  for (const spot of spots) {
    const one = nightWith(things('goblet', 2), { her: freeIn(spot.room, spot) });
    if (spot.door) {
      one.doors.find(({ plan }) => plan.id === spot.door.id).push({ x: spot.x, z: spot.z });
      one.thief.standAt({ x: 1, z: 13.9, yaw: 0 });
      pass(one, 1.3);
    }
    one.thief.standAt({ x: spot.x, z: spot.z, yaw: spot.nook ? towards(spot, spot.nook) : 0 });
    one.room = roomOf(spot.room);
    one.mistress.standAt(freeIn(spot.room, spot), 1000);
    if (spot.nook) {
      pass(one, DT);
      one.mistress.certainty = 0.9; // she sees them go in
      pass(one, DT, { hand: true });
    } else one.mistress.hunt(one.thief);
    const isCaught = pass(one, 14).some(([what]) => what === 'caught');
    const bag = one.lying.find(({ kind }) => kind === 'sack');
    if (!isCaught || !bag || !placeFor(bag, one)) wrong.push(`${spot.name}${isCaught ? '' : ' (not caught)'}`);
  }
  expect(!wrong.length, `caught in one of ${spots.length} doorways and hiding places, the bag is within reach${wrong.length ? `, but not: ${wrong.join('; ')}` : ''}`);
}

/** A free place in a room, a few steps from another one. */
function freeIn(id, from) {
  const { x, z } = roomOf(id);
  let best = null;
  for (let a = x[0] + 0.4; a < x[1]; a += 0.2) for (let b = z[0] + 0.4; b < z[1]; b += 0.2) {
    const off = Math.abs(apart({ x: a, z: b }, from) - 2);
    if (roomAt(a, b)?.id === id && ways.isFree(a, b) && (!best || off < best.off)) best = { x: a, z: b, off };
  }
  return { ...best, yaw: towards(best, from) };
}

// 6. The score.
{
  const night = nightWith(things('lion', 2));
  for (const id of ['diary', 'comb', 'doll', 'ring', 'main-key']) night.chain.has.add(id);
  const exit = night.finds.find(({ kind }) => kind === 'exit');
  const place = { x: 3.2, z: 13.9 };
  night.thief.standAt({ ...place, yaw: 0 });
  pass(night, 0.05, lookAt(place, exit));
  pass(night, 0.05, { ...lookAt(place, exit), hand: true });
  pass(night, 20);
  pass(night, 0.05, { give: true });
  pass(night, 20);
  expect(night.phase === 'over' && night.end === 'gave' && night.bag.worth === 1000, 'who gets out has the worth of the bag');
  night.begin();
  expect(night.bag.worth === 0 && night.lying.length === 17 && !night.lying.some(({ kind }) => kind === 'sack'), 'a new night begins with an empty bag');
}

// 7. How much worse it is with a full bag: she comes more often to see what she heard.
{
  const often = (load) => {
    const nights = Array.from({ length: 8 }, (_, i) => play(101 + i * 13, true, 0, load));
    const seconds = nights.reduce((sum, night) => sum + night.seconds, 0);
    return (nights.reduce((sum, { heard }) => sum + heard, 0) / seconds) * 600;
  };
  const [empty, full] = [often([]), often(things('goblet', 25))];
  expect(full > empty, `a bot that wanders about is heard ${empty.toFixed(1)} times in ten minutes, with a full bag ${full.toFixed(1)} times`);
}

if (faults.length) { console.error(`\n${faults.length} faults`); process.exit(1); }
console.log('The bag is worth something, and one pays for it.');
