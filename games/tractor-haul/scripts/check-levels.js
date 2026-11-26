// Headless level checker: npm run check-levels [levelNumbers...]
// For every level it drives
//   - "full gas": only holds gas, started after 5 different waits. It must NOT earn 3 stars in any of them.
//   - a careful bot that looks ahead like a player: it slows down before sharp crests, dips and bumps (where the
//     tractor would leave the ground: v^2 * curvature > g * margin) and goes up to a top speed elsewhere.
//     Many (top speed, margin) pairs are tried. Every level must be finishable with all pumpkins (2 stars), and
//     the fastest such run must beat the par time (3 stars possible). It prints a suggested par (fastest x 1.25).
import { createGame, stepGame, delivered, wrapAngle, groundYAt } from '../src/physics.js';
import { LEVELS } from '../src/levels.js';

const TOPS = [10, 14, 18, 22, 26, 30, 35, 40]; // km/h
const MARGINS = [0.25, 0.4, 0.6, 0.85]; // share of g allowed as "lift" over a crest

// road curvature per 0.5 m (bridges count as flat: the pit walls under them are never driven on)
function curvatureMap(g) {
  const surf = (x) => {
    const b = g.bridges.find((br) => x >= br.x0 && x <= br.x1);
    return b ? b.y : groundYAt(g.pts, x);
  };
  const map = [];
  for (let x = 0; x <= g.finishX + 20; x += 0.5) {
    const s1 = surf(x + 0.5) - surf(x);
    const s0 = surf(x) - surf(x - 0.5);
    map.push(Math.abs(s1 - s0) / 0.25);
  }
  return map;
}

// A player never presses gas on the very first frame: the load settles first. The physics is chaotic, so
// tiny start differences change the result — full gas is tried with several start delays.
const GAS_DELAYS = [0.5, 1, 1.5, 2, 2.5];
const SETTLE = 1;

function run(levelIndex, makePolicy, delay = SETTLE) {
  const g = createGame(levelIndex);
  const policy = makePolicy(g);
  const limit = Math.max(120, g.level.par * 4);
  const input = { gas: false, brake: false };
  for (let t = 0; t < delay; t += 1 / 60) stepGame(g, input); // standing still, clock not started
  while (g.status === 'drive' && g.time < limit) {
    Object.assign(input, policy(g.tractor.chassis));
    stepGame(g, input);
    g.events.length = 0;
  }
  return { status: g.time >= limit ? 'timeout' : g.status, left: delivered(g), time: g.time, stars: g.stars, x: g.tractor.chassis.getPosition().x };
}

const careful = (top, margin) => (g) => {
  const kappa = curvatureMap(g);
  return (c) => {
    const ang = wrapAngle(c.getAngle()) * 57.3;
    const v = c.getLinearVelocity().x;
    const x = c.getPosition().x;
    let k = 0;
    for (let px = x - 2; px <= x + 4 + Math.max(0, v) * 0.9; px += 0.5) k = Math.max(k, kappa[Math.round(px / 0.5)] || 0);
    const safe = k > 0 ? Math.sqrt((10 * margin) / k) * 3.6 : Infinity;
    const target = Math.max(5, Math.min(top, safe));
    const kmh = v * 3.6;
    return { gas: ang < 40 && kmh < target, brake: ang > 50 || kmh > target + 4 };
  };
};

const only = process.argv.slice(2).map(Number).filter(Boolean);
let problems = 0;
for (let i = 0; i < LEVELS.length; i++) {
  if (only.length && !only.includes(i + 1)) continue;
  const L = LEVELS[i];
  const gasRuns = GAS_DELAYS.map((d) => run(i, () => () => ({ gas: true, brake: false }), d));
  const gas = gasRuns[1];
  const gasStars3 = gasRuns.filter((r) => r.stars === 3).length;
  const runs = TOPS.flatMap((top) => MARGINS.map((m) => ({ top, m, ...run(i, careful(top, m)) })));
  const full = runs.filter((r) => r.status === 'won' && r.left === L.pumpkins);
  const best = full.reduce((a, r) => (!a || r.time < a.time ? r : a), null);
  const issues = [];
  if (!best) issues.push('no bot run delivered every pumpkin');
  else if (best.time > L.par) issues.push(`par ${L.par}s is faster than the best bot run`);
  if (gasStars3) issues.push(`full gas earns 3 stars (${gasStars3}/${GAS_DELAYS.length} starts)`);
  problems += issues.length;
  const fmt = (r) => `${r.status}${r.status === 'won' ? ` ${r.left}/${L.pumpkins} ${r.time.toFixed(1)}s` : ` x=${r.x.toFixed(0)}`}`;
  console.log(
    `${String(i + 1).padStart(2)} ${L.name.padEnd(16)} gas: ${fmt(gas).padEnd(20)} [${gasRuns.map((r) => (r.status === 'won' ? r.left : 'x')).join('')}] best: ${best ? `${best.time.toFixed(1)}s @${best.top}km/h m${best.m}` : '-'}`.padEnd(78) +
      ` par ${L.par} (suggest ${best ? Math.ceil(best.time * 1.25) : '-'}) ${issues.length ? '✗ ' + issues.join('; ') : '✓'}`,
  );
  if (issues.length || process.env.VERBOSE) console.log('   ' + runs.map((r) => `${r.top}/${r.m}:${r.status === 'won' ? `${r.left}/${r.time.toFixed(0)}s` : r.status}`).join('  '));
}
console.log(problems ? `\n${problems} problem(s)` : '\nall levels OK');
process.exitCode = problems ? 1 : 0;
