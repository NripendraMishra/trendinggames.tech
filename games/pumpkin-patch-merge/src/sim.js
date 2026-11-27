// Game rules, no DOM (the level checker in scripts/ uses this file too).
// The patch is a grid of cols × rows cells. Each cell holds:
//   0 = empty soil, 1 = seed … MAX_TIER = prize pumpkin, WEED = a weed (two weeds pulled together both vanish),
//   ROCK = a stone that never moves and takes up the cell.
// Dropping a plant on the same plant merges both into the next tier, on an empty cell moves it, on another item swaps.
// The seed bag drops one item (mostly seeds, sometimes a sprout or a weed) into a random empty cell per tap.
// Orders are filled by dragging the asked plant onto the order card. All orders filled = won.
// Lost = nothing useful is left to do: no pair to merge, nothing an open order wants, and the bag can't drop
// (the patch is full, or the bag is empty).

export const MAX_TIER = 6;
export const WEED = 7;
export const ROCK = 8;
export const SHOWN_ORDERS = 3; // order cards on screen at once; the rest wait in line
export const COINS = [0, 1, 3, 7, 15, 35, 80]; // coins paid per delivered plant, by tier

/** Small seeded random (mulberry32), so a level's bag drops the same way for the same moves. */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CHAR = { '.': 0, w: WEED, '#': ROCK };

/**
 * level = { name, grid: ['..1.', …], bag: { seeds, sprout?, weed?, seed? }, orders: [[tier, count], …] }
 * grid: a digit is a plant tier, 'w' a weed, '#' a rock, '.' empty soil.
 * bag.seeds = how many drops the bag holds; sprout / weed = the chance that a drop is a sprout / a weed.
 */
export function createGame(level) {
  const rows = level.grid.length;
  const cols = level.grid[0].length;
  const cells = [];
  for (const line of level.grid) for (const ch of line) cells.push(ch in CHAR ? CHAR[ch] : Number(ch));
  const bag = level.bag;
  return {
    level,
    cols,
    rows,
    cells,
    bag: bag.seeds,
    rand: rng(bag.seed ?? 1),
    orders: level.orders.map(([tier, need]) => ({ tier, need, got: 0 })),
    coins: 0,
    merges: 0,
    taps: 0,
  };
}

export const isPlant = (t) => t >= 1 && t <= MAX_TIER;
export const movable = (t) => t >= 1 && t <= WEED;

export function canMerge(g, a, b) {
  if (a === b) return false;
  const t = g.cells[a];
  return t === g.cells[b] && (isPlant(t) ? t < MAX_TIER : t === WEED);
}

/** Drop the item in cell a onto cell b. Returns { kind: 'merge' | 'clear' | 'move' | 'swap', tier } or null. */
export function drop(g, a, b) {
  if (a === b || a < 0 || b < 0 || !movable(g.cells[a]) || g.cells[b] === ROCK) return null;
  if (canMerge(g, a, b)) {
    g.merges++;
    if (g.cells[a] === WEED) {
      g.cells[a] = g.cells[b] = 0;
      return { kind: 'clear', tier: WEED };
    }
    const tier = g.cells[a] + 1;
    g.cells[a] = 0;
    g.cells[b] = tier;
    return { kind: 'merge', tier };
  }
  const t = g.cells[b];
  g.cells[b] = g.cells[a];
  g.cells[a] = t;
  return { kind: t ? 'swap' : 'move', tier: g.cells[b] };
}

/** Indices of the orders on screen right now (the first SHOWN_ORDERS that are not filled yet). */
export function shownOrders(g) {
  const out = [];
  for (let i = 0; i < g.orders.length && out.length < SHOWN_ORDERS; i++) if (g.orders[i].got < g.orders[i].need) out.push(i);
  return out;
}

export const canDeliver = (g, a, o) => isPlant(g.cells[a]) && shownOrders(g).includes(o) && g.orders[o].tier === g.cells[a];

/** Hand the plant in cell a to order o. Returns { tier, coins, filled } or null. */
export function deliver(g, a, o) {
  if (!canDeliver(g, a, o)) return null;
  const tier = g.cells[a];
  g.cells[a] = 0;
  const order = g.orders[o];
  order.got++;
  g.coins += COINS[tier];
  return { tier, coins: COINS[tier], filled: order.got === order.need };
}

export const emptyCells = (g) => g.cells.reduce((out, t, i) => (t === 0 ? (out.push(i), out) : out), []);

/** Tap the seed bag. Returns { cell, tier } or { fail: 'empty' | 'full' }. */
export function tapBag(g) {
  if (g.bag <= 0) return { fail: 'empty' };
  const empties = emptyCells(g);
  if (!empties.length) return { fail: 'full' };
  const { sprout = 0, weed = 0 } = g.level.bag;
  const r = g.rand();
  const tier = r < weed ? WEED : r < weed + sprout ? 2 : 1;
  const cell = empties[Math.floor(g.rand() * empties.length)];
  g.cells[cell] = tier;
  g.bag--;
  g.taps++;
  return { cell, tier };
}

export function hasPair(g) {
  const seen = new Set();
  for (const t of g.cells) {
    if (!(isPlant(t) ? t < MAX_TIER : t === WEED)) continue;
    if (seen.has(t)) return true;
    seen.add(t);
  }
  return false;
}

export function hasDelivery(g) {
  const wanted = new Set(shownOrders(g).map((o) => g.orders[o].tier));
  return g.cells.some((t) => wanted.has(t));
}

export const won = (g) => g.orders.every((o) => o.got >= o.need);

/** 'won', 'full' (lost: patch full), 'out' (lost: bag empty) or 'play'. */
export function status(g) {
  if (won(g)) return 'won';
  if (hasPair(g) || hasDelivery(g)) return 'play';
  if (g.bag > 0 && emptyCells(g).length) return 'play';
  return g.bag > 0 ? 'full' : 'out';
}
