// Where a car can drive in the yard, and the way from one spot to another. Bots use it; it knows nothing of them.
import { YARD_HALF } from './arena.js';
import { CAR } from './car.js';
import { findBlockers, groundHeightAt } from './collisions.js';

const CELL = 1.6; // metres; the yard is a whole number of them, so the grid is the same in every quarter
const SIZE = Math.round((YARD_HALF * 2) / CELL); // cells along each side
const ROOM = [CAR.radius + 0.15, 2.1, 3.6]; // metres of clear ground round a spot: tight, comfortable, wide
const TIGHT_COST = 1.7; // a tight cell counts as this many, so the way keeps off the walls where it can
const RAMP_MARGIN = 1.2; // metres: bots drive round the ramps
const SAMPLE = 0.7; // metres between the spots tried along a straight line
const OFF_WALL = 1.5; // metres: a car scraping along a wall stands in a blocked cell and may drive out of it
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

const toCell = (metres) => Math.max(0, Math.min(SIZE - 1, Math.floor((metres + YARD_HALF) / CELL)));
const toMetres = (cell) => (cell + 0.5) * CELL - YARD_HALF;
const indexAt = (x, z) => toCell(z) * SIZE + toCell(x);
const spotOf = (index) => ({ x: toMetres(index % SIZE), z: toMetres(Math.floor(index / SIZE)) });

/** 0 = blocked, then one more for each step of ROOM that is clear. */
function measureRoom(arena, { x, z }) {
  const offsets = [-RAMP_MARGIN, 0, RAMP_MARGIN];
  if (offsets.some((i) => offsets.some((j) => groundHeightAt(arena, x + i, z + j, 3) > 0))) return 0; // a ramp
  const firstBlocked = ROOM.findIndex((radius) => findBlockers(arena, { x, y: 0, z, radius, height: CAR.height, stepUp: 0.1 }).length > 0);
  return firstBlocked === -1 ? ROOM.length : firstBlocked;
}

/** A heap of cells, the one with the lowest score on top. */
function createHeap(scores) {
  const cells = [];
  const swap = (a, b) => { [cells[a], cells[b]] = [cells[b], cells[a]]; };
  return {
    clear() { cells.length = 0; },
    isEmpty: () => cells.length === 0,
    push(cell) {
      let at = cells.push(cell) - 1;
      while (at > 0) {
        const parent = (at - 1) >> 1;
        if (scores[cells[parent]] <= scores[cells[at]]) return;
        swap(at, parent);
        at = parent;
      }
    },
    pop() {
      const top = cells[0];
      const last = cells.pop();
      if (cells.length === 0) return top;
      cells[0] = last;
      for (let at = 0; ;) {
        let least = at;
        for (const child of [at * 2 + 1, at * 2 + 2]) {
          if (child < cells.length && scores[cells[child]] < scores[cells[least]]) least = child;
        }
        if (least === at) return top;
        swap(at, least);
        at = least;
      }
    },
  };
}

/** Inside an open container, where a car can't turn round. */
const isUnderRoof = (arena, { x, z }) => findBlockers(arena, { x, y: CAR.height, z, radius: 0.1, height: 2, stepUp: 0 }).length > 0;

export function createNav(arena) {
  const count = SIZE * SIZE;
  const rooms = Uint8Array.from({ length: count }, (_, index) => measureRoom(arena, spotOf(index)));
  const roofs = Uint8Array.from({ length: count }, (_, index) => Number(rooms[index] > 0 && isUnderRoof(arena, spotOf(index))));
  const freeSpots = [...rooms.keys()].filter((index) => rooms[index] >= 2).map(spotOf);
  const costs = new Float64Array(count); // kept between searches to save the memory; 64 bits, or rounding makes equal costs look cheaper
  const scores = new Float64Array(count);
  const parents = new Int32Array(count);
  const heap = createHeap(scores);

  const roomAt = (x, z) => rooms[indexAt(x, z)];

  function nearestFree(wanted) {
    const { x, z } = spotOf(indexAt(wanted.x, wanted.z)); // a spot outside the yard counts as the nearest one inside
    if (roomAt(x, z) > 0) return indexAt(x, z);
    for (let ring = 1; ring < 12; ring++) {
      let best = -1;
      let nearest = Infinity;
      for (let step = 0; step < ring * 8; step++) {
        const angle = (step / (ring * 8)) * Math.PI * 2;
        const index = indexAt(x + Math.cos(angle) * ring * CELL, z + Math.sin(angle) * ring * CELL);
        const spot = spotOf(index);
        const distance = Math.hypot(spot.x - x, spot.z - z);
        if (rooms[index] === 0 || distance >= nearest) continue;
        nearest = distance;
        best = index;
      }
      if (best !== -1) return best;
    }
    throw new Error(`no free ground near ${x}, ${z}`);
  }

  function canDriveStraight(from, to) {
    const x = to.x - from.x;
    const z = to.z - from.z;
    const distance = Math.hypot(x, z);
    const steps = Math.ceil(distance / SAMPLE);
    let isLeaving = roomAt(from.x, from.z) === 0;
    for (let i = 1; i <= steps; i++) {
      const isBlocked = roomAt(from.x + (x * i) / steps, from.z + (z * i) / steps) === 0;
      isLeaving &&= isBlocked && (distance * i) / steps < OFF_WALL;
      if (isBlocked && !isLeaving) return false;
    }
    return true;
  }

  function search(start, goal) {
    const goalX = goal % SIZE;
    const goalZ = Math.floor(goal / SIZE);
    costs.fill(Infinity);
    heap.clear();
    costs[start] = 0;
    parents[start] = -1;
    heap.push(start);
    while (!heap.isEmpty()) {
      const cell = heap.pop();
      if (cell === goal) return true;
      const cellX = cell % SIZE;
      const cellZ = Math.floor(cell / SIZE);
      for (const [stepX, stepZ] of NEIGHBOURS) {
        const nextX = cellX + stepX;
        const nextZ = cellZ + stepZ;
        if (nextX < 0 || nextZ < 0 || nextX >= SIZE || nextZ >= SIZE) continue;
        const next = nextZ * SIZE + nextX;
        if (rooms[next] === 0) continue;
        const isDiagonal = stepX !== 0 && stepZ !== 0;
        if (isDiagonal && (rooms[cellZ * SIZE + nextX] === 0 || rooms[nextZ * SIZE + cellX] === 0)) continue;
        const cost = costs[cell] + (isDiagonal ? Math.SQRT2 : 1) * (rooms[next] === 1 ? TIGHT_COST : 1);
        if (cost >= costs[next]) continue;
        costs[next] = cost;
        parents[next] = cell;
        scores[next] = cost + Math.hypot(nextX - goalX, nextZ - goalZ);
        heap.push(next);
      }
    }
    return false;
  }

  return {
    freeSpots, // comfortable places to stand
    roomAt, // 0 = blocked, 1 = tight, 2 = comfortable, 3 = wide
    isNarrow: (x, z) => roofs[indexAt(x, z)] === 1,
    canDriveStraight,
    /** Spots from near from to to, a cell apart; just the end when there is no way. */
    findPath(from, to) {
      const goal = nearestFree(to);
      const isInside = Math.abs(to.x) < YARD_HALF && Math.abs(to.z) < YARD_HALF;
      const end = isInside && roomAt(to.x, to.z) > 0 ? { x: to.x, z: to.z } : spotOf(goal);
      if (!search(nearestFree(from), goal)) return [end];
      const path = [end];
      for (let cell = parents[goal]; cell !== -1; cell = parents[cell]) path.push(spotOf(cell));
      return path.reverse();
    },
  };
}
