// The way from one place in the house to another, round everything that stands there. Shut doors count as open: who walks opens them.
import { ROOMS } from './plan.js';
import { wayOut } from './solids.js';

const CELL = 0.1; // metres
const EDGE = 1; // metres of nothing round the house
const [WIDTH, DEPTH] = [0, 1].map((i) => Math.ceil((Math.max(...ROOMS.map((room) => [room.x, room.z][i][1])) + 2 * EDGE) / CELL));
const NEXT = [1, -1, WIDTH, -WIDTH];

const cellAt = (x, z) => Math.round((z + EDGE) / CELL) * WIDTH + Math.round((x + EDGE) / CELL);
const placeOf = (cell) => ({ x: (cell % WIDTH) * CELL - EDGE, z: Math.floor(cell / WIDTH) * CELL - EDGE });
const isPlace = (cell) => cell >= WIDTH && cell < WIDTH * (DEPTH - 1);

/** solids: what never moves, radius: of who walks. Returns { to(from, target, leaves), isFree(x, z) }. */
export function createWays(solids, radius) {
  const free = Uint8Array.from({ length: WIDTH * DEPTH }, (_, cell) => {
    const { x, z } = placeOf(cell);
    return isPlace(cell) && !solids.some((box) => wayOut(box, x, z, radius)) ? 1 : 0;
  });

  /** What is free now that doors stand open in the rooms. */
  function freeRound(leaves) {
    const now = free.slice();
    for (const leaf of leaves) {
      const reach = leaf.halfX + radius;
      for (let x = leaf.x - reach; x <= leaf.x + reach; x += CELL) for (let z = leaf.z - reach; z <= leaf.z + reach; z += CELL) {
        const cell = cellAt(x, z);
        const middle = placeOf(cell);
        if (wayOut(leaf, middle.x, middle.z, radius)) now[cell] = 0;
      }
    }
    return now;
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
    const now = freeRound(leaves);
    const [start, goal] = [cellAt(from.x, from.z), cellAt(target.x, target.z)];
    const came = new Int32Array(now.length).fill(-1);
    const queue = [start];
    came[start] = start;
    let [best, nearest] = [start, Infinity];
    for (const cell of queue) {
      const place = placeOf(cell);
      const distance = Math.hypot(place.x - target.x, place.z - target.z);
      if (distance < nearest) [best, nearest] = [cell, distance];
      if (cell === goal) break;
      for (const step of NEXT) {
        const next = cell + step;
        const getsOut = cell === start || (!now[cell] && free[next]); // a door may have opened over who stands there
        if (!isPlace(next) || came[next] >= 0 || (!now[next] && !getsOut)) continue;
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
