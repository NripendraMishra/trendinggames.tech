// The way from one place in the house to another, round everything that stands there. Shut doors count as open: who walks opens them.
import { ROOMS } from './plan.js';
import { wayOut } from './solids.js';

const CELL = 0.1; // metres
const EDGE = 1; // metres of nothing round the house
const [WEST, NORTH] = ['x', 'z'].map((axis) => Math.floor(Math.min(...ROOMS.map((room) => room[axis][0])) - EDGE)); // whole metres, so that the middles of the cells are round numbers
const [WIDTH, DEPTH] = [['x', WEST], ['z', NORTH]].map(([axis, least]) => Math.ceil((Math.max(...ROOMS.map((room) => room[axis][1])) + EDGE - least) / CELL));
const NEXT = [1, -1, WIDTH, -WIDTH];

const cellAt = (x, z) => Math.round((z - NORTH) / CELL) * WIDTH + Math.round((x - WEST) / CELL);
const placeOf = (cell) => ({ x: (cell % WIDTH) * CELL + WEST, z: Math.floor(cell / WIDTH) * CELL + NORTH });
const isPlace = (cell) => cell >= WIDTH && cell < WIDTH * (DEPTH - 1);

/** solids: what never moves, radius: of who walks. Returns { to(from, target, leaves), isFree(x, z) }. */
export function createWays(solids, radius) {
  const free = Uint8Array.from({ length: WIDTH * DEPTH }, (_, cell) => (isPlace(cell) ? 1 : 0));
  block(free, solids);

  /** Nobody of that radius can stand where the boxes are. */
  function block(cells, boxes) {
    for (const box of boxes) {
      const [reachX, reachZ] = [box.halfX * Math.abs(box.cos) + box.halfZ * Math.abs(box.sin), box.halfX * Math.abs(box.sin) + box.halfZ * Math.abs(box.cos)].map((half) => half + radius + CELL);
      for (let x = box.x - reachX; x <= box.x + reachX; x += CELL) for (let z = box.z - reachZ; z <= box.z + reachZ; z += CELL) {
        const cell = cellAt(x, z);
        const middle = placeOf(cell);
        if (wayOut(box, middle.x, middle.z, radius)) cells[cell] = 0;
      }
    }
    return cells;
  }

  /** How far a cell is inside a box that nobody of that radius can stand in, metres. */
  function deep(box, cell) {
    const { x, z } = placeOf(cell);
    const out = wayOut(box, x, z, radius);
    return out ? Math.hypot(out.x, out.z) : 0;
  }

  function isStraight(from, to, now) {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / (CELL / 2));
    for (let i = 1; i <= steps; i++) if (!now[cellAt(from.x + ((to.x - from.x) * i) / steps, from.z + ((to.z - from.z) * i) / steps)]) return false;
    return true;
  }

  /**
   * The corners of the way, the last one being the target, or the nearest place to it that one can get to. leaves: of open doors.
   * A wave runs out from where one stands until it meets the target.
   */
  function to(from, target, leaves = []) {
    const now = block(free.slice(), leaves); // doors stand open in the rooms
    const [start, goal] = [cellAt(from.x, from.z), cellAt(target.x, target.z)];
    const came = new Int32Array(now.length).fill(-1);
    const queue = [start];
    came[start] = start;
    let [best, nearest] = [start, Infinity];
    /** Who is squeezed into a corner gets out of it with one step; whom a door has hit gets away from its leaf, but not through it. */
    const getsOut = (cell, next) => {
      if (!free[cell]) return cell === start || free[next];
      return !now[cell] && free[next] && leaves.every((leaf) => deep(leaf, next) <= deep(leaf, cell) + 1e-6);
    };
    for (const cell of queue) {
      const place = placeOf(cell);
      const distance = Math.hypot(place.x - target.x, place.z - target.z);
      if (distance < nearest) [best, nearest] = [cell, distance];
      if (cell === goal) break;
      for (const step of NEXT) {
        const next = cell + step;
        if (!isPlace(next) || came[next] >= 0 || (!now[next] && !getsOut(cell, next))) continue;
        came[next] = cell;
        queue.push(next);
      }
    }
    const cells = [];
    for (let cell = best; cell !== start; cell = came[cell]) cells.unshift(placeOf(cell));
    return pulledStraight(from, cells, now);
  }

  function pulledStraight(from, cells, now) {
    const corners = [];
    let [here, i] = [from, 0];
    while (i < cells.length) {
      let far = cells.length - 1;
      while (far > i && !isStraight(here, cells[far], now)) far -= 1;
      corners.push(cells[far]);
      [here, i] = [cells[far], far + 1];
    }
    return corners;
  }

  return { to, isFree: (x, z) => free[cellAt(x, z)] === 1 };
}
