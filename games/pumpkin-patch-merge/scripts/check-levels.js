// Checks every level by letting bots play it on the real rules (src/sim.js) with the real clock and seed rain.
// A bot makes one action (sell, pull weeds, merge, tap) every `act` seconds:
//   fast   0.6 s — must always win
//   normal 1.0 s — must always win; its winning time × 1.2 (rounded up) is the level's par (3 stars)
//   slow   1.5 s — shows where the levels start to need real speed
//   casual about 1.1 s, sometimes merges the wrong pair or taps when it shouldn't; its win rate over many runs
//          shows the difficulty curve.
// Run: npm run check-levels
import { LEVELS } from '../src/levels.js';
import { createGame, tick, tapBag, drop, deliver, status, shownOrders, canDeliver, emptyCells, rng, WEED } from '../src/sim.js';

const DT = 0.05;
const RUNS = 200;

const pairOf = (g, t) => {
  const idx = [];
  g.cells.forEach((v, i) => v === t && idx.push(i));
  return idx.length >= 2 ? idx : null;
};

/** One action by the bot. Returns true if it did something. */
function act(g, rand, careless) {
  for (const o of shownOrders(g)) {
    const a = g.cells.findIndex((_, i) => canDeliver(g, i, o));
    if (a >= 0) return Boolean(deliver(g, a, o));
  }
  const tiers = [WEED, 1, 2, 3, 4, 5].filter((t) => pairOf(g, t));
  const free = emptyCells(g).length;
  if (careless && rand() < careless * 0.5 && free > 0) {
    tapBag(g); // a careless tap while there was something better to do
    return true;
  }
  if (tiers.length) {
    const t = careless && rand() < careless ? tiers[Math.floor(rand() * tiers.length)] : tiers[0];
    const [a, b] = pairOf(g, t);
    return Boolean(drop(g, a, b));
  }
  // nothing to merge: tap for more seeds while there is room to spare (always, without rain)
  if (free > (g.level.rain ? 2 : 0)) return !tapBag(g).fail;
  return false;
}

function play(level, { act: speed, jitter = 0, careless = 0, rand = Math.random }) {
  const g = createGame(level);
  let next = speed;
  while (g.time < 900) {
    tick(g, DT);
    const s = status(g);
    if (s !== 'play') return { result: s, time: g.time };
    next -= DT;
    if (next <= 0) next = act(g, rand, careless) ? speed * (1 + (rand() * 2 - 1) * jitter) : 0.1;
    const s2 = status(g);
    if (s2 !== 'play') return { result: s2, time: g.time };
  }
  return { result: 'timeout', time: g.time };
}

const fmt = (r) => (r.result === 'won' ? `won ${r.time.toFixed(0)}s` : r.result);
let bad = 0;
console.log('lvl  name                 patch  par   fast        normal      slow        casual win%');
LEVELS.forEach((level, i) => {
  const fast = play(level, { act: 0.6 });
  const normal = play(level, { act: 1.0 });
  const slow = play(level, { act: 1.5 });
  const rand = rng(1000 + i);
  let wins = 0;
  for (let k = 0; k < RUNS; k++) if (play(level, { act: 1.1, jitter: 0.35, careless: 0.15, rand }).result === 'won') wins++;
  // par leaves a human 20% more time than the 1-second bot (dragging is slower than a bot's click)
  const par = normal.result === 'won' ? Math.ceil(normal.time * 1.2) : NaN;
  const problems = [];
  if (fast.result !== 'won') problems.push('fast bot loses');
  if (normal.result !== 'won') problems.push('normal bot loses');
  else if (level.par !== par) problems.push(`par is ${level.par}, should be ${par}`);
  const g = createGame(level);
  console.log(
    [
      String(i + 1).padStart(3),
      ' ',
      level.name.padEnd(20),
      `${g.cols}x${g.rows}`.padStart(5),
      String(level.par).padStart(4),
      ' ',
      fmt(fast).padEnd(11),
      fmt(normal).padEnd(11),
      fmt(slow).padEnd(11),
      `${Math.round((wins / RUNS) * 100)}%`.padStart(6),
    ].join(' ') + (problems.length ? `   << ${problems.join('; ')}` : ''),
  );
  if (problems.length) bad++;
});
console.log(bad ? `\n${bad} level(s) need fixing` : `\nAll ${LEVELS.length} levels OK`);
process.exitCode = bad ? 1 : 0;
