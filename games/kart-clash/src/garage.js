// The garage and the save: paint jobs and decals bought with coins (looks only, they never change how a kart drives),
// the coins a match pays, and the saved progress (arenas won, best places, coins, what is owned and in use).
// No DOM except localStorage (guarded), so the check scripts can import it.
import { ARENAS } from './arena.js';

/** like = the bot colour (kartColors index) it looks like: that bot colour sits out while the player uses it. */
export const PAINTS = [
  { id: 'red', price: 0, like: 0 },
  { id: 'blue', price: 100, like: 1 },
  { id: 'green', price: 150, like: 3 },
  { id: 'yellow', price: 200, like: 2 },
  { id: 'orange', price: 250, like: 4 },
  { id: 'purple', price: 300, like: 5 },
  { id: 'teal', price: 350, like: 6 },
  { id: 'pink', price: 400, like: 7 },
  { id: 'black', price: 600, like: -1 },
  { id: 'white', price: 600, like: -1 },
  { id: 'gold', price: 1200, like: 2, metal: true },
  { id: 'chrome', price: 1500, like: -1, metal: true },
];
export const DECALS = [
  { id: 'none', price: 0 },
  { id: 'stripes', price: 250 },
  { id: 'checker', price: 400 },
  { id: 'flames', price: 600 },
  { id: 'bolt', price: 800 },
  { id: 'stars', price: 1000 },
];
export const paintOf = (id) => PAINTS.find((p) => p.id === id) || PAINTS[0];
export const decalOf = (id) => DECALS.find((d) => d.id === id) || DECALS[0];

/** The 7 bot colours (kartColors indices) for a player paint: the 8 base colours minus the one it looks like. */
export function botColors(paintId) {
  const like = paintOf(paintId).like;
  const out = [];
  for (let i = 0; i < 8 && out.length < 7; i++) if (i !== (like < 0 ? 0 : like)) out.push(i);
  return out;
}

// ---------- coins ----------
export const COIN_KO = 10;
export const COIN_PLACE = [100, 70, 50, 25, 20, 15, 10, 5];
export const COIN_FIRST_WIN = 100;
/** What a finished match pays: { ko, place, first, total }. */
export function matchCoins(place, ko, firstWin) {
  const c = { ko: ko * COIN_KO, place: COIN_PLACE[place - 1] || 0, first: firstWin ? COIN_FIRST_WIN : 0 };
  c.total = c.ko + c.place + c.first;
  return c;
}

// ---------- save ----------
const N = ARENAS.length;
export function freshProgress() {
  return {
    won: 0, // arenas won in a row from the first (arena won+1 is the furthest open one)
    best: Array(N).fill(0), // best place per arena (0 = not played)
    last: 0, // the arena "Play" starts
    coins: 0,
    paints: ['red'],
    decals: ['none'],
    paint: 'red',
    decal: 'none',
    played: 0,
    kos: 0,
  };
}
/** Read a saved object, keeping only values that make sense (an old or hand-edited save cannot break the game). */
export function cleanProgress(s) {
  const p = freshProgress();
  if (!s || typeof s !== 'object') return p;
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  if (int(s.won, 0, N)) p.won = s.won;
  if (Array.isArray(s.best)) p.best = p.best.map((_, i) => (int(s.best[i], 0, 8) ? s.best[i] : 0));
  if (int(s.coins, 0, 1e9)) p.coins = s.coins;
  if (int(s.played, 0, 1e9)) p.played = s.played;
  if (int(s.kos, 0, 1e9)) p.kos = s.kos;
  if (Array.isArray(s.paints)) p.paints = ['red', ...PAINTS.filter((x) => x.id !== 'red' && s.paints.includes(x.id)).map((x) => x.id)];
  if (Array.isArray(s.decals)) p.decals = ['none', ...DECALS.filter((x) => x.id !== 'none' && s.decals.includes(x.id)).map((x) => x.id)];
  if (p.paints.includes(s.paint)) p.paint = s.paint;
  if (p.decals.includes(s.decal)) p.decal = s.decal;
  if (int(s.last, 0, N - 1) && s.last <= openCount(p) - 1) p.last = s.last;
  if (s.muted === true) p.muted = true;
  return p;
}
/** Arenas open to play: the first, plus one more for every arena won in order. */
export const openCount = (p) => Math.min(N, p.won + 1);

export function loadProgress(key) {
  try {
    return cleanProgress(JSON.parse(localStorage.getItem(key)));
  } catch {
    return freshProgress();
  }
}
export function saveProgress(key, p) {
  try {
    localStorage.setItem(key, JSON.stringify(p));
  } catch {
    // private mode / storage full: the game still works, it just won't remember
  }
}

/**
 * Book a finished match into the progress. Returns what changed:
 * { coins: matchCoins(...), won, firstWin, unlocked (arena index or -1), newBest }.
 */
export function recordMatch(p, arena, place, ko, winPlaces) {
  const won = place <= winPlaces;
  const firstWin = won && !(p.best[arena] >= 1 && p.best[arena] <= winPlaces);
  const newBest = p.best[arena] === 0 || place < p.best[arena];
  if (newBest) p.best[arena] = place;
  let unlocked = -1;
  if (won && arena === p.won) {
    p.won = Math.min(N, p.won + 1);
    if (p.won < N) unlocked = p.won;
  }
  const coins = matchCoins(place, ko, firstWin);
  p.coins += coins.total;
  p.played++;
  p.kos += ko;
  // "Play" next time: the next arena after a win (if it is open), else this one again
  p.last = won && arena + 1 < openCount(p) ? arena + 1 : arena;
  return { coins, won, firstWin, unlocked, newBest };
}

/** Buy (if needed and affordable) and use a paint or decal. kind 'paint' | 'decal'. Returns true if it is now in use. */
export function buyOrUse(p, kind, id) {
  const list = kind === 'paint' ? PAINTS : DECALS;
  const item = list.find((x) => x.id === id);
  if (!item) return false;
  const owned = kind === 'paint' ? p.paints : p.decals;
  if (!owned.includes(id)) {
    if (p.coins < item.price) return false;
    p.coins -= item.price;
    owned.push(id);
  }
  p[kind] = id;
  return true;
}
