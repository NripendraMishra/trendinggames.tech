// Does the house fit together? Nothing stands in a wall, in another thing or where a door swings, and one can walk to every door.
import { DOORWAY, DOORS, floorAt, PASSAGES, ROOMS, roomsRound, START, WALL } from '../src/plan.js';
import { solidOfThing, solidsOfHouse, wayOut } from '../src/solids.js';
import { createDoor, LEAF_WIDTH } from '../src/door.js';
import { RADIUS } from '../src/walker.js';

const faults = [];
const corners = (box) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: box.x + a * box.halfX * box.cos + b * box.halfZ * box.sin, z: box.z - a * box.halfX * box.sin + b * box.halfZ * box.cos }));

/** Points all over a box, 5 cm apart at most. */
function* pointsOf(box) {
  const steps = (half) => Math.max(1, Math.ceil((2 * half) / 0.05));
  for (let i = 0; i <= steps(box.halfX); i++) for (let j = 0; j <= steps(box.halfZ); j++) {
    const [a, b] = [-box.halfX + (2 * box.halfX * i) / steps(box.halfX), -box.halfZ + (2 * box.halfZ * j) / steps(box.halfZ)];
    yield { x: box.x + a * box.cos + b * box.sin, z: box.z - a * box.sin + b * box.cos };
  }
}

for (const room of ROOMS) {
  const things = room.things.map((thing) => ({ name: `${room.id}: ${thing.prop}`, box: solidOfThing(room, thing) })).filter(({ box }) => box);
  for (const { name, box } of things) {
    const outside = Math.max(...corners(box).map(({ x, z }) => Math.max(room.x[0] - x, x - room.x[1], room.z[0] - z, z - room.z[1])));
    if (outside > 0.03) faults.push(`${name} stands ${outside.toFixed(2)} m in the wall`);
    for (const plan of DOORS.filter(({ rooms }) => rooms.includes(room.id))) {
      const { hinge } = createDoor(plan);
      const isInSwing = [...pointsOf(box)].some(({ x, z }) => Math.hypot(x - hinge.x, z - hinge.z) < LEAF_WIDTH && Math.abs(x - plan.x) <= (plan.across === 'x' ? LEAF_WIDTH : DOORWAY.width / 2) && Math.abs(z - plan.z) <= (plan.across === 'z' ? LEAF_WIDTH : DOORWAY.width / 2));
      if (isInSwing) faults.push(`${name} is in the way of the door ${plan.id}`);
    }
  }
  things.forEach((one, i) => things.slice(i + 1).forEach((other) => {
    const deep = Math.max(...[...pointsOf(one.box)].map(({ x, z }) => { const out = wayOut(other.box, x, z, 0.0001); return out ? Math.hypot(out.x, out.z) : 0; }));
    const isAtTable = /chair/.test(one.name + other.name) && /table/.test(one.name + other.name);
    if (deep > (isAtTable ? 0.35 : 0.04)) faults.push(`${one.name} stands ${deep.toFixed(2)} m in ${other.name}`);
  }));
}

// Walk everywhere, with all doors gone.
const solids = solidsOfHouse();
const GRID = 0.1;
const isFree = (x, z) => !solids.some((box) => wayOut(box, x, z, RADIUS + 0.05));
const been = new Set();
const next = [[Math.round(START.x / GRID), Math.round(START.z / GRID)]];
while (next.length) {
  const [i, j] = next.pop();
  const key = `${i},${j}`;
  if (been.has(key) || !isFree(i * GRID, j * GRID)) continue;
  been.add(key);
  next.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
}
const hasBeen = (x, z) => been.has(`${Math.round(x / GRID)},${Math.round(z / GRID)}`);
for (const { id, x, z } of PASSAGES) if (!hasBeen(x, z)) faults.push(`nobody can get to the door ${id}`);
for (const key of been) {
  const [x, z] = key.split(',').map((n) => n * GRID);
  if (!roomsRound(x, z, WALL / 2 + 0.02).length) { faults.push(`one can walk out of the house at ${x}, ${z}`); break; }
}
// The floor has no step that is higher than one on the stairs, and no two rooms take the same place.
for (const key of been) {
  const [x, z] = key.split(',').map((n) => n * GRID);
  if (Math.max(...[[GRID, 0], [0, GRID]].map(([a, b]) => (hasBeen(x + a, z + b) ? Math.abs(floorAt(x + a, z + b) - floorAt(x, z)) : 0))) > 0.12) { faults.push(`the floor breaks off at ${x.toFixed(1)}, ${z.toFixed(1)}`); break; }
}
ROOMS.forEach((one, i) => ROOMS.slice(i + 1).forEach((other) => {
  if (one.x[0] < other.x[1] && other.x[0] < one.x[1] && one.z[0] < other.z[1] && other.z[0] < one.z[1]) faults.push(`${one.id} and ${other.id} take the same place`);
}));
for (const room of ROOMS) {
  const area = (room.x[1] - room.x[0]) * (room.z[1] - room.z[0]);
  const free = [...been].filter((key) => { const [x, z] = key.split(',').map((n) => n * GRID); return x > room.x[0] && x < room.x[1] && z > room.z[0] && z < room.z[1]; }).length * GRID ** 2;
  console.log(`${room.id}: ${Math.round((free / area) * 100)}% of the floor can be walked on`);
}

if (faults.length) { console.error(faults.join('\n')); process.exit(1); }
console.log('The house fits together.');
