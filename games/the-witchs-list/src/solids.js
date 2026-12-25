// What is in the way: every wall and every thing one cannot walk through, as an upright box. Answers only.
import { DOORS, DOORWAY, ROOMS, WALL } from './plan.js';
import SIZES from './prop-sizes.json' with { type: 'json' };

const LOWEST_HEAD = 1.75; // metres: under this nobody walks

/** A box: its middle, halves of its sides, and how it is turned (radians, as in three.js). */
export function solid(x, z, halfX, halfZ, turn = 0) {
  return { x, z, halfX, halfZ, cos: Math.cos(turn), sin: Math.sin(turn) };
}

/** Where a thing of a room stands in the house, as a box; null when it is not in the way. */
export function solidOfThing(room, { prop, x, y = 0, z, turn = 0, size = 1, isLow = false }) {
  const extent = SIZES[prop];
  if (!extent) throw new Error(`nobody measured "${prop}"`);
  const { min, max } = extent;
  const isOnTheFloor = y + min[1] * size < 0.05 && max[1] * size + y > 0.1;
  if (isLow || !isOnTheFloor || y + min[1] * size > LOWEST_HEAD) return null;
  const angle = (turn * Math.PI) / 180;
  const [middleX, middleZ] = [((min[0] + max[0]) / 2) * size, ((min[2] + max[2]) / 2) * size];
  const place = {
    x: middleOf(room.x) + x + middleX * Math.cos(angle) + middleZ * Math.sin(angle),
    z: middleOf(room.z) + z - middleX * Math.sin(angle) + middleZ * Math.cos(angle),
  };
  return solid(place.x, place.z, ((max[0] - min[0]) / 2) * size, ((max[2] - min[2]) / 2) * size, angle);
}

export const middleOf = ([from, to]) => (from + to) / 2;

/** The walls round a room, open where its doors are. Each lies outside the room, half as thick as between two rooms. */
function wallsOf(room) {
  const [west, east] = room.x;
  const [north, south] = room.z;
  const half = WALL / 4;
  const holes = (across, at) => DOORS.filter((door) => door.rooms.includes(room.id) && door.across === across && Math.abs(door[across] - at) < WALL)
    .map((door) => (across === 'z' ? door.x : door.z)).sort((a, b) => a - b);
  const pieces = (from, to, middles) => {
    const edges = [from, ...middles.flatMap((middle) => [middle - DOORWAY.width / 2, middle + DOORWAY.width / 2]), to];
    return edges.flatMap((edge, i) => (i % 2 ? [] : [[edge, edges[i + 1]]]));
  };
  const lying = (z, away) => pieces(west - WALL / 2, east + WALL / 2, holes('z', z)).map(([a, b]) => solid((a + b) / 2, z + away * half, (b - a) / 2, half));
  const standing = (x, away) => pieces(north - WALL / 2, south + WALL / 2, holes('x', x)).map(([a, b]) => solid(x + away * half, (a + b) / 2, half, (b - a) / 2));
  return [...lying(north, -1), ...lying(south, 1), ...standing(west, -1), ...standing(east, 1)];
}

/** Everything that never moves. */
export function solidsOfHouse() {
  return ROOMS.flatMap((room) => [...wallsOf(room), ...room.things.map((thing) => solidOfThing(room, thing)).filter(Boolean)]);
}

/** How a circle must move to be clear of a box: { x, z }, or null when it is clear already. */
export function wayOut(box, x, z, radius) {
  const [dx, dz] = [x - box.x, z - box.z];
  const along = dx * box.cos - dz * box.sin;
  const aside = dx * box.sin + dz * box.cos;
  const gapAlong = along - Math.max(-box.halfX, Math.min(box.halfX, along));
  const gapAside = aside - Math.max(-box.halfZ, Math.min(box.halfZ, aside));
  const distance = Math.hypot(gapAlong, gapAside);
  if (distance >= radius) return null;
  const toHouse = (a, b) => ({ x: a * box.cos + b * box.sin, z: -a * box.sin + b * box.cos });
  if (distance > 0) return toHouse((gapAlong / distance) * (radius - distance), (gapAside / distance) * (radius - distance));
  const [deepAlong, deepAside] = [box.halfX - Math.abs(along), box.halfZ - Math.abs(aside)]; // its middle is inside: out by the nearest side
  return deepAlong < deepAside ? toHouse((Math.sign(along) || 1) * (deepAlong + radius), 0) : toHouse(0, (Math.sign(aside) || 1) * (deepAside + radius));
}
