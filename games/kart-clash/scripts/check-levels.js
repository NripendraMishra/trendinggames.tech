// npm run check-levels [-- --n 10] [-- --arena 3]
// Checks every arena:
//  1. layout: start spots, item boxes and boost pads are on free floor, and a kart can drive from the first start
//     spot to every one of them (flood fill on a grid with the kart's size);
//  2. play: headless 3-minute matches against the arena's own bots, with the player's kart driven by
//     - a careless driver (random directions, fires items at once): must usually LOSE (top 3 at most 25%),
//       otherwise the loss (and the horror jump scare) never shows;
//     - a normal bot: shows how the difficulty climbs from arena to arena;
//     - a hard bot: must be able to WIN (top 3 at least 25%), so every arena can be beaten;
//     and no kart leaves the arena, no bot is stuck for long, and there is enough fighting (KOs per match).
import { ARENAS } from '../src/arena.js';
import { createMatch, stepMatch, placeOf, standings, WIN_PLACES } from '../src/match.js';
import { KART_R, blocked, speed } from '../src/sim.js';

const arg = (name, def) => {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? +process.argv[i + 1] : def;
};
const N = arg('n', 10);
const ONLY = arg('arena', 0);

const RULES = { carelessMax: 0.25, hardMin: 0.25, koMin: 20, koMax: 120, stuckMax: 6 };

function layout(a) {
  const errs = [];
  const r = KART_R;
  for (const [i, s] of a.starts.entries()) if (blocked(a, s.x, s.y, r + 4)) errs.push(`start ${i} is blocked`);
  for (const [i, b] of a.boxes.entries()) if (blocked(a, b.x, b.y, r)) errs.push(`box ${i} is blocked`);
  for (const [i, p] of a.pads.entries()) if (blocked(a, p.x, p.y, r)) errs.push(`pad ${i} is blocked`);
  for (let i = 0; i < a.starts.length; i++)
    for (let j = i + 1; j < a.starts.length; j++)
      if (Math.hypot(a.starts[i].x - a.starts[j].x, a.starts[i].y - a.starts[j].y) < r * 3) errs.push(`starts ${i} and ${j} overlap`);
  // flood fill from start 0
  const G = 20, nx = Math.ceil(a.w / G), ny = Math.ceil(a.h / G);
  const seen = new Uint8Array(nx * ny);
  const free = (ix, iy) => ix >= 0 && iy >= 0 && ix < nx && iy < ny && !blocked(a, ix * G + G / 2, iy * G + G / 2, r);
  const cell = (x, y) => [Math.floor(x / G), Math.floor(y / G)];
  const [sx, sy] = cell(a.starts[0].x, a.starts[0].y);
  const q = [[sx, sy]];
  seen[sy * nx + sx] = 1;
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= nx || Y >= ny || seen[Y * nx + X] || !free(X, Y)) continue;
      seen[Y * nx + X] = 1;
      q.push([X, Y]);
    }
  }
  const reach = (p) => {
    const [x, y] = cell(p.x, p.y);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (seen[(y + dy) * nx + x + dx]) return true;
    return false;
  };
  for (const [i, s] of a.starts.entries()) if (!reach(s)) errs.push(`start ${i} cannot be reached`);
  for (const [i, b] of a.boxes.entries()) if (!reach(b)) errs.push(`box ${i} cannot be reached`);
  for (const [i, p] of a.pads.entries()) if (!reach(p)) errs.push(`pad ${i} cannot be reached`);
  let open = 0;
  for (const v of seen) open += v;
  return { errs, floor: Math.round(open * G * G / 1e4) }; // drivable floor in 100x100 units
}

function play(a, playerBot, seed) {
  const m = createMatch({ arena: a, seed, playerBot });
  const run = new Array(8).fill(0);
  let worst = 0, oob = 0;
  while (m.phase !== 'end') {
    stepMatch(m, {});
    if (m.phase !== 'race') continue;
    for (const k of m.world.karts) {
      if (k.out > 0) continue;
      const watch = k.id !== 0 || playerBot !== 'careless'; // the careless test driver gets itself stuck on purpose
      if (k.x < 0 || k.y < 0 || k.x > a.w || k.y > a.h) oob++;
      if (watch && k.ghost <= 0 && k.spin <= 0 && speed(k) < 30) run[k.id] += 1 / 60;
      else {
        worst = Math.max(worst, run[k.id]);
        run[k.id] = 0;
      }
    }
  }
  worst = Math.max(worst, ...run);
  const st = standings(m);
  return { place: placeOf(m, m.player), ko: st.reduce((s, k) => s + k.ko, 0), worst, oob };
}

let fails = 0;
const t0 = Date.now();
const pct = (x) => `${Math.round(x * 100)}%`.padStart(4);
console.log(`Kart Clash: ${ARENAS.length} arenas, ${N} matches per driver (win = top ${WIN_PLACES} of 8)\n`);
for (const [ai, a] of ARENAS.entries()) {
  if (ONLY && ONLY !== ai + 1) continue;
  const L = layout(a);
  const res = {};
  let ko = 0, worst = 0, oob = 0;
  for (const pb of ['careless', 'normal', 'hard']) {
    let top = 0;
    for (let i = 0; i < N; i++) {
      const r = play(a, pb, 1000 + ai * 101 + i * 7);
      if (r.place <= WIN_PLACES) top++;
      ko += r.ko;
      worst = Math.max(worst, r.worst);
      oob += r.oob;
    }
    res[pb] = top / N;
  }
  ko /= N * 3;
  const errs = [...L.errs];
  if (res.careless > RULES.carelessMax) errs.push(`a careless player wins too often (${pct(res.careless)})`);
  if (res.hard < RULES.hardMin) errs.push(`too hard: a hard bot as the player only wins ${pct(res.hard)}`);
  if (ko < RULES.koMin || ko > RULES.koMax) errs.push(`KOs per match ${ko.toFixed(0)} (want ${RULES.koMin}-${RULES.koMax})`);
  if (worst > RULES.stuckMax) errs.push(`a bot was stuck for ${worst.toFixed(1)} s`);
  if (oob) errs.push(`${oob} steps with a kart outside the arena`);
  const mix = ['easy', 'normal', 'hard'].map((s) => a.skill.filter((x) => x === s).length).join('/');
  console.log(
    `${String(ai + 1).padStart(2)}. ${a.name.padEnd(13)} bots e/n/h ${mix}  top-3: careless ${pct(res.careless)}  normal ${pct(res.normal)}  hard ${pct(res.hard)}` +
      `  KOs ${ko.toFixed(0).padStart(3)}  stuck ${worst.toFixed(1)} s  ${errs.length ? 'FAIL' : 'ok'}`,
  );
  for (const e of errs) console.log('      - ' + e);
  if (errs.length) fails++;
}
console.log(`\n${fails ? fails + ' arena(s) FAILED' : 'all arenas ok'} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(fails ? 1 : 0);
