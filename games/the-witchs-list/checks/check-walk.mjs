// A bot walks through all rooms, opening every door on its way, once each way round, walking and running. Then a
// drunk one bumps into everything for ten minutes: it must stay in the house and never get stuck.
import { DOORS, roomAt, ROOMS, roomsRound, START, WALL } from '../src/plan.js';
import { solidsOfHouse, wayOut } from '../src/solids.js';
import { createDoor } from '../src/door.js';
import { createWalker, PACE, RADIUS } from '../src/walker.js';
import { doorInReach } from '../src/reach.js';
import { roomsInSight } from '../src/sight.js';

const DT = 1 / 60;
const GRID = 0.1;
const PLACES = { hall: { x: 3.2, z: 9.5 }, cellar: { x: -4.2, z: -6.6 }, gallery: { x: -6.2, z: 14.8 }, attic: { x: -8.6, z: 25.4 } }; // where no door leads to, or many
const walls = solidsOfHouse();
/** Doors, none of them locked. */
const openable = () => DOORS.map((plan) => { const door = createDoor(plan); door.unlock(); return door; });
const faults = [];

/** The shortest way over a grid, round everything that stands there. leaves: of the open doors. */
function wayTo(from, to, leaves) {
  const key = (i, j) => i * 1000 + j;
  const [startI, startJ, endI, endJ] = [from.x, from.z, to.x, to.z].map((n) => Math.round(n / GRID));
  const came = new Map([[key(endI, endJ), null]]);
  const queue = [[endI, endJ]];
  for (const [i, j] of queue) {
    if (Math.abs(i - startI) + Math.abs(j - startJ) <= 1) {
      const way = [];
      for (let at = [i, j]; at; at = came.get(key(...at))) way.push({ x: at[0] * GRID, z: at[1] * GRID });
      return way;
    }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [ni, nj] = [i + a, j + b];
      if (came.has(key(ni, nj)) || [...walls, ...leaves].some((box) => wayOut(box, ni * GRID, nj * GRID, RADIUS + 0.06))) continue;
      came.set(key(ni, nj), [i, j]);
      queue.push([ni, nj]);
    }
  }
  throw new Error('no way there');
}

function walkRound(order, isRunning) {
  const doors = openable();
  const walker = createWalker(START);
  let seconds = 0;
  const step = (controls) => {
    walker.step(DT, { ahead: 0, aside: 0, isRunning, yaw: walker.yaw, pitch: 0, ...controls }, [...walls, ...doors.map((door) => door.leaf())]);
    for (const door of doors) door.step(DT, [{ x: walker.x, z: walker.z, radius: RADIUS }]);
    seconds += DT;
  };
  let room = roomAt(START.x, START.z);
  const seen = new Set([room.id]);
  const go = (target, limit, name) => {
    const way = wayTo(walker, target, doors.filter(({ isToOpen }) => isToOpen).map((door) => door.leaf()));
    const until = seconds + limit;
    while (Math.hypot(target.x - walker.x, target.z - walker.z) > 0.15) {
      while (way.length > 1 && Math.hypot(way[0].x - walker.x, way[0].z - walker.z) < 0.3) way.shift();
      const aim = way[0] ?? target;
      step({ ahead: 1, yaw: Math.atan2(-(aim.x - walker.x), -(aim.z - walker.z)) });
      if (seconds > until) throw new Error(`stuck at ${walker.x.toFixed(2)}, ${walker.z.toFixed(2)} on the way to ${name}`);
      room = roomAt(walker.x, walker.z, room);
      seen.add(room.id);
      if (!roomsInSight(walker, room, doors, 0.9).has(room.id)) throw new Error('blind');
    }
  };
  for (const id of order) {
    if (PLACES[id]) {
      go(PLACES[id], 20, id);
      continue;
    }
    const door = doors.find(({ plan }) => plan.id === id);
    const { plan } = door;
    const side = plan.across === 'x' ? Math.sign(walker.x - plan.x) : Math.sign(walker.z - plan.z);
    const place = (away) => (plan.across === 'x' ? { x: plan.x + away, z: plan.z } : { x: plan.x, z: plan.z + away });
    go(place(side * 0.95), 20, id);
    if (!door.isToOpen) {
      walker.yaw = Math.atan2(-(plan.x - walker.x), -(plan.z - walker.z));
      if (doorInReach(walker, doors) !== door) throw new Error(`the door ${id} is out of reach`);
      door.push(walker);
      for (let t = 0; t < 1.3; t += DT) step({});
      if (door.isMoving) throw new Error(`the door ${id} does not open`);
      const behind = plan.rooms.find((name) => name !== room.id);
      if (!roomsInSight(walker, room, doors, 0.9).has(behind)) throw new Error(`the room behind ${id} is not seen`);
    }
    go(place(-side * 1.0), 20, id);
  }
  if (seen.size !== ROOMS.length) throw new Error(`only ${[...seen]} were visited`);
  return seconds;
}

const round = ['hall-sitting', 'sitting-dining', 'dining-library', 'sitting-library', 'sitting-dining', 'dining-kitchen', 'kitchen-store', 'store-stairs', 'cellar', 'store-stairs', 'kitchen-store', 'kitchen-hall', 'hall',
  'gallery', 'gallery-study', 'bedroom-study', 'gallery-bedroom', 'gallery-child', 'gallery-child', 'gallery', 'gallery-attic', 'attic', 'gallery-attic', 'gallery', 'hall'];
for (const [name, order] of [['one way', round], ['the other way', [...round].reverse()]]) for (const isRunning of [false, true]) {
  try {
    console.log(`${name}, ${isRunning ? 'running' : 'walking'}: ${walkRound(order, isRunning).toFixed(0)} s`);
  } catch (error) { faults.push(`${name}, ${isRunning ? 'running' : 'walking'}: ${error.message}`); }
}

let seed = 7;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const doors = openable();
const walker = createWalker(START);
let controls = { ahead: 1, aside: 0, isRunning: true, yaw: 0, pitch: 0 };
let [longestStill, still, last] = [0, 0, { x: 0, z: 0 }];
const visited = new Set();
for (let t = 0; t < 600; t += DT) {
  if (random() < DT * 1.2) controls = { ahead: random() < 0.85 ? 1 : -1, aside: Math.round(random() * 2 - 1), isRunning: random() < 0.5, yaw: random() * 6.28, pitch: 0 };
  if (random() < DT * 2) doorInReach(walker, doors)?.push(walker);
  walker.step(DT, controls, [...walls, ...doors.map((door) => door.leaf())]);
  for (const door of doors) door.step(DT, [{ x: walker.x, z: walker.z, radius: RADIUS }]);
  if (!roomsRound(walker.x, walker.z, WALL / 2).length) { faults.push(`the drunk one left the house at ${walker.x}, ${walker.z}`); break; }
  const inside = [...walls].some((box) => { const out = wayOut(box, walker.x, walker.z, RADIUS); return out && Math.hypot(out.x, out.z) > 0.03; });
  if (inside) { faults.push(`the drunk one stands in something at ${walker.x.toFixed(2)}, ${walker.z.toFixed(2)}`); break; }
  if (walker.speed > PACE.run * 1.25) faults.push(`the drunk one was thrown at ${walker.speed.toFixed(1)} m/s`);
  still = Math.hypot(walker.x - last.x, walker.z - last.z) < 0.3 ? still + DT : 0;
  if (still === 0) last = { x: walker.x, z: walker.z };
  longestStill = Math.max(longestStill, still);
  visited.add(roomAt(walker.x, walker.z)?.id);
}
if (longestStill > 20) faults.push(`the drunk one was stuck for ${longestStill.toFixed(0)} s`);
console.log(`the drunk one saw ${[...visited].filter(Boolean).join(', ')}; longest stop ${longestStill.toFixed(1)} s`);

if (faults.length) { console.error([...new Set(faults)].slice(0, 12).join('\n')); process.exit(1); }
console.log('One can walk through the whole house.');
