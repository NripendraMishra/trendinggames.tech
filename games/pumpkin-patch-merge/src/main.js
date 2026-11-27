import './style.css';
import { COL, TXT } from './theme.js';
import { LEVELS } from './levels.js';
import { createGame, drop, canMerge } from './sim.js';
import { layout, cellCenter, cellAt, drawBackdrop, drawCellMark, drawText } from './render.js';
import { drawItem } from './items.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const TAU = Math.PI * 2;

// ---------- state ----------
const ui = { w: 0, h: 0, dpr: 1 };
let levelIndex = 0;
let game;
let L = { x: 0, y: 0, cs: 1, cols: 1, rows: 1, bw: 1, bh: 1, pad: 0 };
let vis = []; // per cell: offset (in cells) the item eases back from, pop timer, sway phase
let fx = []; // merge bursts
let drag = null; // { from, id, x, y, gx, gy }
let hover = -1;
let time = 0;

const newVis = () => ({ ox: 0, oy: 0, pop: 9, phase: Math.random() * TAU });

function loadLevel(i) {
  levelIndex = (i + LEVELS.length) % LEVELS.length;
  game = createGame(LEVELS[levelIndex]);
  vis = game.cells.map(newVis);
  fx = [];
  drag = null;
  relayout();
}

function relayout() {
  // room above the patch for orders and below it for the seed bag (both come in step 2)
  const top = Math.min(ui.h * 0.16, 120);
  const bottom = Math.min(ui.h * 0.15, 110);
  L = layout({ x: ui.w * 0.04, y: top, w: ui.w * 0.92, h: ui.h - top - bottom }, game.cols, game.rows);
}

/** The player let go of the dragged item over cell `to` (-1 = outside the patch). */
function endDrag(to) {
  const { from, x, y, gx, gy } = drag;
  drag = null;
  const px = x - gx; // where the item is drawn right now
  const py = y - gy;
  const r = to >= 0 ? drop(game, from, to) : null;
  if (!r) {
    // back to where it came from
    const c = cellCenter(L, from);
    vis[from].ox = (px - c.x) / L.cs;
    vis[from].oy = (py - c.y) / L.cs;
    return;
  }
  const ct = cellCenter(L, to);
  const cf = cellCenter(L, from);
  if (r.kind === 'merge') {
    vis[to] = { ...newVis(), pop: 0 };
    vis[from] = newVis();
    fx.push({ cell: to, t: 0, tier: r.tier });
    return;
  }
  // move or swap: the cells trade their looks, then each item eases in from where it was
  [vis[from], vis[to]] = [vis[to], vis[from]];
  vis[to].ox = (px - ct.x) / L.cs;
  vis[to].oy = (py - ct.y) / L.cs;
  if (r.kind === 'swap') {
    vis[from].ox = (ct.x - cf.x) / L.cs;
    vis[from].oy = (ct.y - cf.y) / L.cs;
  }
}

// ---------- input ----------
canvas.addEventListener('pointerdown', (e) => {
  if (drag) return;
  const i = cellAt(L, e.clientX, e.clientY);
  if (i < 0 || !game.cells[i]) return;
  canvas.setPointerCapture(e.pointerId);
  const c = cellCenter(L, i);
  const v = vis[i];
  drag = { from: i, id: e.pointerId, x: e.clientX, y: e.clientY, gx: e.clientX - c.x - v.ox * L.cs, gy: e.clientY - c.y - v.oy * L.cs };
  v.ox = v.oy = 0;
});
canvas.addEventListener('pointermove', (e) => {
  hover = cellAt(L, e.clientX, e.clientY);
  if (drag && e.pointerId === drag.id) {
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
  canvas.style.cursor = drag ? 'grabbing' : hover >= 0 && game.cells[hover] ? 'grab' : 'default';
});
canvas.addEventListener('pointerup', (e) => {
  if (drag && e.pointerId === drag.id) endDrag(cellAt(L, e.clientX, e.clientY));
});
canvas.addEventListener('pointercancel', (e) => {
  if (drag && e.pointerId === drag.id) endDrag(-1);
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.key === 'r' || e.key === 'R') loadLevel(levelIndex);
  else if (e.key === 'n' || e.key === 'N') loadLevel(levelIndex + 1); // step 1 only: try the test patches
  else if (e.key === 'p' || e.key === 'P') loadLevel(levelIndex - 1);
});

function resize() {
  ui.dpr = Math.min(2, window.devicePixelRatio || 1);
  ui.w = window.innerWidth;
  ui.h = window.innerHeight;
  canvas.width = Math.round(ui.w * ui.dpr);
  canvas.height = Math.round(ui.h * ui.dpr);
  if (game) relayout();
}
addEventListener('resize', resize);
resize();
loadLevel(0);

// ---------- loop ----------
function update(dt) {
  time += dt;
  const k = Math.exp(-dt * 13);
  for (const v of vis) {
    v.ox *= k;
    v.oy *= k;
    if (Math.abs(v.ox) < 0.002) v.ox = 0;
    if (Math.abs(v.oy) < 0.002) v.oy = 0;
    v.pop += dt;
  }
  for (const f of fx) f.t += dt;
  fx = fx.filter((f) => f.t < 0.6);
}

/** Pop after a merge: squash small, overshoot, settle. */
function popScale(t) {
  if (t >= 0.45) return 1;
  const u = t / 0.45;
  return 1 - 0.45 * (1 - u) ** 2 * Math.cos(u * 9);
}

function drawBurst(f) {
  const c = cellCenter(L, f.cell);
  const u = f.t / 0.6;
  ctx.save();
  ctx.globalAlpha = (1 - u) ** 1.5;
  ctx.strokeStyle = COL.burst;
  ctx.lineWidth = L.cs * 0.05 * (1 - u);
  ctx.beginPath();
  ctx.arc(c.x, c.y, L.cs * (0.2 + 0.4 * u), 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + f.tier;
    const d = L.cs * (0.22 + 0.38 * Math.sqrt(u));
    ctx.fillStyle = i % 2 ? COL.flower : COL.sparkle;
    ctx.beginPath();
    ctx.arc(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, L.cs * 0.035 * (1 - u), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function draw() {
  ctx.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
  drawBackdrop(ctx, ui, L);
  // highlights while dragging: same plants glow, the cell under the pointer shows what a drop would do
  if (drag) {
    const tier = game.cells[drag.from];
    const under = cellAt(L, drag.x, drag.y);
    for (let i = 0; i < game.cells.length; i++) {
      if (i === drag.from) continue;
      if (i === under) drawCellMark(ctx, L, i, canMerge(game, drag.from, i) ? 'merge' : 'target', time);
      else if (game.cells[i] === tier && canMerge(game, drag.from, i)) drawCellMark(ctx, L, i, 'hint', time);
    }
  } else if (hover >= 0 && game.cells[hover]) drawCellMark(ctx, L, hover, 'target', time);
  for (let i = 0; i < game.cells.length; i++) {
    if (!game.cells[i] || (drag && drag.from === i)) continue;
    const c = cellCenter(L, i);
    const v = vis[i];
    drawItem(ctx, game.cells[i], c.x + v.ox * L.cs, c.y + v.oy * L.cs, L.cs, time, v.phase, popScale(v.pop));
  }
  for (const f of fx) drawBurst(f);
  if (drag) drawItem(ctx, game.cells[drag.from], drag.x - drag.gx, drag.y - drag.gy, L.cs, time, vis[drag.from].phase, 1.12, L.cs * 0.08);
  // step 1 HUD
  const fs = Math.max(14, Math.min(ui.h * 0.03, 22));
  drawText(ctx, `${TXT.level} ${levelIndex + 1}: ${game.level.name}`, fs, fs * 0.8, fs);
  drawText(ctx, `${TXT.merges}: ${game.merges}`, fs, fs * 2.1, fs * 0.85, 'left', true);
  drawText(ctx, TXT.dragHint, ui.w / 2, ui.h - fs * 2.2, fs * 0.8, 'center', true);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// for testing from the console / scripts
if (import.meta.env.DEV) {
  window.__pm = {
    get game() {
      return game;
    },
    get layout() {
      return L;
    },
    load: loadLevel,
    cellCenter: (i) => cellCenter(L, i),
  };
}
