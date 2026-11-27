// Drawing. Everything is code-drawn (no image files). Board coordinates are tile units; `view`
// maps them to CSS pixels: px = ox + x * T.
import { DIRS, OPP, pathPoint, jarPos } from './sim.js';

export const SPICES = {
  haldi: { name: 'Haldi', fill: '#f2b51d', dark: '#b97f0a' },
  mirchi: { name: 'Mirchi', fill: '#d6362b', dark: '#8f1d16' },
  dhaniya: { name: 'Dhaniya', fill: '#5a9e3a', dark: '#346421' },
  jeera: { name: 'Jeera', fill: '#9a6634', dark: '#5e3a1a' },
  namak: { name: 'Namak', fill: '#f3efe6', dark: '#a9a397' },
};

export function layoutView(board, w, h, top = 0) {
  const T = Math.floor(Math.min(w / (board.cols + 0.8), (h - top) / (board.rows + 0.8)));
  return { T, ox: Math.round((w - board.cols * T) / 2), oy: Math.round(top + (h - top - board.rows * T) / 2) };
}

export const toCell = (view, x, y) => [Math.floor((x - view.ox) / view.T), Math.floor((y - view.oy) / view.T)];

// ---------- background: clay floor tiles ----------
export function drawFloor(ctx, w, h) {
  ctx.fillStyle = '#b8643c';
  ctx.fillRect(0, 0, w, h);
  const s = 56;
  for (let y = 0; y < h + s; y += s)
    for (let x = 0; x < w + s; x += s) {
      const odd = ((x / s) ^ (y / s)) & 1;
      ctx.fillStyle = odd ? '#b25e37' : '#bd6a41';
      ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
    }
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(40,15,5,0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

// ---------- belts ----------
// One "run" = the path a jar takes over one tile, sampled as points in board units.
function runPoints(c, r, from, to, curved, s0 = 0, s1 = 1, n = 10) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(pathPoint(c, r, from, to, s0 + ((s1 - s0) * i) / n, curved));
  return pts;
}

/** All belt runs on the board: { pts, len, active } (active = false for a switch's unused exit). */
function boardRuns(board) {
  const runs = [];
  for (const t of board.tiles.values()) {
    if (t.kind === 'belt')
      for (const [from, to] of Object.entries(t.links)) {
        const len = to === OPP[from] ? 1 : Math.PI / 4;
        runs.push({ pts: runPoints(t.c, t.r, from, to, true), len, active: true });
      }
    else if (t.kind === 'switch') {
      runs.push({ pts: runPoints(t.c, t.r, t.in, OPP[t.in], false, 0, 0.5, 4), len: 0.5, active: true });
      t.outs.forEach((o, i) =>
        runs.push({ pts: runPoints(t.c, t.r, t.in, o, false, 0.5, 1, 4), len: 0.5, active: i === t.state, sw: t }),
      );
    } else if (t.kind === 'source')
      runs.push({ pts: runPoints(t.c, t.r, OPP[t.out], t.out, false, 0.5, 1, 4), len: 0.5, active: true });
    else if (t.kind === 'box')
      runs.push({ pts: runPoints(t.c, t.r, t.in, OPP[t.in], false, 0, 0.45, 4), len: 0.45, active: true });
  }
  return runs;
}

// push an end point a little past the tile edge, so neighbouring runs overlap (no hairline seam)
function extend(a, b, by) {
  const l = Math.hypot(a.x - b.x, a.y - b.y) || 1;
  return { x: a.x + ((a.x - b.x) / l) * by, y: a.y + ((a.y - b.y) / l) * by };
}

function strokeRun(ctx, view, pts, width, color, overlap = 0.03) {
  const { T, ox, oy } = view;
  const n = pts.length;
  const all = overlap ? [extend(pts[0], pts[1], overlap), ...pts, extend(pts[n - 1], pts[n - 2], overlap)] : pts;
  ctx.beginPath();
  all.forEach((p, i) => (i ? ctx.lineTo(ox + p.x * T, oy + p.y * T) : ctx.moveTo(ox + p.x * T, oy + p.y * T)));
  ctx.lineWidth = width * T;
  ctx.strokeStyle = color;
  ctx.stroke();
}

/** Belt frames, rubber and moving slats. `travel` = how far the belt has moved (tiles). */
export function drawBelts(ctx, view, board, travel) {
  const runs = boardRuns(board);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  for (const run of runs) strokeRun(ctx, view, run.pts, 0.9, 'rgba(30,12,4,0.35)', 0); // shadow (no overlap: it is see-through)
  for (const run of runs) strokeRun(ctx, view, run.pts, 0.8, '#7b8088'); // steel frame
  for (const run of runs) strokeRun(ctx, view, run.pts, 0.62, run.active ? '#33353b' : '#4a4c52');
  // slats, one every 0.25 tiles, moving with the belt
  const { T, ox, oy } = view;
  const gap = 0.25;
  ctx.lineWidth = Math.max(1, T * 0.035);
  for (const run of runs) {
    if (!run.active) continue;
    ctx.strokeStyle = '#4b4e56';
    const segs = run.pts.length - 1;
    for (let d = (((travel % gap) + gap) % gap); d < run.len; d += gap) {
      const s = (d / run.len) * segs;
      const i = Math.min(segs - 1, Math.floor(s));
      const a = run.pts[i];
      const b = run.pts[i + 1];
      const k = s - i;
      const x = a.x + (b.x - a.x) * k;
      const y = a.y + (b.y - a.y) * k;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l = Math.hypot(dx, dy) || 1;
      const nx = (-dy / l) * 0.28;
      const ny = (dx / l) * 0.28;
      ctx.beginPath();
      ctx.moveTo(ox + (x - nx) * T, oy + (y - ny) * T);
      ctx.lineTo(ox + (x + nx) * T, oy + (y + ny) * T);
      ctx.stroke();
    }
  }
}

// ---------- switches, chutes, boxes ----------
const FLIP_TIME = 0.12; // seconds for the arrow to swing round

function arrowAngle(t, time) {
  const at = (side) => Math.atan2(DIRS[side][1], DIRS[side][0]);
  const to = at(t.outs[t.state]);
  const k = t.flipAt < 0 ? 1 : Math.min(1, (time - t.flipAt) / FLIP_TIME);
  if (k >= 1) return to;
  const from = at(t.outs[t.prev]);
  let d = to - from;
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  const e = 1 - (1 - k) * (1 - k); // ease out
  return from + d * e;
}

/** `keys`: show the 1–9 key number on each switch (keyboard players). */
export function drawSwitches(ctx, view, board, hover, time, keys = true) {
  const { T, ox, oy } = view;
  for (const t of board.tiles.values()) {
    if (t.kind !== 'switch') continue;
    const cx = ox + (t.c + 0.5) * T;
    const cy = oy + (t.r + 0.5) * T;
    const ang = arrowAngle(t, time);
    const pop = t.flipAt < 0 ? 0 : Math.max(0, 1 - (time - t.flipAt) / 0.15) * 0.08; // small press bounce
    const isHover = hover && hover[0] === t.c && hover[1] === t.r;
    // brass disc
    ctx.beginPath();
    ctx.arc(cx, cy + T * 0.03, T * 0.33, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, T * (0.33 - pop), 0, Math.PI * 2);
    const g = ctx.createRadialGradient(cx - T * 0.1, cy - T * 0.1, T * 0.05, cx, cy, T * 0.33);
    g.addColorStop(0, isHover ? '#fff1b8' : '#f6d77a');
    g.addColorStop(1, '#b8892c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = T * 0.03;
    ctx.strokeStyle = '#7a5514';
    ctx.stroke();
    // arrow toward the active exit
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(T * 0.24, 0);
    ctx.lineTo(T * 0.02, -T * 0.17);
    ctx.lineTo(T * 0.02, -T * 0.07);
    ctx.lineTo(-T * 0.2, -T * 0.07);
    ctx.lineTo(-T * 0.2, T * 0.07);
    ctx.lineTo(T * 0.02, T * 0.07);
    ctx.lineTo(T * 0.02, T * 0.17);
    ctx.closePath();
    ctx.fillStyle = '#5a3a0c';
    ctx.fill();
    ctx.restore();
    if (keys && t.num <= 9) {
      const bx = cx + T * 0.3;
      const by = cy - T * 0.3;
      ctx.beginPath();
      ctx.arc(bx, by, T * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = '#2b1a0c';
      ctx.fill();
      ctx.fillStyle = '#fff3dc';
      ctx.font = `bold ${Math.round(T * 0.17)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(t.num), bx, by + 1);
    }
  }
}

export function drawSources(ctx, view, board) {
  const { T, ox, oy } = view;
  for (const t of board.tiles.values()) {
    if (t.kind !== 'source') continue;
    const x = ox + t.c * T;
    const y = oy + t.r * T;
    // jute sack hopper
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x + T * 0.1, y + T * 0.14, T * 0.84, T * 0.84);
    ctx.fillStyle = '#c9a66b';
    ctx.fillRect(x + T * 0.08, y + T * 0.08, T * 0.84, T * 0.84);
    ctx.strokeStyle = '#8c6a35';
    ctx.lineWidth = T * 0.03;
    ctx.strokeRect(x + T * 0.08, y + T * 0.08, T * 0.84, T * 0.84);
    ctx.fillStyle = '#2a1a10';
    ctx.beginPath();
    ctx.arc(x + T * 0.5, y + T * 0.5, T * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6b4c22';
    ctx.lineWidth = T * 0.05;
    ctx.stroke();
  }
}

export function drawBoxes(ctx, view, board, time) {
  const { T, ox, oy } = view;
  for (const t of board.tiles.values()) {
    if (t.kind !== 'box') continue;
    const sp = SPICES[t.color];
    const since = t.hitAt == null ? 9 : time - t.hitAt;
    const bounce = t.hitGood && since < 0.25 ? Math.sin((since / 0.25) * Math.PI) * 0.06 : 0;
    const shake = !t.hitGood && since < 0.3 ? Math.sin(since * 60) * (1 - since / 0.3) * T * 0.05 : 0;
    const x = ox + t.c * T + shake;
    const y = oy + t.r * T;
    const m = T * (0.06 - bounce);
    const s = T - m * 2;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x + m + T * 0.03, y + m + T * 0.06, s, s);
    // wooden crate
    ctx.fillStyle = '#a8743f';
    ctx.fillRect(x + m, y + m, s, s);
    ctx.fillStyle = '#c48a4e';
    ctx.fillRect(x + m + T * 0.07, y + m + T * 0.07, s - T * 0.14, s - T * 0.14);
    ctx.strokeStyle = '#6e4520';
    ctx.lineWidth = T * 0.03;
    ctx.strokeRect(x + m, y + m, s, s);
    // heap of spice inside
    const cx = x + T * 0.5;
    const cy = y + T * 0.5;
    const g = ctx.createRadialGradient(cx - T * 0.08, cy - T * 0.1, T * 0.03, cx, cy, T * 0.3);
    g.addColorStop(0, sp.fill);
    g.addColorStop(1, sp.dark);
    ctx.beginPath();
    ctx.arc(cx, cy, T * 0.29, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
  }
}

// ---------- jars (seen from above: glass rim, spice inside) ----------
export function drawJar(ctx, x, y, T, color, scale = 1) {
  const sp = SPICES[color];
  const R = T * 0.27 * scale;
  ctx.beginPath();
  ctx.arc(x + R * 0.12, y + R * 0.22, R, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(225,240,245,0.9)';
  ctx.fill();
  ctx.lineWidth = Math.max(1, R * 0.1);
  ctx.strokeStyle = '#8fa9b0';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, R * 0.74, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(x - R * 0.25, y - R * 0.25, R * 0.1, x, y, R * 0.74);
  g.addColorStop(0, sp.fill);
  g.addColorStop(1, sp.dark);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - R * 0.35, y - R * 0.4, R * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fill();
}

export function drawJars(ctx, view, g) {
  const { T, ox, oy } = view;
  for (const j of g.jars) {
    const p = jarPos(j, g.board);
    drawJar(ctx, ox + p.x * T, oy + p.y * T, T, j.color);
  }
}
