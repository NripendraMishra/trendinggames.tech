// A "random but sensible" player for check-levels: it never pours a single-colour bottle into an empty one and
// never pours straight back, and it prefers pours onto the same colour 70% of the time. The share of games it
// wins inside the move budget is a rough measure of how forgiving a level is (fixed seed, so runs repeat).
import { createGame, canPour, pour, status } from '../src/sim.js';

export function randomPlayer(level, trials = 400) {
  let seed = 12345;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  let wins = 0;
  for (let t = 0; t < trials; t++) {
    const g = createGame(level);
    let last = null;
    for (;;) {
      const s = status(g);
      if (s === 'won') wins++;
      if (s !== 'play') break;
      const opts = [];
      for (let a = 0; a < g.bottles.length; a++) {
        for (let b = 0; b < g.bottles.length; b++) {
          if (!canPour(g, a, b)) continue;
          const src = g.bottles[a];
          if (!g.bottles[b].length && src.every((c) => c === src[0])) continue;
          if (last && last[0] === b && last[1] === a) continue;
          opts.push([a, b]);
        }
      }
      if (!opts.length) break;
      const good = opts.filter(([, b]) => g.bottles[b].length);
      const pick = good.length && rnd() < 0.7 ? good : opts;
      const [a, b] = pick[Math.floor(rnd() * pick.length)];
      pour(g, a, b);
      last = [a, b];
    }
  }
  return wins / trials;
}
