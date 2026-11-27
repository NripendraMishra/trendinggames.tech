// The rules, with no drawing: every bottle holds up to CAP layers of sand, listed bottom → top as colour letters.
// A pour moves the top run of one colour onto an empty bottle or onto the same colour, as much as fits.
// Used by the game and by the level checker (node), so no DOM here.

export const CAP = 4;
export const COLORS = 'ROYGTBPKWN'; // letters used in levels.js; SAND in theme.js has a colour for each

export function createGame(level) {
  return { level, bottles: level.bottles.map((s) => [...s]), moves: 0 };
}

export const topColor = (b) => b[b.length - 1];

/** How many layers of the top colour sit together at the top. */
export function topRun(b) {
  let n = 0;
  for (let i = b.length - 1; i >= 0 && b[i] === b[b.length - 1]; i--) n++;
  return n;
}

export function canPour(game, from, to) {
  if (from === to) return false;
  const a = game.bottles[from];
  const b = game.bottles[to];
  if (!a.length || b.length >= CAP) return false;
  return !b.length || topColor(b) === topColor(a);
}

/** Does the pour; returns { color, n } (layers moved) or null when it is not allowed. */
export function pour(game, from, to) {
  if (!canPour(game, from, to)) return null;
  const a = game.bottles[from];
  const b = game.bottles[to];
  const color = topColor(a);
  const n = Math.min(topRun(a), CAP - b.length);
  for (let i = 0; i < n; i++) b.push(a.pop());
  game.moves++;
  return { color, n };
}

/** Full of one colour, or empty. */
export const isDone = (b) => b.length === 0 || (b.length === CAP && b.every((c) => c === b[0]));
export const solved = (game) => game.bottles.every(isDone);
