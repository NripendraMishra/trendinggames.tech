// Where one can walk: the yard as spots a metre apart on the ground, the ramps and the roofs, and the ways between
// them: walking, dropping off an edge, and the jumps from roof to roof. The bots find their way on it.
import { CONTAINER, YARD_HALF } from './arena.js';
import { findBlockers, groundHeightAt } from './collisions.js';
import { PLAYER } from './player.js';

const SIZE = YARD_HALF * 2; // spots along each side
const ROOM = 0.47; // metres kept from walls: a little more than a body needs
const ROOF = CONTAINER.height;
const LONGEST_JUMP = 5.6; // metres from spot to spot, over a gap of 3.8
const EXTRA = { drop: 2, jump: 2 }; // metres of detour a bot would rather take
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

const highestAt = (arena, x, z) => groundHeightAt(arena, x, z, 0, ROOF + 0.01);

/** Not at the side edge of a ramp: from there a walker would run into the ramp's side. */
const isWide = (arena, x, y, z) => y === 0 || y === ROOF || [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].every(([dx, dz]) => highestAt(arena, x + dx, z + dz) > y - 0.3);

function collectSpots(arena) {
  const spots = [];
  const cells = [];
  for (let i = 0; i < SIZE * SIZE; i++) {
    const x = Math.floor(i / SIZE) + 0.5 - YARD_HALF;
    const z = (i % SIZE) + 0.5 - YARD_HALF;
    const top = highestAt(arena, x, z);
    const heights = top > PLAYER.stepUp ? [0, top] : [top]; // a roof may have a tunnel under it
    cells.push(heights
      .filter((y) => findBlockers(arena, { ...PLAYER, x, y, z, radius: ROOM }).length === 0 && isWide(arena, x, y, z))
      .map((y) => spots.push({ x, y, z, ways: [] }) - 1));
  }
  return { spots, cells };
}

function connectNeighbours(arena, { spots, cells }) {
  const cellAt = (x, z) => (Math.abs(x) < YARD_HALF && Math.abs(z) < YARD_HALF ? cells[Math.floor(x + YARD_HALF) * SIZE + Math.floor(z + YARD_HALF)] : []);
  for (const spot of spots) {
    for (const [dx, dz] of SIDES) {
      const length = Math.hypot(dx, dz);
      for (const to of cellAt(spot.x + dx, spot.z + dz)) {
        const y = Math.min(spot.y, spots[to].y);
        const middle = { ...PLAYER, x: spot.x + dx / 2, y, z: spot.z + dz / 2 };
        if (Math.abs(spots[to].y - spot.y) < 0.65 && findBlockers(arena, middle).length === 0) spot.ways.push({ to, cost: length, isJump: false });
      }
      // down from an edge; the ground right below it may be too near the wall to stand on, then one metre further
      const landing = [1, 2].flatMap((metres) => cellAt(spot.x + dx * metres, spot.z + dz * metres))
        .find((to) => spots[to].y < spot.y - 0.65 && highestAt(arena, spots[to].x, spots[to].z) === spots[to].y);
      if (landing !== undefined) spot.ways.push({ to: landing, cost: length + EXTRA.drop, isJump: false });
    }
  }
}

function connectRoofs(arena, { spots }) {
  const roofs = arena.containers.filter(({ levels }) => levels === 1).map(({ x, z, yaw }) => spots.flatMap((spot, i) => {
    const along = (spot.x - x) * Math.cos(yaw) - (spot.z - z) * Math.sin(yaw);
    const across = (spot.x - x) * Math.sin(yaw) + (spot.z - z) * Math.cos(yaw);
    return spot.y === ROOF && Math.abs(along) < CONTAINER.length / 2 && Math.abs(across) < CONTAINER.width / 2 ? [i] : [];
  }));
  for (const from of roofs) {
    for (const to of roofs) {
      if (from === to) continue;
      let best = { length: LONGEST_JUMP };
      for (const a of from) {
        for (const b of to) {
          const length = Math.hypot(spots[a].x - spots[b].x, spots[a].z - spots[b].z);
          if (length < best.length) best = { a, b, length };
        }
      }
      if (best.a !== undefined) spots[best.a].ways.push({ to: best.b, cost: best.length + EXTRA.jump, isJump: true });
    }
  }
}

/** The smallest first. */
function createQueue() {
  const items = [];
  const swap = (a, b) => { [items[a], items[b]] = [items[b], items[a]]; };
  return {
    get length() { return items.length; },
    push(value, rank) {
      let i = items.push({ value, rank }) - 1;
      for (let parent; i > 0 && items[parent = (i - 1) >> 1].rank > items[i].rank; i = parent) swap(i, parent);
    },
    pop() {
      const { value } = items[0];
      const last = items.pop();
      if (items.length === 0) return value;
      items[0] = last;
      for (let i = 0; ;) {
        let least = i;
        for (const child of [2 * i + 1, 2 * i + 2]) if (child < items.length && items[child].rank < items[least].rank) least = child;
        if (least === i) return value;
        swap(i, least);
        i = least;
      }
    },
  };
}

/** { spots, nearestSpot(place), findPath(from, to) }; places are { x, y, z }. */
export function createNavMap(arena) {
  const map = collectSpots(arena);
  connectNeighbours(arena, map);
  connectRoofs(arena, map);
  const { spots, cells } = map;

  /** The number of the spot nearest to a place, rather one at its height; -1 if there is none around. */
  function nearestSpot({ x, y, z }) {
    const column = Math.floor(x + YARD_HALF);
    const row = Math.floor(z + YARD_HALF);
    let best = -1;
    let least = Infinity;
    for (let i = Math.max(0, column - 2); i <= Math.min(SIZE - 1, column + 2); i++) {
      for (let j = Math.max(0, row - 2); j <= Math.min(SIZE - 1, row + 2); j++) {
        for (const spot of cells[i * SIZE + j]) {
          const distance = Math.hypot(spots[spot].x - x, spots[spot].z - z) + Math.abs(spots[spot].y - y) * 3;
          if (distance < least) [best, least] = [spot, distance];
        }
      }
    }
    return best;
  }

  /** The way as [{ x, y, z, isJump }], isJump: reached by a jump from the one before; empty if there is none. */
  function findPath(from, to) {
    const start = nearestSpot(from);
    const goal = nearestSpot(to);
    if (start < 0 || goal < 0) return [];
    const cost = new Map([[start, 0]]);
    const cameFrom = new Map();
    const done = new Set();
    const queue = createQueue();
    queue.push(start, 0);
    while (queue.length > 0) {
      const here = queue.pop();
      if (here === goal) break;
      if (done.has(here)) continue;
      done.add(here);
      for (const way of spots[here].ways) {
        const total = cost.get(here) + way.cost;
        if (total >= (cost.get(way.to) ?? Infinity)) continue;
        cost.set(way.to, total);
        cameFrom.set(way.to, { here, isJump: way.isJump });
        queue.push(way.to, total + Math.hypot(spots[way.to].x - spots[goal].x, spots[way.to].z - spots[goal].z));
      }
    }
    if (!cost.has(goal)) return [];
    const path = [];
    for (let at = goal; at !== start; at = cameFrom.get(at).here) {
      const { x, y, z } = spots[at];
      path.push({ x, y, z, isJump: cameFrom.get(at).isJump });
    }
    return path.reverse();
  }

  return { spots, nearestSpot, findPath };
}
