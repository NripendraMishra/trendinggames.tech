// The rules, with no drawing: every bottle holds up to CAP layers of sand, listed bottom → top as colour letters.
// A pour moves the top run of one colour onto an empty bottle or onto the same colour, as much as fits.
// Every level has a move budget built from its par (the fewest moves, found by the level checker).
// Used by the game and by the level checker (node), so no DOM here.

export const CAP = 4;
export const COLORS = 'ROYGTBPKWN'; // letters used in levels.js; SAND in theme.js has a colour for each

export function createGame(level) {
  return { level, bottles: level.bottles.map((s) => [...s]), moves: 0, history: [] };
}

export const topColor = (b) => b[b.length - 1];

/** How many layers of the top colour sit together at the top. */
export function topRun(b) {
  let n = 0;
  for (let i = b.length - 1; i >= 0 && b[i] === b[b.length - 1]; i--) n++;
  return n;
}

/** A finished bottle (full of one colour) is corked: nothing can be poured out of it. */
export function canPour(game, from, to) {
  if (from === to) return false;
  const a = game.bottles[from];
  const b = game.bottles[to];
  if (!a.length || corked(a) || b.length >= CAP) return false;
  return !b.length || topColor(b) === topColor(a);
}

/** Does the pour; returns { from, to, color, n } (layers moved) or null when it is not allowed. */
export function pour(game, from, to) {
  if (!canPour(game, from, to)) return null;
  const a = game.bottles[from];
  const b = game.bottles[to];
  const color = topColor(a);
  const n = Math.min(topRun(a), CAP - b.length);
  for (let i = 0; i < n; i++) b.push(a.pop());
  game.moves++;
  const m = { from, to, color, n };
  if (game.history) game.history.push(m);
  return m;
}

/**
 * Takes the last pour back: the sand goes back where it came from. The move it used stays spent (moves is not
 * lowered), so undo helps out of a mistake but costs a move. Returns the pour that was undone, or null.
 */
export function undo(game) {
  const m = game.history.pop();
  if (!m) return null;
  const a = game.bottles[m.from];
  const b = game.bottles[m.to];
  for (let i = 0; i < m.n; i++) a.push(b.pop());
  return m;
}

/** Is there any pour left at all? */
export function anyMove(game) {
  const n = game.bottles.length;
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (canPour(game, a, b)) return true;
  return false;
}

/** Full of one colour, or empty. */
export const isDone = (b) => b.length === 0 || (b.length === CAP && b.every((c) => c === b[0]));
export const solved = (game) => game.bottles.every(isDone);
/** A finished bottle that gets a cork. */
export const corked = (b) => b.length === CAP && isDone(b);

// ---------- move budget and stars ----------
/** par = fewest moves. 3 stars up to star3 moves, 2 up to star2, 1 up to max; past max the level is lost. */
export function limits(level) {
  const par = level.par;
  return { par, star3: par + Math.floor(par / 8), star2: par + Math.ceil(par / 3), max: par + Math.max(4, Math.ceil(par * 0.6)) };
}

export function starsFor(level, moves) {
  const L = limits(level);
  return moves <= L.star3 ? 3 : moves <= L.star2 ? 2 : moves <= L.max ? 1 : 0;
}

/** 'won', 'out' (no moves left in the budget), 'stuck' (no pour possible) or 'play'. */
export function status(game) {
  if (solved(game)) return 'won';
  if (game.moves >= limits(game.level).max) return 'out';
  if (!anyMove(game)) return 'stuck';
  return 'play';
}
