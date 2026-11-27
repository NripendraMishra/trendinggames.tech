// Finds the fewest moves for a level with a breadth-first search over the rules in src/sim.js.
// Bottles are interchangeable, so a state is the sorted list of its bottles. Pours that can never help are left
// out: a bottle holding one colour only is not poured into an empty bottle, and of several empty bottles only
// the first is tried.
import { createGame, canPour, pour, solved } from '../src/sim.js';

const key = (bottles) => bottles.map((b) => b.join('')).sort().join('|');

/** Returns { par, path: [[from, to], …], states } or { par: -1 } when it can't be solved (or limit was hit). */
export function solve(level, limit = 3e6) {
  const start = createGame(level).bottles;
  const seen = new Map([[key(start), null]]); // key → [parent key, from, to]
  let frontier = [start];
  for (let depth = 0; frontier.length; depth++) {
    const next = [];
    for (const bottles of frontier) {
      if (solved({ bottles })) return { par: depth, path: pathTo(seen, key(bottles)), states: seen.size };
      const k0 = key(bottles);
      let firstEmpty = -1;
      for (let b = 0; b < bottles.length; b++) if (!bottles[b].length && firstEmpty < 0) firstEmpty = b;
      for (let a = 0; a < bottles.length; a++) {
        const src = bottles[a];
        const oneColour = src.every((c) => c === src[0]);
        for (let b = 0; b < bottles.length; b++) {
          if (!bottles[b].length && (b !== firstEmpty || oneColour)) continue;
          const g = { bottles };
          if (!canPour(g, a, b)) continue;
          const h = { bottles: bottles.map((x) => x.slice()), moves: 0 };
          pour(h, a, b);
          const k = key(h.bottles);
          if (seen.has(k)) continue;
          seen.set(k, [k0, a, b]);
          if (seen.size > limit) return { par: -1, states: seen.size, hitLimit: true };
          next.push(h.bottles);
        }
      }
    }
    frontier = next;
  }
  return { par: -1, states: seen.size };
}

// The path is rebuilt from the sorted keys, so the bottle numbers are found again by replaying it.
function pathTo(seen, k) {
  const keys = [];
  for (let at = k; seen.get(at); at = seen.get(at)[0]) keys.unshift(at);
  return keys;
}

/** Turns the list of state keys from solve() into real moves [from, to] for the level's bottle order. */
export function replay(level, keys) {
  const g = createGame(level);
  const moves = [];
  for (const want of keys) {
    let found = false;
    for (let a = 0; a < g.bottles.length && !found; a++) {
      for (let b = 0; b < g.bottles.length && !found; b++) {
        if (!canPour(g, a, b)) continue;
        const h = { bottles: g.bottles.map((x) => x.slice()), moves: 0 };
        pour(h, a, b);
        if (key(h.bottles) === want) {
          pour(g, a, b);
          moves.push([a, b]);
          found = true;
        }
      }
    }
    if (!found) throw new Error('replay failed');
  }
  return moves;
}
