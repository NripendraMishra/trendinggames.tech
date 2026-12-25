// What is in the way: every wall and every thing one cannot walk through, as an upright box. Answers only.
import { DOORWAY, PASSAGES, ROOMS, WALL } from './plan.js';
import SIZES from './prop-sizes.json' with { type: 'json' };

const LOWEST_HEAD = 1.75; // metres: under this nobody walks

/** A box: its middle, halves of its sides, how it is turned (radians, as in three.js) and how high above its own floor it reaches (metres). */
export function solid(x, z, halfX, halfZ, turn = 0, top = Infinity) {
  return { x, z, halfX, halfZ, cos: Math.cos(turn), sin: Math.sin(turn), top };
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
  return solid(place.x, place.z, ((max[0] - min[0]) / 2) * size, ((max[2] - min[2]) / 2) * size, angle, y + max[1] * size);
}

export const middleOf = ([from, to]) => (from + to) / 2;

/** The walls round a room, open where its doors are. Each lies outside the room, half as thick as between two rooms. */
function wallsOf(room) {
  const [west, east] = room.x;
  const [north, south] = room.z;
  const half = WALL / 4;
  const holes = (across, at) => PASSAGES.filter((door) => door.rooms.includes(room.id) && door.across === across && Math.abs(door[across] - at) < WALL)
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

/** How far a place is from the nearest box that reaches up to it, in metres; most when nothing is nearer. */
export function gapAround(place, height, most, boxes) {
  return boxes.reduce((gap, box) => {
    const out = box.top > height && wayOut(box, place.x, place.z, most);
    return out ? Math.max(0, Math.min(gap, most - Math.hypot(out.x, out.z))) : gap;
  }, most);
}

/** How much of the way from one place to another (level, at a height) a small thing can go before it touches a box: 1 is all of it. */
export function shareOfWay(from, to, height, radius, boxes) {
  const inTheWay = boxes.filter((box) => box.top > height);
  const isFree = (share) => !inTheWay.some((box) => wayOut(box, from.x + (to.x - from.x) * share, from.z + (to.z - from.z) * share, radius));
  let share = 1;
  while (share > 0.05 && !isFree(share)) share -= 0.05;
  return Math.max(0, share);
}

/** Whether something stands between two places, at a height: then neither sees the other. */
export function isBetween(from, to, height, boxes) {
  return boxes.some((box) => {
    if (box.top <= height) return false;
    const turned = ({ x, z }) => [(x - box.x) * box.cos - (z - box.z) * box.sin, (x - box.x) * box.sin + (z - box.z) * box.cos];
    const [a, b] = [turned(from), turned(to)];
    let [enters, leaves] = [0, 1]; // shares of the line that are inside the box
    for (const [i, half] of [box.halfX, box.halfZ].entries()) {
      const run = b[i] - a[i];
      if (Math.abs(run) < 1e-9) {
        if (Math.abs(a[i]) > half) return false;
        continue;
      }
      const [one, other] = [(-half - a[i]) / run, (half - a[i]) / run];
      enters = Math.max(enters, Math.min(one, other));
      leaves = Math.min(leaves, Math.max(one, other));
    }
    return enters < leaves;
  });
}
