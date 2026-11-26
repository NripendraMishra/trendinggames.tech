// Level data + game rules (pure logic, no drawing — also runs in Node for checks).
//
// A vehicle is { col, row, dir, len }:
//   col,row = its top-left cell; dir = 'U' | 'D' | 'L' | 'R' (the way it faces and can drive);
//   L/R vehicles lie horizontally, U/D vehicles vertically; len = cells it covers.

export const DIRS = {
  U: { dx: 0, dy: -1, angle: -Math.PI / 2 },
  D: { dx: 0, dy: 1, angle: Math.PI / 2 },
  L: { dx: -1, dy: 0, angle: Math.PI },
  R: { dx: 1, dy: 0, angle: 0 },
};

export const isHorizontal = (dir) => dir === 'L' || dir === 'R';

export function cellsOf(v) {
  const cells = [];
  for (let i = 0; i < v.len; i++) {
    cells.push(isHorizontal(v.dir) ? [v.col + i, v.row] : [v.col, v.row + i]);
  }
  return cells;
}

export function frontOf(v) {
  switch (v.dir) {
    case 'R': return [v.col + v.len - 1, v.row];
    case 'D': return [v.col, v.row + v.len - 1];
    default: return [v.col, v.row]; // 'L' and 'U' face the top-left end
  }
}

/** Grid of vehicle ids (-1 = empty). */
export function occupancy(vehicles, size) {
  const grid = new Array(size * size).fill(-1);
  for (const v of vehicles) {
    for (const [c, r] of cellsOf(v)) grid[r * size + c] = v.id;
  }
  return grid;
}

/**
 * Drive v straight ahead.
 * Returns { blocked: false, distance } if it reaches the edge (distance = free cells to the edge),
 * or { blocked: true, free, blockerId } if another vehicle is in the way.
 */
export function pathResult(v, vehicles, size) {
  const grid = occupancy(vehicles, size);
  const { dx, dy } = DIRS[v.dir];
  let [c, r] = frontOf(v);
  let free = 0;
  for (;;) {
    c += dx;
    r += dy;
    if (c < 0 || r < 0 || c >= size || r >= size) return { blocked: false, distance: free };
    const id = grid[r * size + c];
    if (id !== -1 && id !== v.id) return { blocked: true, free, blockerId: id };
    free++;
  }
}

/**
 * Removing a vehicle only ever frees cells, so a greedy pass is exact:
 * keep removing any vehicle with a clear path; solvable if all get out.
 * Returns the exit order (ids) or null if stuck.
 */
export function solve(vehicles, size) {
  let left = vehicles.slice();
  const order = [];
  while (left.length) {
    const next = left.find((v) => !pathResult(v, left, size).blocked);
    if (!next) return null;
    order.push(next.id);
    left = left.filter((v) => v !== next);
  }
  return order;
}

/**
 * Difficulty measure: peel off every free vehicle at once, round after round.
 *   depth     = rounds needed (longest chain of "this one must go before that one")
 *   firstFree = vehicles free at the start (more = more ways to start, easier)
 * Returns null if the level is stuck.
 */
export function difficulty(vehicles, size) {
  let left = vehicles.slice();
  let depth = 0;
  let firstFree = 0;
  while (left.length) {
    const free = left.filter((v) => !pathResult(v, left, size).blocked);
    if (!free.length) return null;
    if (depth === 0) firstFree = free.length;
    depth++;
    left = left.filter((v) => !free.includes(v));
  }
  return { depth, firstFree };
}

/** Throws if a level is out of bounds, overlapping or unsolvable. */
export function validateLevel(level) {
  const vs = level.vehicles.map((v, id) => ({ ...v, id }));
  const seen = new Set();
  for (const v of vs) {
    if (!DIRS[v.dir]) throw new Error(`vehicle ${v.id}: bad dir ${v.dir}`);
    for (const [c, r] of cellsOf(v)) {
      if (c < 0 || r < 0 || c >= level.size || r >= level.size) throw new Error(`vehicle ${v.id} out of bounds`);
      const key = `${c},${r}`;
      if (seen.has(key)) throw new Error(`vehicle ${v.id} overlaps at ${key}`);
      seen.add(key);
    }
  }
  const order = solve(vs, level.size);
  if (!order) throw new Error('level is not solvable');
  return order;
}
