// Level checker: `npm run check-levels`.
// For every level:
//   1. the board builds (no belts colliding, nothing off the board)
//   2. every jar colour has a matching box it can reach from its chute
//   3. a perfect bot (always sets each switch for the next jar coming to it) wins with 3 stars
//   4. a human has time to react: whenever a switch must change between two jars (or after a
//      shaky switch flipped itself) there are at least MIN_WINDOW seconds before the next jar
//      reaches its centre
//   5. jars never bunch up: two jars stay MIN_DIST tiles apart (except across a bridge)
//   6. doing nothing never earns 3 stars
import { LEVELS } from '../src/levels.js';
import { createGame, stepGame, flipSwitch, nextSwitch, reachFrom, jarPos, isCrossing, DIRS, OPP } from '../src/sim.js';

const MIN_WINDOW = 0.6; // seconds
const MIN_DIST = 0.7; // tiles (a jar is 0.54 tiles wide)
const LIMIT = 600; // seconds of game time before giving up

/** Set every switch for the nearest jar heading to it. */
function botMove(g) {
  const best = new Map(); // switch → { dist, jar }
  for (const j of g.jars) {
    const n = nextSwitch(g.board, j);
    if (n && (!best.has(n.sw) || n.dist < best.get(n.sw).dist)) best.set(n.sw, { dist: n.dist, jar: j });
  }
  for (const [sw, { jar }] of best) {
    const want = sw.reach.findIndex((set) => set.has(jar.color));
    if (want >= 0 && want !== sw.state) flipSwitch(g, sw);
  }
}

function play(level, bot) {
  const g = createGame(level);
  const locks = new Map(); // switch → [{ time, state }]
  const autos = new Map(); // switch → [time]
  let minDist = Infinity;
  while (!g.over && g.time < LIMIT) {
    if (bot) botMove(g);
    stepGame(g);
    for (const ev of g.events) {
      if (ev.type === 'lock') (locks.get(ev.tile) || locks.set(ev.tile, []).get(ev.tile)).push({ time: g.time, state: ev.state });
      if (ev.type === 'auto') (autos.get(ev.tile) || autos.set(ev.tile, []).get(ev.tile)).push(g.time);
    }
    g.events.length = 0;
    // spacing between jars (a jar on a crossing tile may pass over / under another)
    const pts = g.jars.filter((j) => !isCrossing(g.board.get(j.c, j.r))).map((j) => jarPos(j, g.board));
    for (let a = 0; a < pts.length; a++)
      for (let b = a + 1; b < pts.length; b++) minDist = Math.min(minDist, Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y));
  }
  // reaction windows
  let minWindow = Infinity;
  for (const [sw, list] of locks) {
    for (let k = 1; k < list.length; k++)
      if (list[k].state !== list[k - 1].state) minWindow = Math.min(minWindow, list[k].time - list[k - 1].time);
    for (const ta of autos.get(sw) || []) {
      const next = list.find((l) => l.time > ta);
      if (next) minWindow = Math.min(minWindow, next.time - ta);
    }
  }
  return { g, minWindow, minDist };
}

let problems = 0;
LEVELS.forEach((level, i) => {
  const name = `${String(i + 1).padStart(2)} ${level.name.padEnd(17)}`;
  const issues = [];
  let g0;
  try {
    g0 = createGame(level);
  } catch (e) {
    console.log(`${name} ✗ ${e.message}`);
    problems++;
    return;
  }
  // colours each chute can reach
  g0.drops.forEach((d, k) => {
    const s = d.tile;
    const reach = reachFrom(g0.board, s.c + DIRS[s.out][0], s.r + DIRS[s.out][1], OPP[s.out]);
    for (const c of new Set(d.queue.filter(Boolean))) if (!reach.has(c)) issues.push(`chute ${k + 1} has ${c} jars but no ${c} box`);
  });
  const boxes = [...g0.board.tiles.values()].filter((t) => t.kind === 'box');
  const used = new Set(g0.drops.flatMap((d) => d.queue.filter(Boolean)));
  for (const b of boxes) if (!used.has(b.color)) issues.push(`box ${b.color} never gets a jar`);

  const run = play(level, true);
  const idle = play(level, false);
  if (run.g.over !== 'win' || run.g.bad) issues.push(`bot: ${run.g.over} with ${run.g.bad} broken`);
  if (run.minWindow < MIN_WINDOW) issues.push(`reaction window ${run.minWindow.toFixed(2)}s < ${MIN_WINDOW}s`);
  if (run.minDist < MIN_DIST) issues.push(`jars bunch up: ${run.minDist.toFixed(2)} tiles`);
  if (idle.g.over === 'win' && idle.g.bad === 0) issues.push('doing nothing wins 3 stars');

  const shaky = g0.board.switches.filter((s) => s.auto).length;
  console.log(
    `${name} ${String(g0.total).padStart(2)} jars  ${g0.board.switches.length} sw${shaky ? ` (${shaky} shaky)` : '         '}` +
      `  bot ${run.g.time.toFixed(0).padStart(3)}s  window ${run.minWindow === Infinity ? '  -  ' : run.minWindow.toFixed(2) + 's'}` +
      `  spacing ${run.minDist === Infinity ? ' - ' : run.minDist.toFixed(2)}  idle ${idle.g.over} ${idle.g.good}/${idle.g.bad}` +
      (issues.length ? `  ✗ ${issues.join('; ')}` : '  ✓'),
  );
  problems += issues.length;
});
console.log(problems ? `\n${problems} problem(s)` : '\nall levels OK');
process.exitCode = problems ? 1 : 0;
