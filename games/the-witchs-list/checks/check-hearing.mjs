// Can the ear be trusted? Sounds come through the doors and can be followed to where they are, the floor is known everywhere, every
// file is there, a door tells once when it has fallen shut, and the noises of the house keep still while the mistress is near.
import { existsSync, readFileSync } from 'node:fs';
import { createAmbience, SOURCES } from '../src/ambience.js';
import { createDoor } from '../src/door.js';
import { underfoot } from '../src/floors.js';
import { hearingOf } from '../src/hearing.js';
import { createNight } from '../src/night.js';
import { DOORS, roomAt, roomOf, ROOMS, START } from '../src/plan.js';
import { solidsOfHouse, wayOut } from '../src/solids.js';
import { APART, createUnease, FROM, HER_WAY, NOISES } from '../src/unease.js';
import { RADIUS } from '../src/walker.js';
import { createWays } from '../src/ways.js';

const faults = [];
const check = (isRight, what) => { console.log(isRight ? 'ok   ' : 'FAULT', what); if (!isRight) faults.push(what); };
const DT = 1 / 60;
const dice = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const facing = ({ x, z }, yaw = 0) => ({ x, z, yaw });

// 1. The clock that holds the first key.
const clock = SOURCES.find(({ name }) => name === 'tall-clock');
const doors = DOORS.map(createDoor);
const atStart = hearingOf(clock, facing(START), doors);
check(atStart.isApart && atStart.metres < 15, `the tall clock is heard faintly at the main door (${atStart.metres.toFixed(1)} of 20 m)`);
const sitting = DOORS.find(({ id }) => id === 'hall-sitting');
const towards = Math.atan2(-(sitting.x - START.x), -(sitting.z - START.z)) - START.yaw;
check(Math.abs(atStart.turn - towards) < 0.01, 'and it comes from the door of the sitting room');
doors[0].push(START);
for (let t = 0; t < 2; t += DT) doors[0].step(DT);
const opened = hearingOf(clock, facing(START), doors);
check(atStart.metres - opened.metres > 3, `clearer when that door stands open (${opened.metres.toFixed(1)} m)`);

// 2. Followed by ear alone, it is found from every room; and nowhere does it jump.
const solids = solidsOfHouse();
const ways = createWays(solids, RADIUS + 0.05);
const open = DOORS.map((plan) => ({ ...createDoor(plan), isShut: false }));
let steepest = 0;
const lost = [];
for (const room of ROOMS) {
  const from = ways.to({ x: 10, z: 13 }, { x: (room.x[0] + room.x[1]) / 2, z: (room.z[0] + room.z[1]) / 2 }).at(-1);
  if (!from) { lost.push(room.id); continue; }
  const way = [from, ...ways.to(from, { x: clock.x + 0.2, z: clock.z + 0.75 })];
  let before = null;
  const start = hearingOf(clock, facing(from), open).metres;
  for (let i = 1; i < way.length; i++) {
    const long = Math.hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z);
    for (let s = 0; s <= long; s += 0.05) {
      const share = long ? s / long : 0;
      const { metres } = hearingOf(clock, facing({ x: way[i - 1].x + (way[i].x - way[i - 1].x) * share, z: way[i - 1].z + (way[i].z - way[i - 1].z) * share }), open);
      if (before !== null) steepest = Math.max(steepest, Math.abs(metres - before));
      before = metres;
    }
  }
  if (!(before < 1.2) || before > start) lost.push(`${room.id} ${before}`);
}
check(!lost.length, `who follows it finds it, from all ${ROOMS.length} rooms ${lost.join(', ')}`);
check(steepest < 0.6, `and it never jumps on the way (${steepest.toFixed(2)} m at 5 cm)`);

// 3. Every place where one can stand has a floor and an ear.
const floors = new Map();
const deaf = [];
for (const room of ROOMS) {
  for (let x = room.x[0]; x <= room.x[1]; x += 0.2) for (let z = room.z[0]; z <= room.z[1]; z += 0.2) {
    if (solids.some((box) => wayOut(box, x, z, RADIUS))) continue;
    const floor = underfoot(x, z, room);
    floors.set(room.id, (floors.get(room.id) ?? new Set()).add(floor));
    if (!SOURCES.every((source) => Number.isFinite(hearingOf(source, facing({ x, z }), doors).metres))) deaf.push(room.id);
  }
}
check(!deaf.length, `everything can be heard from everywhere ${[...new Set(deaf)].join(', ')}`);
const has = (id, ...wanted) => [...(floors.get(id) ?? [])].sort().join() === wanted.sort().join();
check(has('hall', 'wood', 'carpet') && has('kitchen', 'stone') && has('store', 'stone') && has('cellar', 'stone') && has('cellar-stairs', 'stone') && has('stairs', 'wood', 'carpet') && has('attic', 'wood') && has('library', 'wood', 'carpet'), 'wood, stone and carpet where they are seen');

// 4. The files.
const listed = ['../src/foley.js', '../src/place-sounds.js'].map((file) => readFileSync(new URL(file, import.meta.url), 'utf8')).join('');
const { FOLEY } = await import('../src/foley.js');
const { ENDLESS } = await import('../src/place-sounds.js');
const { VALUABLES } = await import('../src/loot.js');
const names = [...FOLEY, ...ENDLESS, ...Object.values(NOISES).flat()];
const missing = names.filter((name) => !existsSync(new URL(`../public/sounds/${name}.mp3`, import.meta.url)));
check(!missing.length, `${new Set(names).size} files are there ${missing.join(', ')}`);
const played = [...listed.matchAll(/play\('([\w-]+)'/g)].map(([, name]) => name);
check(played.every((name) => names.includes(name)) && Object.keys(VALUABLES).every((what) => names.includes(what) || what === 'pearls'), 'and nothing else is asked for');
check(SOURCES.every(({ name }) => ENDLESS.includes(name)), 'every place that sounds has its loudness');

// 5. A door is told of twice: when it is pushed, and when it has fallen shut.
{
  const night = createNight({}, dice(7));
  const door = night.doors[0];
  const told = [];
  const still = { ahead: 0, aside: 0, yaw: 0, pitch: 0 };
  const wait = (seconds) => { for (let t = 0; t < seconds; t += DT) told.push(...night.step(DT, still).filter(([what, one]) => what === 'fellShut' && one === door)); };
  door.push(night.thief); wait(1.5);
  const whileOpen = told.length;
  door.push(night.thief); wait(3);
  check(whileOpen === 0 && told.length === 1, 'a door falls shut once, and not while it opens');
}

// 6. The house stirs by itself, but never to hide her or to feign her.
const unease = createUnease(dice(11));
const ear = { ...facing(START) };
const at = [];
let wasNear = 0;
for (let t = 0; t < 3600; t += DT) {
  const minute = Math.floor(t / 60) % 4; // near, hunting, and twice nothing
  const distance = minute === 0 ? HER_WAY - 1 : 20;
  const noise = unease.step(DT, ear, doors, distance, minute === 1);
  if (!noise) continue;
  at.push(t);
  if (minute < 2) wasNear += 1;
  if (!(noise.isApart && noise.metres > FROM.least && noise.metres < FROM.most)) faults.push(`a noise ${noise.metres} m away`);
}
const gaps = at.slice(1).map((t, i) => t - at[i]);
check(wasNear === 0, 'no noise while she is near or hunts');
check(at.length >= 15 && Math.min(...gaps) >= APART.least, `${at.length} in an hour of which half was hers, never less than ${Math.min(...gaps).toFixed(0)} s apart`);
const heardFrom = ROOMS.filter((room) => {
  const free = createUnease(dice(3 + room.id.length));
  const place = facing({ x: (room.x[0] + room.x[1]) / 2, z: (room.z[0] + room.z[1]) / 2 });
  for (let t = 0; t < 1200; t += 0.5) if (free.step(0.5, place, doors, 99, false)) return true;
  return false;
});
check(heardFrom.length === ROOMS.length, `in every room one hears some, all doors shut (${heardFrom.length} of ${ROOMS.length})`);

const ambience = createAmbience();
ambience.step(DT, facing({ x: roomOf('cellar').x[0] + 1, z: roomOf('cellar').z[1] - 1 }), doors);
check(!ambience.heard.find(({ name }) => name === 'drip').isApart && roomAt(clock.x, clock.z).id === 'sitting-room', 'the water drips in the cellar, the clock ticks in the sitting room');

console.log(faults.length ? `\n${faults.join('\n')}` : 'What one hears is true.');
process.exit(faults.length ? 1 : 0);
