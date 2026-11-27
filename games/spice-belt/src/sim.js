// Game logic only (no drawing, no DOM), so the level checker can run it headless.
//
// The board is a grid of tiles. Positions are in tile units: cell (c, r) spans x c..c+1, y r..r+1.
// Sides are 'N' | 'E' | 'S' | 'W'. A jar on a tile goes from the middle of its entry side to the
// centre (t 0..0.5) and on to the middle of its exit side (t 0.5..1), then moves to the next tile.
// Every tile counts as 1 unit of belt, straight or curved.
//
// Tile kinds:
//   source — a chute that drops jars onto the belt, exit side `out`
//   belt   — links { entrySide: exitSide }. One link = plain belt; two links to the same exit =
//            merge; two straight links across each other = crossing (the second one is a bridge)
//   switch — one entry `in`, two exits `outs`; `state` (0 | 1) picks the exit. The exit is
//            locked when a jar reaches the centre, so the player can flip until then.
//            `auto` (seconds): a shaky switch that flips by itself that long after its last flip
//   box    — entry `in`, takes jars of `color` ('kachra' = the bin for cracked jars)
//
// Levels describe the belt as trees that start at sources:
//   source = { at: [c, r], dir: 'E', jars: 'hmhd', gap: 2.5, first: 0, ...node }
//   node   = { path: 'E2N', split: [branch, branch], auto: 3 }  |  { path, box: 'h' }  |  { path, join: true }
//   branch = { dir: 'N', ...node }  (dir = the switch exit it leaves by)
// `path` lists moves from cell to cell ('E2N' = E, E, N); the last cell of a path is the switch,
// the box, or (join) an existing belt the branch merges into.
// Jars: one letter per jar (see CODES), '.' = an empty slot. `gap` and `first` are in tiles of
// belt travel, so jars from two chutes keep their spacing whatever the belt speed.

export const STEP = 1 / 60;
export const DIRS = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
export const OPP = { N: 'S', S: 'N', E: 'W', W: 'E' };
export const CODES = { h: 'haldi', m: 'mirchi', d: 'dhaniya', j: 'jeera', n: 'namak', x: 'kachra' };
export const MAX_MISS = 3; // a 4th broken jar fails the level
export const AUTO_CLEAR = 0.8; // a shaky switch waits while a jar is this many seconds from its centre

const key = (c, r) => c + ',' + r;
const colorOf = (v) => CODES[v] || v;

/** 'E2N' → 'EEN' */
export function expandPath(p = '') {
  return p.replace(/([NESW])(\d+)/g, (_, d, n) => d.repeat(+n));
}

/** A belt tile whose two links cross (rather than merge). */
export const isCrossing = (t) => t.kind === 'belt' && new Set(Object.values(t.links)).size > 1;

export function buildBoard(level) {
  const tiles = new Map();
  const joins = [];
  let switches = 0; // switches are numbered 1, 2, … in tree order (keys 1–9 flip them)
  const where = (c, r) => `level "${level.name}" at ${c},${r}`;
  const get = (c, r) => tiles.get(key(c, r));
  const put = (t) => {
    if (t.c < 0 || t.r < 0 || t.c >= level.cols || t.r >= level.rows) throw new Error(`${where(t.c, t.r)}: off the board`);
    if (get(t.c, t.r)) throw new Error(`${where(t.c, t.r)}: two tiles in one cell`);
    tiles.set(key(t.c, t.r), t);
    return t;
  };
  const belt = (c, r, from, to) => {
    const t = get(c, r);
    if (!t) return put({ kind: 'belt', c, r, links: { [from]: to } });
    // a second link is only allowed as a straight crossing over a straight belt
    if (t.kind !== 'belt' || Object.keys(t.links).length > 1) throw new Error(`${where(c, r)}: belts collide`);
    const [[f0, t0]] = Object.entries(t.links);
    const straight = to === OPP[from] && t0 === OPP[f0];
    if (!straight || f0 === from || f0 === to)
      throw new Error(`${where(c, r)}: belts collide`);
    t.links[from] = to;
  };

  // lay one branch: (c, r) is its first cell, entered from side `from`
  function lay(c, r, from, node) {
    for (const m of expandPath(node.path)) {
      belt(c, r, from, m);
      c += DIRS[m][0];
      r += DIRS[m][1];
      from = OPP[m];
    }
    if (node.box) put({ kind: 'box', c, r, in: from, color: colorOf(node.box) });
    else if (node.join) joins.push({ c, r, from });
    else if (node.split) {
      const state = node.flip ? 1 : 0;
      put({ kind: 'switch', c, r, in: from, outs: node.split.map((b) => b.dir), state, num: ++switches, prev: state, flipAt: -1, auto: node.auto || 0, autoAt: node.auto || 0 });
      for (const b of node.split) lay(c + DIRS[b.dir][0], r + DIRS[b.dir][1], OPP[b.dir], b);
    } else throw new Error(`${where(c, r)}: branch ends with no box, split or join`);
  }

  const sources = level.sources.map((s) => {
    const t = put({ kind: 'source', c: s.at[0], r: s.at[1], out: s.dir });
    lay(s.at[0] + DIRS[s.dir][0], s.at[1] + DIRS[s.dir][1], OPP[s.dir], s);
    return t;
  });
  // merges: the branch flows into an existing plain belt and takes its exit
  for (const { c, r, from } of joins) {
    const t = get(c, r);
    if (!t || t.kind !== 'belt' || Object.keys(t.links).length !== 1 || t.links[from] || Object.values(t.links)[0] === from)
      throw new Error(`${where(c, r)}: join needs a plain belt here`);
    t.links[from] = Object.values(t.links)[0];
  }
  const board = { cols: level.cols, rows: level.rows, tiles, sources, get };
  board.switches = [...tiles.values()].filter((t) => t.kind === 'switch').sort((a, b) => a.num - b.num);
  // which box colours each switch exit leads to (for the level checker and the bot)
  for (const sw of board.switches) sw.reach = sw.outs.map((o) => reachFrom(board, sw.c + DIRS[o][0], sw.r + DIRS[o][1], OPP[o]));
  return board;
}

/** Set of box colours reachable from cell (c, r) entered from `from`. */
export function reachFrom(board, c, r, from, out = new Set(), depth = 0) {
  for (let k = 0; k < 500 && depth < 50; k++) {
    const t = board.get(c, r);
    if (!t) return out;
    if (t.kind === 'box') {
      if (t.in === from) out.add(t.color);
      return out;
    }
    if (t.kind === 'switch') {
      if (t.in === from) for (const o of t.outs) reachFrom(board, c + DIRS[o][0], r + DIRS[o][1], OPP[o], out, depth + 1);
      return out;
    }
    const to = t.links?.[from];
    if (!to) return out;
    c += DIRS[to][0];
    r += DIRS[to][1];
    from = OPP[to];
  }
  return out;
}

export function createGame(level) {
  const board = buildBoard(level);
  const drops = level.sources.map((s, i) => ({
    tile: board.sources[i],
    queue: [...s.jars].map((ch) => (ch === '.' ? null : colorOf(ch))),
    gap: s.gap ?? level.gap ?? 2.5,
    next: s.first ?? 0, // belt travel at which the next slot drops
  }));
  return {
    level,
    board,
    drops,
    total: drops.reduce((n, d) => n + d.queue.filter(Boolean).length, 0),
    jars: [],
    time: 0,
    travel: 0, // tiles the belt has moved
    speed: level.speed, // tiles per second
    good: 0,
    bad: 0,
    over: null, // null while playing, then 'win' | 'fail'
    events: [],
  };
}

/** Jars still waiting in the chutes. */
export const waiting = (g) => g.drops.reduce((n, d) => n + d.queue.filter(Boolean).length, 0);

/** 0 broken = 3 stars, 1 = 2 stars, 2–3 = 1 star. */
export const starsFor = (bad) => (bad === 0 ? 3 : bad === 1 ? 2 : bad <= MAX_MISS ? 1 : 0);

function exitFor(tile, from) {
  if (tile.kind === 'belt') return tile.links[from] ?? null;
  if (tile.kind === 'source') return tile.out;
  return null;
}

function setSwitch(g, tile, state) {
  tile.prev = tile.state;
  tile.state = state;
  tile.flipAt = g.time;
  if (tile.auto) tile.autoAt = g.time + tile.auto;
}

export function flipSwitch(g, tile) {
  if (tile?.kind !== 'switch' || g.over) return false;
  setSwitch(g, tile, 1 - tile.state);
  g.events.push({ type: 'flip', tile });
  return true;
}

/**
 * Belt distance from a jar to the centre of the next switch it will reach, and that switch
 * (null when the next thing on its way is a box). Locked jars past a switch centre look ahead.
 */
export function nextSwitch(board, j) {
  let tile = board.get(j.c, j.r);
  if (tile.kind === 'switch' && j.t < 0.5) return { sw: tile, dist: 0.5 - j.t };
  if (tile.kind === 'box') return null;
  let dist = 1 - j.t;
  let c = j.c;
  let r = j.r;
  let to = j.to;
  for (let k = 0; k < 200; k++) {
    c += DIRS[to][0];
    r += DIRS[to][1];
    const from = OPP[to];
    tile = board.get(c, r);
    if (!tile || tile.kind === 'box') return null;
    if (tile.kind === 'switch') return { sw: tile, dist: dist + 0.5 };
    to = tile.links?.[from];
    if (!to) return null;
    dist += 1;
  }
  return null;
}

/** Perfect player (level checker, title-screen demo): set each switch for the nearest jar heading to it. */
export function botMove(g) {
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

export function stepGame(g, dt = STEP) {
  const { level, board } = g;
  if (g.over) return;
  g.time += dt;
  g.speed = Math.min(level.maxSpeed ?? level.speed, level.speed + (level.speedUp ?? 0) * g.time);
  const move = g.speed * dt;
  g.travel += move;

  // drop jars from each chute when the belt has moved far enough
  for (const d of g.drops)
    while (d.queue.length && g.travel >= d.next) {
      const color = d.queue.shift();
      const src = d.tile;
      if (color) {
        g.jars.push({ color, c: src.c, r: src.r, from: OPP[src.out], to: src.out, t: 0.5 + (g.travel - d.next), done: false });
        g.events.push({ type: 'drop' });
      }
      d.next += d.gap;
    }

  // shaky switches flip by themselves, but never just before a jar reaches them
  for (const sw of board.switches) {
    if (!sw.auto || g.time < sw.autoAt) continue;
    const soon = g.jars.some((j) => {
      const n = nextSwitch(board, j);
      return n && n.sw === sw && n.dist < AUTO_CLEAR * g.speed;
    });
    if (!soon) {
      setSwitch(g, sw, 1 - sw.state);
      g.events.push({ type: 'auto', tile: sw });
    }
  }

  for (const j of g.jars) {
    if (j.done) continue;
    let t = j.t + move;
    let tile = board.get(j.c, j.r);
    // reaching the centre: switches lock their exit, boxes take the jar
    if (j.t < 0.5 && t >= 0.5) {
      if (tile.kind === 'switch') lock(g, j, tile);
      else if (tile.kind === 'box') {
        finish(g, j, tile.color === j.color ? 'good' : 'bad', tile);
        continue;
      }
    }
    // leaving the tile
    while (t >= 1) {
      const nc = j.c + DIRS[j.to][0];
      const nr = j.r + DIRS[j.to][1];
      const next = board.get(nc, nr);
      const from = OPP[j.to];
      const accepts = next && (next.kind === 'box' || next.kind === 'switch' ? next.in === from : exitFor(next, from));
      if (!accepts) {
        t = 1;
        finish(g, j, 'bad', null);
        break;
      }
      j.c = nc;
      j.r = nr;
      j.from = from;
      j.to = exitFor(next, from);
      t -= 1;
      tile = next;
      if (t >= 0.5 && tile.kind === 'switch') lock(g, j, tile);
    }
    j.t = t;
  }
  g.jars = g.jars.filter((j) => !j.done);
  if (g.bad > MAX_MISS) end(g, 'fail');
  else if (!g.jars.length && !waiting(g)) end(g, 'win');
}

function lock(g, j, tile) {
  j.to = tile.outs[tile.state];
  g.events.push({ type: 'lock', tile, jar: j, state: tile.state });
}

function end(g, how) {
  g.over = how;
  g.events.push({ type: how, stars: how === 'win' ? starsFor(g.bad) : 0 });
}

function finish(g, jar, how, tile) {
  jar.done = true;
  if (how === 'good') g.good++;
  else g.bad++;
  if (tile) {
    tile.hitAt = g.time; // for the box bounce
    tile.hitGood = how === 'good';
  }
  const p = jarPos(jar, g.board);
  g.events.push({ type: how, color: jar.color, x: p.x, y: p.y, box: tile });
}

// ---------- geometry (shared by the game and the renderer) ----------
const sideMid = (c, r, s) => ({ x: c + 0.5 + DIRS[s][0] * 0.5, y: r + 0.5 + DIRS[s][1] * 0.5 });

/**
 * Point at progress s (0..1) on a tile path from side `from` to side `to`.
 * Plain belt corners are quarter circles; switches and straight belts go through the centre.
 */
export function pathPoint(c, r, from, to, s, curved = true) {
  const a = sideMid(c, r, from);
  if (!to) {
    // undecided switch exit: only the first half exists
    const k = Math.min(s, 0.5) * 2;
    return { x: a.x + (c + 0.5 - a.x) * k, y: a.y + (r + 0.5 - a.y) * k };
  }
  const b = sideMid(c, r, to);
  if (curved && to !== OPP[from]) {
    // corner shared by both sides, radius 0.5
    const cx = c + 0.5 + (DIRS[from][0] + DIRS[to][0]) * 0.5;
    const cy = r + 0.5 + (DIRS[from][1] + DIRS[to][1]) * 0.5;
    const a0 = Math.atan2(a.y - cy, a.x - cx);
    let a1 = Math.atan2(b.y - cy, b.x - cx);
    let d = a1 - a0;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    const ang = a0 + d * s;
    return { x: cx + Math.cos(ang) * 0.5, y: cy + Math.sin(ang) * 0.5 };
  }
  const m = { x: c + 0.5, y: r + 0.5 };
  return s < 0.5
    ? { x: a.x + (m.x - a.x) * s * 2, y: a.y + (m.y - a.y) * s * 2 }
    : { x: m.x + (b.x - m.x) * (s - 0.5) * 2, y: m.y + (b.y - m.y) * (s - 0.5) * 2 };
}

/** Where a jar is drawn. On a switch the path bends at the centre. */
export function jarPos(j, board) {
  const tile = board?.get(j.c, j.r);
  const curved = !tile || tile.kind === 'belt';
  return pathPoint(j.c, j.r, j.from, j.to, j.t, curved);
}
