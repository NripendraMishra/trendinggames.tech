// Game logic only (no drawing, no DOM), so the level checker can run it headless.
//
// The board is a grid of tiles. Positions are in tile units: cell (c, r) spans x c..c+1, y r..r+1.
// Sides are 'N' | 'E' | 'S' | 'W'. A jar on a tile goes from the middle of its entry side to the
// centre (t 0..0.5) and on to the middle of its exit side (t 0.5..1), then moves to the next tile.
//
// Tile kinds:
//   source — a chute that drops jars onto the belt, exit side `out`
//   belt   — links { entrySide: exitSide } (one link = plain belt, two = merge or crossing)
//   switch — one entry `in`, two exits `outs`; `state` (0 | 1) picks the exit. The exit is
//            locked when a jar reaches the centre, so the player can flip until then.
//   box    — entry `in`, takes jars of `color`
//
// Levels describe the belt as a tree that starts at a source:
//   { at: [c, r], dir: 'E', path: 'EEN', split: [branch, branch] }  or  { ..., box: 'haldi' }
//   branch = { dir: 'N', path: 'NE', box: 'mirchi' }  (dir = the switch exit it leaves by)
// `path` lists moves from cell to cell; the last cell of a path is the switch or the box.

export const STEP = 1 / 60;
export const DIRS = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
export const OPP = { N: 'S', S: 'N', E: 'W', W: 'E' };

const key = (c, r) => c + ',' + r;

export function buildBoard(level) {
  const tiles = new Map();
  let switches = 0; // switches are numbered 1, 2, … in tree order (keys 1–9 flip them)
  const get = (c, r) => tiles.get(key(c, r));
  const put = (t) => {
    if (get(t.c, t.r)) throw new Error(`level "${level.name}": two tiles at ${t.c},${t.r}`);
    tiles.set(key(t.c, t.r), t);
    return t;
  };
  const belt = (c, r, from, to) => {
    const t = get(c, r);
    if (t && t.kind === 'belt' && !t.links[from]) t.links[from] = to;
    else put({ kind: 'belt', c, r, links: { [from]: to } });
  };

  // lay one branch: (c, r) is its first cell, entered from side `from`
  function lay(c, r, from, node) {
    for (const m of node.path || '') {
      belt(c, r, from, m);
      c += DIRS[m][0];
      r += DIRS[m][1];
      from = OPP[m];
    }
    if (node.box) put({ kind: 'box', c, r, in: from, color: node.box });
    else if (node.split) {
      const state = node.flip ? 1 : 0;
      put({ kind: 'switch', c, r, in: from, outs: node.split.map((b) => b.dir), state, num: ++switches, prev: state, flipAt: -1 });
      for (const b of node.split) lay(c + DIRS[b.dir][0], r + DIRS[b.dir][1], OPP[b.dir], b);
    } else throw new Error(`level "${level.name}": branch ends at ${c},${r} with no box or split`);
  }

  const sources = level.sources.map((s) => {
    const t = put({ kind: 'source', c: s.at[0], r: s.at[1], out: s.dir });
    lay(s.at[0] + DIRS[s.dir][0], s.at[1] + DIRS[s.dir][1], OPP[s.dir], s);
    return t;
  });
  const switchList = [...tiles.values()].filter((t) => t.kind === 'switch').sort((a, b) => a.num - b.num);
  return { cols: level.cols, rows: level.rows, tiles, sources, switches: switchList, get };
}

export function createGame(level) {
  const board = buildBoard(level);
  return {
    level,
    board,
    jars: [],
    queue: [...level.jars], // colours still to drop, in order
    nextDrop: level.firstDrop ?? 1, // seconds until the next jar
    time: 0,
    speed: level.speed, // tiles per second
    good: 0,
    bad: 0,
    over: null, // null while playing, then 'win' | 'fail'
    events: [],
  };
}

/** Entry → exit sides of a jar on its current tile (exit null = switch not decided yet). */
function exitFor(tile, from) {
  if (tile.kind === 'belt') return tile.links[from] ?? null;
  if (tile.kind === 'source') return tile.out;
  return null;
}

export const MAX_MISS = 3; // a 4th broken jar fails the level

/** 0 broken = 3 stars, 1 = 2 stars, 2–3 = 1 star. */
export const starsFor = (bad) => (bad === 0 ? 3 : bad === 1 ? 2 : bad <= MAX_MISS ? 1 : 0);

export function flipSwitch(g, tile) {
  if (tile?.kind !== 'switch' || g.over) return false;
  tile.prev = tile.state;
  tile.state = 1 - tile.state;
  tile.flipAt = g.time;
  return true;
}

export function stepGame(g, dt = STEP) {
  const { level, board } = g;
  if (g.over) return;
  g.time += dt;
  g.speed = Math.min(level.maxSpeed ?? level.speed, level.speed + (level.speedUp ?? 0) * g.time);

  // drop the next jar
  g.nextDrop -= dt;
  if (g.queue.length && g.nextDrop <= 0) {
    const src = board.sources[0];
    const color = g.queue.shift();
    g.jars.push({ color, c: src.c, r: src.r, from: OPP[src.out], to: src.out, t: 0.5, done: false });
    g.nextDrop += (level.gap ?? 2) / g.speed;
  }

  for (const j of g.jars) {
    if (j.done) continue;
    let t = j.t + g.speed * dt;
    let tile = board.get(j.c, j.r);
    // reaching the centre: switches lock their exit, boxes take the jar
    if (j.t < 0.5 && t >= 0.5) {
      if (tile.kind === 'switch') j.to = tile.outs[tile.state];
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
      if (t >= 0.5 && tile.kind === 'switch') j.to = tile.outs[tile.state];
    }
    j.t = t;
  }
  g.jars = g.jars.filter((j) => !j.done);
  if (g.bad > MAX_MISS) end(g, 'fail');
  else if (!g.queue.length && !g.jars.length) end(g, 'win');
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
