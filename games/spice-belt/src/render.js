// Drawing. Everything is code-drawn (no image files). Board coordinates are tile units; `view`
// maps them to CSS pixels: px = ox + x * T.
import { DIRS, OPP, pathPoint, jarPos, isCrossing } from './sim.js';

export const SPICES = {
  haldi: { name: 'Haldi', fill: '#f2b51d', dark: '#b97f0a' },
  mirchi: { name: 'Mirchi', fill: '#d6362b', dark: '#8f1d16' },
  dhaniya: { name: 'Dhaniya', fill: '#5a9e3a', dark: '#346421' },
  jeera: { name: 'Jeera', fill: '#9a6634', dark: '#5e3a1a' },
  namak: { name: 'Namak', fill: '#f3efe6', dark: '#a9a397' },
  kachra: { name: 'Cracked', fill: '#8d8a80', dark: '#4f4b44' }, // cracked jar → bin
};

const MAX_TILE = 110; // px: small boards don't blow up to giant tiles on big screens

/**
 * Where the board sits on screen. The board is drawn in its own frame: the caller translates the
 * canvas to (cx, cy) and rotates by `rot`, then a board point (x, y) is at (ox + x·T, oy + y·T).
 * On a phone held upright a wide board is turned a quarter (rot = π/2), so the belt runs from the
 * top down and the tiles stay finger-sized. area = { x, y, w, h } in CSS px.
 */
export function boardView(board, area, allowTurn = true) {
  const fit = (cols, rows) => Math.floor(Math.min(MAX_TILE, area.w / (cols + 0.8), area.h / (rows + 0.8)));
  const turn = allowTurn && area.h > area.w && board.cols > board.rows && fit(board.rows, board.cols) > fit(board.cols, board.rows);
  const T = turn ? fit(board.rows, board.cols) : fit(board.cols, board.rows);
  return {
    T,
    rot: turn ? Math.PI / 2 : 0,
    cx: Math.round(area.x + area.w / 2),
    cy: Math.round(area.y + area.h / 2),
    ox: -(board.cols * T) / 2,
    oy: -(board.rows * T) / 2,
  };
}

/** Screen point (CSS px) → board point (tiles). */
export function toBoard(view, x, y) {
  const dx = x - view.cx;
  const dy = y - view.cy;
  const c = Math.cos(view.rot);
  const s = Math.sin(view.rot);
  return { x: (dx * c + dy * s - view.ox) / view.T, y: (-dx * s + dy * c - view.oy) / view.T };
}

/** Screen directions (up, right) expressed in the board frame, for text that must stay upright. */
export const screenUp = (view) => ({ x: -Math.sin(view.rot), y: -Math.cos(view.rot) });
export const screenRight = (view) => ({ x: Math.cos(view.rot), y: -Math.sin(view.rot) });

/** Run fn with the canvas turned back upright around board-frame point (x, y). */
export function upright(ctx, view, x, y, fn) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-view.rot);
  fn();
  ctx.restore();
}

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

/**
 * All belt runs on the board: { pts, len, active, bridge } (active = false for a switch's unused
 * exit; bridge = the upper belt of a crossing, drawn above the jars on the lower belt).
 */
function boardRuns(board) {
  const runs = [];
  for (const t of board.tiles.values()) {
    if (t.kind === 'belt') {
      const cross = isCrossing(t);
      Object.entries(t.links).forEach(([from, to], i) => {
        const len = to === OPP[from] ? 1 : Math.PI / 4;
        runs.push({ pts: runPoints(t.c, t.r, from, to, true), len, active: true, bridge: cross && i === 1 });
      });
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

/** Bridge side rails: two raised steel bars along a straight run, with posts at the ends. */
function drawRails(ctx, view, pts) {
  const { T, ox, oy } = view;
  const a = pts[0];
  const b = pts[pts.length - 1];
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const ux = (b.x - a.x) / l;
  const uy = (b.y - a.y) / l;
  const nx = -uy * 0.42;
  const ny = ux * 0.42;
  const ext = 0.1;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const x0 = ox + (a.x - ux * ext + nx * side) * T;
    const y0 = oy + (a.y - uy * ext + ny * side) * T;
    const x1 = ox + (b.x + ux * ext + nx * side) * T;
    const y1 = oy + (b.y + uy * ext + ny * side) * T;
    ctx.beginPath();
    ctx.moveTo(x0 + T * 0.03, y0 + T * 0.05);
    ctx.lineTo(x1 + T * 0.03, y1 + T * 0.05);
    ctx.lineWidth = T * 0.09;
    ctx.strokeStyle = 'rgba(20,8,2,0.4)';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineWidth = T * 0.09;
    ctx.strokeStyle = '#5d636b';
    ctx.stroke();
    ctx.lineWidth = T * 0.035;
    ctx.strokeStyle = '#c9cfd6';
    ctx.stroke();
    for (const [px, py] of [[x0, y0], [x1, y1]]) {
      ctx.beginPath();
      ctx.arc(px, py, T * 0.06, 0, Math.PI * 2);
      ctx.fillStyle = '#e1b54a';
      ctx.fill();
    }
  }
  ctx.lineCap = 'butt';
}

/**
 * Belt frames, rubber and moving slats. `travel` = how far the belt has moved (tiles).
 * layer 'ground' = every belt except bridges; 'bridge' = only the bridges (drawn later, on top).
 */
export function drawBelts(ctx, view, board, travel, layer = 'ground') {
  const runs = boardRuns(board).filter((r) => (layer === 'bridge') === !!r.bridge);
  if (!runs.length) return;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  if (layer === 'bridge') {
    // a deeper shadow, shifted, so the bridge reads as raised over the lower belt
    ctx.save();
    ctx.translate(view.T * 0.05, view.T * 0.1);
    for (const run of runs) strokeRun(ctx, view, run.pts, 0.95, 'rgba(20,8,2,0.45)', 0.08);
    ctx.restore();
  } else for (const run of runs) strokeRun(ctx, view, run.pts, 0.9, 'rgba(30,12,4,0.35)', 0); // shadow (no overlap: it is see-through)
  for (const run of runs) strokeRun(ctx, view, run.pts, 0.8, '#7b8088', layer === 'bridge' ? 0.08 : 0.03); // steel frame
  for (const run of runs) strokeRun(ctx, view, run.pts, 0.62, run.active ? '#33353b' : '#4a4c52', layer === 'bridge' ? 0.08 : 0.03);
  if (layer === 'bridge') for (const run of runs) drawRails(ctx, view, run.pts);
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
    // shaky switches are copper, plain ones brass
    g.addColorStop(0, t.auto ? (isHover ? '#ffd1b0' : '#f0a77a') : isHover ? '#fff1b8' : '#f6d77a');
    g.addColorStop(1, t.auto ? '#a4512a' : '#b8892c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = T * 0.03;
    ctx.strokeStyle = t.auto ? '#6b2e12' : '#7a5514';
    ctx.stroke();
    if (t.auto) {
      // ring that empties until the switch flips by itself
      const left = Math.max(0, Math.min(1, (t.autoAt - time) / t.auto));
      ctx.beginPath();
      ctx.arc(cx, cy, T * 0.4, 0, Math.PI * 2);
      ctx.lineWidth = T * 0.06;
      ctx.strokeStyle = 'rgba(40,15,5,0.45)';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, T * 0.4, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2);
      ctx.strokeStyle = left < 0.25 ? '#ff6b3d' : '#ffd27a';
      ctx.stroke();
    }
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
      const up = screenUp(view);
      const right = screenRight(view);
      const bx = cx + T * 0.3 * (up.x + right.x);
      const by = cy + T * 0.3 * (up.y + right.y);
      ctx.beginPath();
      ctx.arc(bx, by, T * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = '#2b1a0c';
      ctx.fill();
      ctx.fillStyle = '#fff3dc';
      ctx.font = `bold ${Math.round(T * 0.17)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      upright(ctx, view, bx, by, () => ctx.fillText(String(t.num), 0, 1));
    }
  }
}

/** Chutes; with the game `g` each chute's mouth shows the next jar waiting (once the last one has left). */
export function drawSources(ctx, view, board, g = null) {
  const { T, ox, oy } = view;
  for (const t of board.tiles.values()) {
    if (t.kind !== 'source') continue;
    const d = g?.drops.find((x) => x.tile === t);
    const clear = d && g.travel - (d.next - d.gap) > 0.6;
    const next = clear ? d.queue.find(Boolean) : null;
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
    if (next) drawJar(ctx, x + T * 0.5, y + T * 0.5, T, next, 0.75);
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
    if (t.color === 'kachra') {
      drawBin(ctx, x + T * 0.5, y + T * 0.5, s * 0.5, T);
      continue;
    }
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
    drawGrain(ctx, cx, cy, T * 0.29, t.color);
    // paper label with the spice name, pinned on the front edge
    const fs = Math.max(9, Math.round(T * 0.15));
    ctx.font = `800 ${fs}px system-ui, sans-serif`;
    const lw = ctx.measureText(sp.name).width + fs * 0.8;
    const lh = fs * 1.35;
    const up = screenUp(view);
    const d = T / 2 - m - lh * 0.25; // from the crate centre down to the label centre
    upright(ctx, view, cx - up.x * d, cy - up.y * d, () => {
      ctx.fillStyle = '#f7ecd2';
      ctx.beginPath();
      ctx.roundRect(-lw / 2, -lh / 2, lw, lh, lh * 0.2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(80,45,15,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#4a2c12';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sp.name, 0, 0.5);
    });
  }
}

// Each spice has its own grain pattern, so jars and boxes can be matched without relying on colour:
// haldi smooth powder, mirchi flakes, dhaniya round seeds, jeera thin seeds, namak crystals.
// Points are fixed (unit-circle positions), so the pattern doesn't flicker.
const GRAIN = [
  [-0.45, -0.2], [0.1, -0.5], [0.45, -0.1], [-0.15, 0.15], [0.3, 0.4], [-0.4, 0.45], [0.05, -0.05], [-0.05, 0.55], [0.55, 0.2],
];
function drawGrain(ctx, x, y, R, color) {
  const sp = SPICES[color];
  if (color === 'haldi' || color === 'kachra') return;
  ctx.save();
  for (const [i, [gx, gy]] of GRAIN.entries()) {
    const px = x + gx * R;
    const py = y + gy * R;
    if (color === 'mirchi') {
      // dark red flakes
      ctx.fillStyle = i % 2 ? '#5e0f0a' : '#ff7a4a';
      ctx.beginPath();
      ctx.moveTo(px - R * 0.12, py - R * 0.05);
      ctx.lineTo(px + R * 0.1, py - R * 0.1);
      ctx.lineTo(px + R * 0.04, py + R * 0.1);
      ctx.closePath();
      ctx.fill();
    } else if (color === 'dhaniya') {
      // round seeds with a light top
      ctx.fillStyle = '#c9b77a';
      ctx.beginPath();
      ctx.arc(px, py, R * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sp.dark;
      ctx.beginPath();
      ctx.arc(px + R * 0.03, py + R * 0.03, R * 0.05, 0, Math.PI * 2);
      ctx.fill();
    } else if (color === 'jeera') {
      // thin slanted seeds
      ctx.strokeStyle = i % 2 ? '#d6b07a' : '#3e2510';
      ctx.lineWidth = Math.max(1, R * 0.08);
      ctx.lineCap = 'round';
      ctx.beginPath();
      const a = (i * 1.3) % Math.PI;
      ctx.moveTo(px - Math.cos(a) * R * 0.13, py - Math.sin(a) * R * 0.13);
      ctx.lineTo(px + Math.cos(a) * R * 0.13, py + Math.sin(a) * R * 0.13);
      ctx.stroke();
    } else if (color === 'namak') {
      // little crystal squares
      ctx.fillStyle = i % 2 ? '#ffffff' : '#c8c2b4';
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(i);
      ctx.fillRect(-R * 0.07, -R * 0.07, R * 0.14, R * 0.14);
      ctx.restore();
    }
  }
  ctx.restore();
}

/** Round steel dustbin seen from above, for cracked jars. */
function drawBin(ctx, cx, cy, R, T) {
  ctx.beginPath();
  ctx.arc(cx + T * 0.03, cy + T * 0.06, R, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = '#8c949b';
  ctx.fill();
  ctx.lineWidth = T * 0.04;
  ctx.strokeStyle = '#5b6268';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.78, 0, Math.PI * 2);
  ctx.fillStyle = '#2d2a26';
  ctx.fill();
  // a few broken bits inside
  ctx.fillStyle = '#6d685e';
  for (const [dx, dy, r] of [[-0.25, -0.1, 0.12], [0.2, 0.15, 0.1], [0.05, -0.3, 0.08], [-0.1, 0.3, 0.09]]) {
    ctx.beginPath();
    ctx.arc(cx + dx * R, cy + dy * R, r * R, 0, Math.PI * 2);
    ctx.fill();
  }
  // bin symbol rim marks
  ctx.strokeStyle = '#b9c0c6';
  ctx.lineWidth = T * 0.02;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * R * 0.82, cy + Math.sin(a) * R * 0.82);
    ctx.lineTo(cx + Math.cos(a) * R * 0.96, cy + Math.sin(a) * R * 0.96);
    ctx.stroke();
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
  if (R > 6) drawGrain(ctx, x, y, R * 0.74, color);
  if (color === 'kachra') {
    // cracked glass: dark zig-zag cracks across the jar
    ctx.strokeStyle = '#1e1b17';
    ctx.lineWidth = Math.max(1, R * 0.12);
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    ctx.moveTo(x - R * 0.95, y - R * 0.2);
    ctx.lineTo(x - R * 0.35, y + R * 0.1);
    ctx.lineTo(x - R * 0.05, y - R * 0.3);
    ctx.lineTo(x + R * 0.35, y + R * 0.15);
    ctx.lineTo(x + R * 0.9, y - R * 0.05);
    ctx.moveTo(x - R * 0.05, y - R * 0.3);
    ctx.lineTo(x + R * 0.1, y - R * 0.9);
    ctx.stroke();
    ctx.lineJoin = 'round';
    return;
  }
  ctx.beginPath();
  ctx.arc(x - R * 0.35, y - R * 0.4, R * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fill();
}

/** Is the jar riding a bridge (on the crossing tile, or on the tiles just before / after it)? */
function onBridge(board, j) {
  const bridgeOf = (t) => (t && isCrossing(t) ? Object.entries(t.links)[1] : null); // [from, to]
  const here = bridgeOf(board.get(j.c, j.r));
  if (here) return here[0] === j.from;
  if (j.to) {
    const ahead = bridgeOf(board.get(j.c + DIRS[j.to][0], j.r + DIRS[j.to][1]));
    if (ahead && ahead[0] === OPP[j.to]) return true;
  }
  const behind = bridgeOf(board.get(j.c + DIRS[j.from][0], j.r + DIRS[j.from][1]));
  return !!behind && behind[1] === OPP[j.from];
}

/** layer 'ground' = jars under any bridge level; 'bridge' = jars riding a bridge. */
export function drawJars(ctx, view, g, layer = 'ground') {
  const { T, ox, oy } = view;
  for (const j of g.jars) {
    if (onBridge(g.board, j) !== (layer === 'bridge')) continue;
    const p = jarPos(j, g.board);
    const tile = g.board.get(j.c, j.r);
    let scale = 1;
    if (tile.kind === 'source') scale = 0.75 + (j.t - 0.5) * 0.5; // dropping out of the chute
    else if (tile.kind === 'box' && j.t > 0.2) scale = 1 - (j.t - 0.2) * 1.2; // sinking into the box
    drawJar(ctx, ox + p.x * T, oy + p.y * T, T, j.color, scale);
  }
}
