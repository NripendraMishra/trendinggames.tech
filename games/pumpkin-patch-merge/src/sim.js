// Game rules, no DOM (the level checker in scripts/ uses this file too).
// The patch is a grid of cols × rows cells. Each cell holds:
//   0 = empty soil, 1 = seed … MAX_TIER = prize pumpkin, WEED = a weed (two weeds pulled together both vanish),
//   ROCK = a stone that never moves and takes up the cell.
// Dropping a plant on the same plant merges both into the next tier, on an empty cell moves it, on another item swaps.
// The seed bag drops one item (mostly seeds, sometimes a sprout or a weed) into a random empty cell: when the player
// taps it, and — on levels with seed rain — by itself every few seconds, a little faster after every drop.
// Orders are filled by dragging the asked plant onto the order card. All orders filled = won.
// Lost ("patch full"): with seed rain, a drop is due and no cell is free. Without rain (the tutorial level): the
// patch is full and nothing is left to merge or sell.

export const MAX_TIER = 6;
export const WEED = 7;
export const ROCK = 8;
export const SHOWN_ORDERS = 3; // order cards on screen at once; the rest wait in line
export const COINS = [0, 1, 3, 7, 15, 35, 80]; // coins paid per delivered plant, by tier

/** Small seeded random (mulberry32), so a level's bag drops the same items in the same order every time. */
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
 * level = { name, grid, bag: { sprout?, weed?, seed? }, rain?: { every, min, speedup }, orders: [[tier, count], …], par }
 * grid: one string per row; a digit is a plant tier, 'w' a weed, '#' a rock, '.' empty soil.
 * bag: the chance that a drop is a sprout / a weed (else a seed), and the random seed for the drops.
 * rain: seconds between drops at the start, the fastest it gets, and the factor per drop (e.g. 0.98).
 * par: winning time in seconds for 3 stars (set from scripts/check-levels.js).
 */
export function createGame(level) {
  const rows = level.grid.length;
  const cols = level.grid[0].length;
  const cells = [];
  for (const line of level.grid) for (const ch of line) cells.push(ch in CHAR ? CHAR[ch] : Number(ch));
  const g = {
    level,
    cols,
    rows,
    cells,
    rand: rng(level.bag.seed ?? 1),
    orders: level.orders.map(([tier, need]) => ({ tier, need, got: 0 })),
    coins: 0,
    merges: 0,
    taps: 0, // drops so far (tapped or rained)
    time: 0,
    overflow: false,
    rainT: 0,
  };
  g.rainT = rainEvery(g);
  return g;
}

/** Seconds until the next rain drop is due after a drop (Infinity without rain). */
export function rainEvery(g) {
  const r = g.level.rain;
  if (!r) return Infinity;
  return Math.max(r.min, r.every * (r.speedup ?? 1) ** g.taps);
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

/** One drop from the bag into a random empty cell. Returns { cell, tier } or { fail: 'full' }. */
function dropOne(g) {
  const empties = emptyCells(g);
  if (!empties.length) return { fail: 'full' };
  const { sprout = 0, weed = 0 } = g.level.bag;
  const r = g.rand();
  const tier = r < weed ? WEED : r < weed + sprout ? 2 : 1;
  const cell = empties[Math.floor(g.rand() * empties.length)];
  g.cells[cell] = tier;
  g.taps++;
  return { cell, tier };
}

/** The player taps the bag: one drop now, and the rain timer starts over. Returns { cell, tier } or { fail }. */
export function tapBag(g) {
  if (g.overflow || won(g)) return { fail: 'over' };
  const r = dropOne(g);
  if (!r.fail) g.rainT = rainEvery(g);
  return r;
}

/** Let time pass: the clock runs and seed rain falls. Returns the drops that happened ([{ cell, tier } | { fail }]). */
export function tick(g, dt) {
  if (g.overflow || won(g)) return [];
  g.time += dt;
  const out = [];
  g.rainT -= dt;
  while (g.rainT <= 0 && !g.overflow) {
    const r = dropOne(g);
    out.push(r);
    if (r.fail) g.overflow = true;
    else g.rainT += rainEvery(g);
  }
  return out;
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

/** 'won', 'full' (lost: the patch is full) or 'play'. */
export function status(g) {
  if (won(g)) return 'won';
  if (g.overflow) return 'full';
  if (g.level.rain || hasPair(g) || hasDelivery(g) || emptyCells(g).length) return 'play';
  return 'full';
}

/** Stars for a win in `time` seconds: 3 within par, 2 within par × 1.35 + 3 s, else 1. */
export function stars(level, time) {
  if (time <= level.par) return 3;
  return time <= level.par * 1.35 + 3 ? 2 : 1;
}
