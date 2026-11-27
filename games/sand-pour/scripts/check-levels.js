// Checks every level in src/levels.js:
//  - the shape: known colour letters, each colour exactly CAP times, no bottle over CAP, at most 10 bottles,
//    no bottle already finished at the start;
//  - par: a full search (solve.js) must find exactly level.par moves, and its solution, played through the
//    real rules, must win with 3 stars inside the move budget;
//  - a feel for difficulty: how often a "random but sensible" player wins inside the budget.
// Exits with code 1 when something is wrong.
import { LEVELS } from '../src/levels.js';
import { CAP, COLORS, createGame, pour, status, limits, starsFor, corked } from '../src/sim.js';
import { solve, replay } from './solve.js';
import { randomPlayer } from './random-player.js';

let bad = 0;
const fail = (i, msg) => {
  bad++;
  console.log(`  ✗ level ${i + 1}: ${msg}`);
};

console.log('level  name             bottles colours  par  ★★★  ★★  max  states  random-win');
LEVELS.forEach((L, i) => {
  const count = {};
  for (const b of L.bottles) for (const c of b) count[c] = (count[c] || 0) + 1;
  for (const [c, n] of Object.entries(count)) {
    if (!COLORS.includes(c)) fail(i, `unknown colour ${c}`);
    if (n !== CAP) fail(i, `colour ${c} appears ${n} times`);
  }
  if (L.bottles.some((b) => b.length > CAP)) fail(i, 'a bottle holds too much');
  if (L.bottles.length > 10) fail(i, 'more than 10 bottles');
  if (L.bottles.some((b) => corked([...b]))) fail(i, 'a bottle is already finished');

  const r = solve(L);
  if (r.par < 0) fail(i, r.hitLimit ? 'search too big' : 'cannot be solved');
  else if (r.par !== L.par) fail(i, `par is ${L.par} in levels.js but the search finds ${r.par}`);
  else {
    const g = createGame(L);
    for (const [a, b] of replay(L, r.path)) pour(g, a, b);
    if (status(g) !== 'won' || starsFor(L, g.moves) !== 3) fail(i, 'the solution does not win with 3 stars');
  }
  const lim = limits(L);
  const win = randomPlayer(L);
  console.log(
    `${String(i + 1).padStart(5)}  ${L.name.padEnd(16)} ${String(L.bottles.length).padStart(7)} ${String(Object.keys(count).length).padStart(7)}` +
      `  ${String(r.par).padStart(3)}  ${String(lim.star3).padStart(3)}  ${String(lim.star2).padStart(2)}  ${String(lim.max).padStart(3)}` +
      `  ${String(r.states).padStart(6)}  ${(win * 100).toFixed(0).padStart(5)}%`,
  );
});

if (bad) {
  console.log(`\n${bad} problem(s) found.`);
  process.exit(1);
}
console.log(`\nAll ${LEVELS.length} levels OK.`);
