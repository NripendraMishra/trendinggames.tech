// Game rules, no DOM (the level checker in scripts/ uses this file too).
// The patch is a grid of cols × rows cells. Each cell holds a tier: 0 = empty, 1 = seed … MAX_TIER = prize pumpkin.
// Dropping an item on the same tier merges both into the next tier, on an empty cell moves it, on another tier swaps.

export const MAX_TIER = 6;

/** Level grid: one string per row, a digit is a tier, '.' is empty soil. */
export function createGame(level) {
  const rows = level.grid.length;
  const cols = level.grid[0].length;
  const cells = [];
  for (const line of level.grid) for (const ch of line) cells.push(ch === '.' ? 0 : Number(ch));
  return { level, cols, rows, cells, merges: 0 };
}

export const canMerge = (g, a, b) => a !== b && g.cells[a] > 0 && g.cells[a] === g.cells[b] && g.cells[a] < MAX_TIER;

/** Drop the item in cell a onto cell b. Returns { kind: 'merge' | 'move' | 'swap', tier }, or null if nothing happened. */
export function drop(g, a, b) {
  if (a === b || a < 0 || b < 0 || !g.cells[a]) return null;
  if (canMerge(g, a, b)) {
    const tier = g.cells[a] + 1;
    g.cells[a] = 0;
    g.cells[b] = tier;
    g.merges++;
    return { kind: 'merge', tier };
  }
  const t = g.cells[b];
  g.cells[b] = g.cells[a];
  g.cells[a] = t;
  return { kind: t ? 'swap' : 'move', tier: g.cells[b] };
}

/** Number of tiers that have at least one pair to merge right now. */
export function mergeableTiers(g) {
  const count = new Array(MAX_TIER + 1).fill(0);
  for (const t of g.cells) count[t]++;
  let n = 0;
  for (let t = 1; t < MAX_TIER; t++) if (count[t] >= 2) n++;
  return n;
}
