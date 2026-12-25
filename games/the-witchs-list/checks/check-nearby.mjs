// Is every room ready before one can look into it? A thief runs through whole nights, opens every door and shuts none, with the
// mistress about, who opens doors too. And is there a file for everything that stands in the house?
import { existsSync } from 'node:fs';
import { roomsNearby } from '../src/nearby.js';
import { createNight } from '../src/night.js';
import { roomAt, ROOMS, START } from '../src/plan.js';
import { roomsInSight } from '../src/sight.js';
import { RADIUS } from '../src/walker.js';
import { createWays } from '../src/ways.js';

const DT = 1 / 60;
const NIGHTS = 5;
const LONG = 200; // seconds each
const SHORTEST = 1; // seconds that a room must be known before it is seen
const faults = [];
const leads = [];
const counts = [];

for (let seed = 1; seed <= NIGHTS; seed++) {
  let dice = seed * 101;
  const random = () => ((dice = (dice * 16807) % 2147483647) / 2147483647);
  const night = createNight({ isUnlocked: true }, random);
  const { thief, doors } = night;
  const ways = createWays(night.walls, RADIUS + 0.05);
  const known = new Map(); // room: since when
  let way = [];
  for (let t = 0; t < LONG && night.phase !== 'over'; t += DT) {
    if (night.phase === 'free' && !way.length) {
      const room = ROOMS[Math.floor(random() * ROOMS.length)];
      const target = { x: room.x[0] + random() * (room.x[1] - room.x[0]), z: room.z[0] + random() * (room.z[1] - room.z[0]) };
      way = ways.to(thief, target, doors.filter(({ isToOpen }) => isToOpen).map((door) => door.leaf()));
    }
    while (way.length && Math.hypot(way[0].x - thief.x, way[0].z - thief.z) < 0.25) way.shift();
    if (random() < DT / 4) way = []; // tired of it, or stuck
    const yaw = way.length ? Math.atan2(-(way[0].x - thief.x), -(way[0].z - thief.z)) : thief.yaw;
    const hand = Boolean(night.reach && !night.reach.isToOpen);
    const happened = night.step(DT, { ahead: hand ? 0 : 1, aside: 0, isRunning: true, yaw, pitch: 0, hand, candle: false });
    if (happened.some(([what]) => what === 'woke')) way = [];
    const place = night.phase === 'free' ? thief : START; // see main.js
    const room = night.phase === 'free' ? night.room : roomAt(START.x, START.z);
    const { needed, close } = roomsNearby(place, room, doors);
    if (night.phase === 'free' && t > 0) {
      const seen = roomsInSight(thief, night.room, doors, 0.95);
      for (const id of close.filter((one) => seen.has(one))) {
        if (!known.has(id)) faults.push(`${id} is seen from ${night.room.id} and nobody knew`);
        else if (!known.get(id).isSeen) {
          known.get(id).isSeen = true;
          if (known.get(id).since > 0) leads.push({ seconds: t - known.get(id).since, id, from: night.room.id });
        }
      }
    }
    counts.push(needed.length);
    for (const id of needed) if (!known.has(id)) known.set(id, { since: t, isSeen: false });
    for (const id of known.keys()) if (!needed.includes(id)) known.delete(id);
  }
}
leads.sort((a, b) => a.seconds - b.seconds);
counts.sort((a, b) => a - b);
if (leads[0].seconds < SHORTEST) faults.push(`${leads[0].id} is seen from ${leads[0].from} only ${leads[0].seconds.toFixed(1)} s after it was known`);
console.log(`rooms needed at once: ${counts[counts.length >> 1]} in the middle, ${counts.at(-1)} at most, of ${ROOMS.length}`);
console.log(`${leads.length} times a room came into sight, known for ${leads[0].seconds.toFixed(1)} s at least, ${leads[leads.length >> 1].seconds.toFixed(1)} s in the middle`);

for (const prop of new Set(ROOMS.flatMap(({ things }) => things.map((thing) => thing.prop)))) {
  if (!existsSync(new URL(`../public/models/${prop}.glb`, import.meta.url))) faults.push(`there is no file for ${prop}`);
}
if (faults.length) { console.error([...new Set(faults)].slice(0, 12).join('\n')); process.exit(1); }
console.log('Every room is known before one can look into it.');
