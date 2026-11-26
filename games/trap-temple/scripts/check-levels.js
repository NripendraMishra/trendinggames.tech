// Level checker: runs the real physics + traps headless and searches for a way to each door.
//   npm run check-levels            → every level
//   npm run check-levels -- 4 7     → only levels 4 and 7 (1-based)
// For every level it reports:
//   solved   – a weighted A* search over inputs (left / right / none × jump held or not, every CHUNK s) reached the door
//   time     – the fastest route it found (seconds)
//   naive    – the fastest route in a "no tricks" copy of the level (traps replaced by what they pretend to be),
//              replayed in the real level: 'dies' means the trap catches a first-time player, as intended
import { LEVELS } from '../src/levels.js';
import { doorBox, fellOut, overlap, parseLevel, touchesSpike } from '../src/level.js';
import { PHYS, createPlayer, stepPlayer } from '../src/player.js';
const PHYS_RUN = PHYS.run;
import { createTraps, doorCell, doorReady, makeSolid, onBump, updateTraps } from '../src/traps.js';

const STEP = 1 / 120;
const CHUNK = 12; // physics steps per decision (0.1 s)
const MAX_CHUNKS = 450; // 45 s
const ACTIONS = [];
for (const dir of [1, 0, -1]) for (const jump of [false, true]) ACTIONS.push({ dir, jump });

function startState(level) {
  const { start } = level;
  return { p: createPlayer(start.x + 0.15, start.y + 0.1), traps: createTraps(level), held: false };
}

/** Runs one decision chunk. Returns 'win' | 'die' | null; mutates s. */
function runChunk(level, s, act) {
  const solid = makeSolid(level, s.traps);
  const bump = (c, r) => onBump(s.traps, c, r);
  const input = { left: act.dir < 0, right: act.dir > 0, jump: act.jump, jumpPressed: act.jump && !s.held };
  s.held = act.jump;
  for (let i = 0; i < CHUNK; i++) {
    stepPlayer(s.p, input, STEP, solid, bump);
    input.jumpPressed = false;
    const hit = updateTraps(s.traps, s.p, STEP, solid);
    s.traps.events.length = 0;
    if (hit || touchesSpike(level, s.p) || fellOut(level, s.p)) return 'die';
    const d = doorCell(s.traps);
    if (doorReady(s.traps) && overlap(s.p, doorBox(d.c, d.r))) return 'win';
  }
  return null;
}

const q = (v, k) => Math.round(v / k);

function key(s) {
  const p = s.p;
  const t = s.traps;
  return [
    q(p.x, 0.08), q(p.y, 0.08), q(p.vx, 1), q(p.vy, 1.5), p.onGround ? 1 : 0, s.held ? 1 : 0, p.jumpCut ? 1 : 0,
    t.falls.map((f) => f.state[0]).join(''),
    t.hidden.map((h) => h.state[0]).join(''),
    t.crushers.map((k) => k.state[0] + q(k.y, 0.5)).join(''),
    t.boulders.map((b) => b.state[0] + q(b.x, 0.5) + ',' + q(b.y, 0.5)).join(''),
    t.door.state[0],
  ].join('|');
}

const clone = (s) => ({ p: { ...s.p }, traps: structuredClone(s.traps), held: s.held });

/** Tile distance to the door over open cells (ignores physics) — the search heuristic. */
function distanceMap(level, targets) {
  const { cols, rows } = level;
  const solid = makeSolid(level, createTraps(level)); // falling floors / crushers / invisible blocks start out solid
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(Infinity));
  const queue = targets.map(({ c, r }) => [c, r]);
  for (const [c, r] of queue) dist[r][c] = 0;
  for (let i = 0; i < queue.length; i++) {
    const [c, r] = queue[i];
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows || solid(nc, nr)) continue;
      if (dist[nr][nc] <= dist[r][c] + 1) continue;
      dist[nr][nc] = dist[r][c] + 1;
      queue.push([nc, nr]);
    }
  }
  return dist;
}

class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(n) {
    const a = this.a;
    a.push(n);
    let i = a.length - 1;
    while (i > 0) {
      const j = (i - 1) >> 1;
      if (a[j].f <= a[i].f) break;
      [a[i], a[j]] = [a[j], a[i]];
      i = j;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}

const MAX_NODES = 300000;

/** Weighted A* over input chunks; returns the action list of a route to the door, or null. */
function solve(level) {
  // aim for the door where it stands now (a runaway door first has to be scared off, then chased)
  const toDoor = distanceMap(level, [level.door]);
  const toTarget = level.doorTarget ? distanceMap(level, [level.doorTarget]) : toDoor;
  const chase = level.doorTarget ? toTarget[level.door.r][level.door.c] : 0; // D → d, still to go after scaring the door
  const h = (s) => {
    const still = s.traps.door.state === 'still';
    const dist = still ? toDoor : toTarget;
    const c = Math.min(level.cols - 1, Math.max(0, Math.floor(s.p.x + s.p.w / 2)));
    const r = Math.min(level.rows - 1, Math.max(0, Math.floor(s.p.y + s.p.h / 2)));
    const d = dist[r][c];
    return ((d === Infinity ? 40 : d) + (still ? chase : 0)) / (PHYS_RUN * CHUNK * STEP); // in chunks
  };
  const s0 = startState(level);
  const heap = new Heap();
  heap.push({ s: s0, path: [], g: 0, f: h(s0) });
  const seen = new Set([key(s0)]);
  let nodes = 0;
  while (heap.size && nodes < MAX_NODES) {
    const node = heap.pop();
    nodes++;
    if (node.g >= MAX_CHUNKS) continue;
    for (let a = 0; a < ACTIONS.length; a++) {
      const s = clone(node.s);
      const r = runChunk(level, s, ACTIONS[a]);
      if (r === 'die') continue;
      const path = node.path.concat(a);
      if (r === 'win') return path;
      const k = key(s);
      if (seen.has(k)) continue;
      seen.add(k);
      const g = node.g + 1;
      heap.push({ s, path, g, f: g + 2 * h(s) });
    }
  }
  return null;
}

/** Replays a route: 'win' | 'die' | 'stuck'. */
function replay(level, path) {
  const s = startState(level);
  for (const a of path) {
    const r = runChunk(level, s, ACTIONS[a]);
    if (r) return r;
  }
  return 'stuck';
}

/** The level as a first-time player believes it is: every trap replaced by what it pretends to be. */
function naiveDef(def) {
  const swap = { F: '#', C: '#', i: '.', s: '.', X: '.', B: '.', d: '.' };
  return { ...def, map: def.map.map((row) => [...row].map((ch) => swap[ch] ?? ch).join('')) };
}

const hasTrap = (def) => def.map.some((row) => /[FCisXBd]/.test(row));

const only = process.argv.slice(2).map(Number).filter(Boolean);
let failed = 0;
LEVELS.forEach((def, i) => {
  if (only.length && !only.includes(i + 1)) return;
  const level = parseLevel(def);
  const t0 = Date.now();
  const path = solve(level);
  let naive = '-';
  if (hasTrap(def)) {
    const npath = solve(parseLevel(naiveDef(def)));
    naive = npath ? replay(level, npath) : 'no route';
    if (naive === 'win') naive = 'SURVIVES';
    if (naive === 'stuck') naive = 'door ran';
  }
  if (!path) failed++;
  const time = path ? (path.length * CHUNK * STEP).toFixed(1) + 's' : '-';
  console.log(
    `${String(i + 1).padStart(2)}. ${def.name.padEnd(18)} ${path ? 'solved' : 'UNSOLVED'}  time ${time.padStart(5)}  naive ${naive.padEnd(8)}  (${Date.now() - t0} ms)`,
  );
});
process.exit(failed ? 1 : 0);
