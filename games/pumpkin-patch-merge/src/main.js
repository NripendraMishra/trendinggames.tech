import './style.css';
import { COL, TXT } from './theme.js';
import { LEVELS } from './levels.js';
import { createGame, drop, canMerge, movable, tapBag, tick, rainEvery, shownOrders, canDeliver, deliver, status, stars, emptyCells, WEED } from './sim.js';
import { layout, cellCenter, cellAt, drawBackdrop, drawCellMark, drawText } from './render.js';
import { drawItem } from './items.js';
import { drawSack, sackHit, drawOrderCard, drawCoin, drawBanner, drawHand, drawRipple, drawTip } from './hud.js';
import { guideStep, tipFor } from './tutorial.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const TAU = Math.PI * 2;

// ---------- state ----------
const ui = { w: 0, h: 0, dpr: 1, fs: 16 };
let levelIndex = 0;
let game;
let L = { x: 0, y: 0, cs: 1, cols: 1, rows: 1, bw: 1, bh: 1, pad: 0 };
let bag = { x: 0, y: 0, size: 80, squash: 0, shake: 0 };
let cardBox = { y: 0, h: 60, w: 96, gap: 12 };
let cards = new Map(); // order index → { x, a, bump } (slide-in, position, bump on delivery)
let leaving = []; // filled orders fading out: { o, x, t }
let vis = []; // per cell: offset (in cells) the item eases back from, pop timer, sway phase, seed flight
let fx = []; // bursts, deliveries, weed bits, little texts
let drag = null; // { from, id, x, y, gx, gy }
let hover = -1;
let ending = null; // { kind: 'won' | 'full', t, stars }
let guide = { key: '', t: 0 }; // level-1 hand: which step it shows and for how long
let weedsPulled = false; // the weed tip stops once the player has pulled a pair
let time = 0;

const newVis = () => ({ ox: 0, oy: 0, pop: 9, phase: Math.random() * TAU, fly: 1, fx0: 0, fy0: 0 });

function loadLevel(i) {
  levelIndex = (i + LEVELS.length) % LEVELS.length;
  game = createGame(LEVELS[levelIndex]);
  vis = game.cells.map(newVis);
  fx = [];
  cards = new Map();
  leaving = [];
  drag = null;
  ending = null;
  relayout();
}

function relayout() {
  const fs = (ui.fs = Math.max(14, Math.min(ui.h * 0.03, 22)));
  // order cards along the top, the seed bag at the bottom, the patch in between
  const ch = Math.max(52, Math.min(ui.h * 0.1, 86));
  cardBox = { y: fs * 0.7, h: ch, w: ch * 1.65, gap: ch * 0.22 };
  const top = cardBox.y + ch + fs * 0.9;
  const size = Math.max(64, Math.min(ui.h * 0.13, 112));
  bag = { ...bag, size, x: ui.w / 2, y: ui.h - fs * 2.4 };
  const bottom = ui.h - (bag.y - size * 0.98) + fs * 0.4;
  L = layout({ x: ui.w * 0.04, y: top, w: ui.w * 0.92, h: ui.h - top - bottom }, game.cols, game.rows);
}

const slotX = (slot, n) => ui.w / 2 - (n * cardBox.w + (n - 1) * cardBox.gap) / 2 + slot * (cardBox.w + cardBox.gap);
const cardRect = (x) => ({ x, y: cardBox.y, w: cardBox.w, h: cardBox.h });
const hitRect = (r, px, py) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;

/** Which shown order card is under the point (order index), or -1. */
function cardAt(px, py) {
  for (const o of shownOrders(game)) {
    const c = cards.get(o);
    if (c && hitRect(cardRect(c.x), px, py)) return o;
  }
  return -1;
}

function checkEnd() {
  if (ending) return;
  const s = status(game);
  if (s !== 'play') ending = { kind: s, t: 0, stars: s === 'won' ? stars(game.level, game.time) : 0 };
}

/** A drop from the bag (tapped or rained) flies from the bag mouth to its cell. */
function landDrop(r) {
  const c = cellCenter(L, r.cell);
  vis[r.cell] = { ...newVis(), fly: 0, fx0: (bag.x - c.x) / L.cs, fy0: (bag.y - bag.size * 0.75 - c.y) / L.cs };
}

// ---------- actions ----------
function pressBag() {
  if (ending || drag) return;
  const r = tapBag(game);
  if (r.fail) {
    if (r.fail === 'full') {
      bag.shake = 1;
      fx.push({ kind: 'text', text: TXT.noRoom, x: bag.x, y: bag.y - bag.size * 1.05, t: 0 });
    }
    checkEnd();
    return;
  }
  bag.squash = 1;
  landDrop(r);
  checkEnd();
}

/** The player let go of the dragged item at (px, py) — the pointer. */
function endDrag(px, py) {
  const { from, gx, gy } = drag;
  drag = null;
  const ix = px - gx; // where the item is drawn right now
  const iy = py - gy;
  const o = cardAt(px, py);
  if (o >= 0 && canDeliver(game, from, o)) {
    const r = deliver(game, from, o);
    vis[from] = newVis();
    fx.push({ kind: 'deliver', tier: r.tier, o, x: ix, y: iy, t: 0 });
    if (r.filled) {
      const c = cards.get(o);
      leaving.push({ o, x: c.x, t: 0 });
      cards.delete(o);
    }
    checkEnd();
    return;
  }
  const to = cellAt(L, px, py);
  const r = to >= 0 ? drop(game, from, to) : null;
  if (!r) {
    // back to where it came from
    const c = cellCenter(L, from);
    vis[from].ox = (ix - c.x) / L.cs;
    vis[from].oy = (iy - c.y) / L.cs;
    return;
  }
  const ct = cellCenter(L, to);
  const cf = cellCenter(L, from);
  if (r.kind === 'merge') {
    vis[to] = { ...newVis(), pop: 0 };
    vis[from] = newVis();
    fx.push({ kind: 'burst', cell: to, t: 0, tier: r.tier });
  } else if (r.kind === 'clear') {
    vis[to] = newVis();
    vis[from] = newVis();
    fx.push({ kind: 'weeds', cell: to, t: 0 });
    weedsPulled = true;
  } else {
    // move or swap: the cells trade their looks, then each item eases in from where it was
    [vis[from], vis[to]] = [vis[to], vis[from]];
    vis[to].ox = (ix - ct.x) / L.cs;
    vis[to].oy = (iy - ct.y) / L.cs;
    if (r.kind === 'swap') {
      vis[from].ox = (ct.x - cf.x) / L.cs;
      vis[from].oy = (ct.y - cf.y) / L.cs;
    }
  }
  checkEnd();
}

function endClick() {
  if (!ending || ending.t < 1.0) return;
  loadLevel(ending.kind === 'won' ? levelIndex + 1 : levelIndex);
}

// ---------- input ----------
canvas.addEventListener('pointerdown', (e) => {
  if (ending) return endClick();
  if (drag) return;
  if (sackHit(bag.x, bag.y, bag.size, e.clientX, e.clientY)) return pressBag();
  const i = cellAt(L, e.clientX, e.clientY);
  if (i < 0 || !movable(game.cells[i]) || vis[i].fly < 1) return;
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
  const overBag = sackHit(bag.x, bag.y, bag.size, e.clientX, e.clientY);
  canvas.style.cursor = drag ? 'grabbing' : ending ? 'pointer' : overBag ? 'pointer' : hover >= 0 && movable(game.cells[hover]) ? 'grab' : 'default';
});
canvas.addEventListener('pointerup', (e) => {
  if (drag && e.pointerId === drag.id) endDrag(e.clientX, e.clientY);
});
canvas.addEventListener('pointercancel', (e) => {
  if (drag && e.pointerId === drag.id) endDrag(-9999, -9999);
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    if (ending) endClick();
    else pressBag();
  } else if (e.key === 'r' || e.key === 'R') loadLevel(levelIndex);
  else if (e.key === 'n' || e.key === 'N') loadLevel(levelIndex + 1); // until the level select exists (step 4)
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
  if (!ending) {
    for (const r of tick(game, dt)) {
      if (r.fail) bag.shake = 1; // the patch overflowed
      else {
        bag.squash = 1;
        landDrop(r);
      }
    }
    checkEnd();
  }
  const k = Math.exp(-dt * 13);
  for (const v of vis) {
    v.ox *= k;
    v.oy *= k;
    if (Math.abs(v.ox) < 0.002) v.ox = 0;
    if (Math.abs(v.oy) < 0.002) v.oy = 0;
    v.pop += dt;
    if (v.fly < 1) {
      v.fly += dt / 0.38;
      if (v.fly >= 1) {
        v.fly = 1;
        v.pop = 0.12; // lands with a small bounce
      }
    }
  }
  bag.squash = Math.max(0, bag.squash - dt * 5);
  bag.shake = Math.max(0, bag.shake - dt * 2.5);
  // order cards slide to their slots
  const shown = shownOrders(game);
  shown.forEach((o, slot) => {
    const want = slotX(slot, shown.length);
    if (!cards.has(o)) cards.set(o, { x: want, a: -0.4 - slot * 0.15, bump: 0 });
    const c = cards.get(o);
    c.x += (want - c.x) * (1 - Math.exp(-dt * 10));
    c.a = Math.min(1, c.a + dt * 3);
    c.bump = Math.max(0, c.bump - dt * 4);
  });
  for (const l of leaving) l.t += dt;
  leaving = leaving.filter((l) => l.t < 0.9);
  for (const f of fx) {
    f.t += dt;
    if (f.kind === 'deliver' && f.t >= 0.32 && !f.hit) {
      f.hit = true;
      const c = cards.get(f.o);
      if (c) c.bump = 1;
    }
  }
  fx = fx.filter((f) => f.t < (f.kind === 'text' ? 1 : 0.6));
  if (ending) ending.t += dt;
  guide.t += dt;
}

const TUTORIAL_LEVEL = 0;
const FIRST_RAIN_LEVEL = 1;
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const showGuide = () => levelIndex === TUTORIAL_LEVEL && !ending;

/** The level-1 hand: taps the bag, or drags a plant to its partner / its order card, on a loop. */
function drawGuide(step) {
  const key = `${step.kind}:${step.from}:${step.to}:${step.o}`;
  if (key !== guide.key) guide = { key, t: 0 };
  if (drag || vis.some((v) => v.fly < 1)) {
    guide.t = 0;
    return;
  }
  const s = L.cs * 0.85;
  if (step.kind === 'bag') {
    const p = guide.t % 1.3;
    const tx = bag.x;
    const ty = bag.y - bag.size * 0.45;
    const u = Math.min(1, p / 0.35);
    const e = 1 - (1 - u) ** 2;
    if (p > 0.38 && p < 1.0) drawRipple(ctx, tx, ty, bag.size * 0.6, (p - 0.38) / 0.62);
    const lift = p > 0.5 ? Math.min(1, (p - 0.5) / 0.3) * s * 0.12 : 0;
    const press = p > 0.32 && p < 0.55 ? 1 : 0;
    drawHand(ctx, tx + (1 - e) * s * 0.5, ty + (1 - e) * s * 0.4 + lift, s, press, Math.min(u * 1.5, p > 1.0 ? 1 - (p - 1.0) / 0.3 : 1));
    return;
  }
  const a = cellCenter(L, step.from);
  let b;
  if (step.kind === 'merge') b = cellCenter(L, step.to);
  else {
    const c = cards.get(step.o);
    if (!c) return;
    b = { x: c.x + cardBox.w / 2, y: cardBox.y + cardBox.h / 2 };
  }
  const p = guide.t % 1.9;
  let x = a.x;
  let y = a.y;
  let press = 0;
  let alpha = 1;
  if (p < 0.3) {
    alpha = p / 0.3;
    press = p / 0.3;
  } else if (p < 1.3) {
    const u = (p - 0.3) / 1.0;
    const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
    x = a.x + (b.x - a.x) * e;
    y = a.y + (b.y - a.y) * e;
    press = 1;
  } else {
    x = b.x;
    y = b.y;
    press = Math.max(0, 1 - (p - 1.3) / 0.25);
    alpha = p < 1.55 ? 1 : 1 - (p - 1.55) / 0.35;
  }
  if (press > 0.5 && p >= 0.3) {
    ctx.save();
    ctx.globalAlpha = 0.6 * alpha;
    drawItem(ctx, step.tier, x, y, L.cs, time, 0, 0.9);
    ctx.restore();
  }
  drawHand(ctx, x + s * 0.02, y + s * 0.05, s, press, alpha);
}

/** Pop after a merge: squash small, overshoot, settle. */
function popScale(t) {
  if (t >= 0.45) return 1;
  const u = t / 0.45;
  return 1 - 0.45 * (1 - u) ** 2 * Math.cos(u * 9);
}

function drawFx(f) {
  const u = Math.min(1, f.t / 0.6);
  ctx.save();
  if (f.kind === 'burst' || f.kind === 'weeds') {
    const c = cellCenter(L, f.cell);
    ctx.globalAlpha = (1 - u) ** 1.5;
    if (f.kind === 'burst') {
      ctx.strokeStyle = COL.burst;
      ctx.lineWidth = L.cs * 0.05 * (1 - u);
      ctx.beginPath();
      ctx.arc(c.x, c.y, L.cs * (0.2 + 0.4 * u), 0, TAU);
      ctx.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + (f.tier || 0);
      const d = L.cs * (0.22 + 0.38 * Math.sqrt(u));
      ctx.fillStyle = f.kind === 'weeds' ? (i % 2 ? COL.weed : COL.mound) : i % 2 ? COL.flower : COL.sparkle;
      ctx.beginPath();
      ctx.arc(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d + (f.kind === 'weeds' ? u * u * L.cs * 0.3 : 0), L.cs * 0.035 * (1 - u * 0.7), 0, TAU);
      ctx.fill();
    }
  } else if (f.kind === 'deliver') {
    const c = cards.get(f.o) || leaving.find((l) => l.o === f.o);
    const tx = (c ? c.x : ui.w / 2) + cardBox.h * 0.5;
    const ty = cardBox.y + cardBox.h * 0.48;
    const v = Math.min(1, f.t / 0.32);
    const e = 1 - (1 - v) ** 2;
    if (v < 1) drawItem(ctx, f.tier, f.x + (tx - f.x) * e, f.y + (ty - f.y) * e - Math.sin(Math.PI * v) * L.cs * 0.4, L.cs, time, 0, 1 - 0.3 * e);
    else {
      ctx.globalAlpha = 1 - (f.t - 0.32) / 0.28;
      drawCoin(ctx, tx, ty - (f.t - 0.32) * cardBox.h * 2, ui.fs * 0.5);
    }
  } else if (f.kind === 'text') {
    ctx.globalAlpha = 1 - f.t;
    drawText(ctx, f.text, f.x, f.y - f.t * ui.fs * 1.5, ui.fs, 'center');
  }
  ctx.restore();
}

function draw() {
  ctx.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
  drawBackdrop(ctx, ui, L);
  // highlights while dragging: same plants glow, the cell under the pointer shows what a drop would do
  const dragTier = drag ? game.cells[drag.from] : 0;
  if (drag) {
    const under = cellAt(L, drag.x, drag.y);
    for (let i = 0; i < game.cells.length; i++) {
      if (i === drag.from) continue;
      if (i === under) drawCellMark(ctx, L, i, canMerge(game, drag.from, i) ? 'merge' : 'target', time);
      else if (canMerge(game, drag.from, i)) drawCellMark(ctx, L, i, 'hint', time);
    }
  } else if (!ending && hover >= 0 && movable(game.cells[hover])) drawCellMark(ctx, L, hover, 'target', time);
  for (let i = 0; i < game.cells.length; i++) {
    if (!game.cells[i] || (drag && drag.from === i)) continue;
    const c = cellCenter(L, i);
    const v = vis[i];
    if (v.fly < 1) {
      const e = 1 - (1 - v.fly) ** 2;
      const x = c.x + v.fx0 * (1 - e) * L.cs;
      const y = c.y + v.fy0 * (1 - e) * L.cs - Math.sin(Math.PI * v.fly) * L.cs * 0.9;
      drawItem(ctx, game.cells[i], x, y, L.cs, time, v.phase, 0.55 + 0.45 * e);
    } else drawItem(ctx, game.cells[i], c.x + v.ox * L.cs, c.y + v.oy * L.cs, L.cs, time, v.phase, popScale(v.pop));
  }
  // order cards
  const over = drag ? cardAt(drag.x, drag.y) : -1;
  for (const l of leaving) {
    const o = game.orders[l.o];
    drawOrderCard(ctx, cardRect(l.x), o, { a: l.t < 0.45 ? 1 : 1 - (l.t - 0.45) / 0.45, bump: Math.max(0, 1 - l.t * 3), t: time });
  }
  for (const o of shownOrders(game)) {
    const c = cards.get(o);
    if (!c) continue;
    const match = dragTier && canDeliver(game, drag.from, o);
    drawOrderCard(ctx, cardRect(c.x), game.orders[o], { a: Math.max(0, c.a), glow: match, over: match && over === o, bump: c.bump, t: time });
  }
  const every = rainEvery(game);
  const due = every < Infinity && !ending ? 1 - game.rainT / every : null; // how close the next rain drop is
  const wobble = due !== null && due > 0.82 ? (due - 0.82) / 0.18 : 0;
  drawSack(ctx, bag.x, bag.y, bag.size, due, time, bag.squash, Math.max(bag.shake, wobble * 0.35), emptyCells(game).length <= 2);
  for (const f of fx) drawFx(f);
  const step = showGuide() ? guideStep(game) : null;
  if (drag) drawItem(ctx, dragTier, drag.x - drag.gx, drag.y - drag.gy, L.cs, time, vis[drag.from].phase, 1.12, L.cs * 0.08);
  // HUD (plain text until step 4)
  const fs = ui.fs;
  drawText(ctx, `${TXT.level} ${levelIndex + 1}`, fs, fs * 0.8, fs);
  drawText(ctx, game.level.name, fs, fs * 2.1, fs * 0.8, 'left', true);
  drawCoin(ctx, fs * 1.55, fs * 4.05, fs * 0.55);
  drawText(ctx, String(game.coins), fs * 2.4, fs * 3.5, fs);
  drawText(ctx, `${TXT.time} ${clock(game.time)}`, fs, fs * 4.9, fs * 0.85, 'left', true);
  const tip = step ? step.text : !ending && tipFor(game, weedsPulled, levelIndex === FIRST_RAIN_LEVEL);
  if (tip) drawTip(ctx, ui, tip, ui.w / 2, ui.h - fs * 1.25, fs * 0.85);
  else {
    const hint = game.cells.some((t, i) => t && shownOrders(game).some((o) => canDeliver(game, i, o))) ? TXT.orderHint : TXT.dragHint;
    drawText(ctx, hint, ui.w / 2, ui.h - fs * 1.7, fs * 0.8, 'center', true);
  }
  if (step) drawGuide(step); // over the tip line, so the hand is never hidden
  if (ending && ending.t > 0.6) {
    const a = Math.min(1, (ending.t - 0.6) / 0.3);
    if (ending.kind === 'won') drawBanner(ctx, ui, a, TXT.won, [`${TXT.time} ${clock(game.time)}   ${'★'.repeat(ending.stars)}${'☆'.repeat(3 - ending.stars)}`, TXT.tapNext], false);
    else drawBanner(ctx, ui, a, TXT.full, [TXT.fullInfo, TXT.tapRetry], true);
  }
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
    get bag() {
      return bag;
    },
    get level() {
      return levelIndex;
    },
    get ending() {
      return ending;
    },
    get guide() {
      return showGuide() ? guideStep(game) : null;
    },
    cardCenter(o) {
      const c = cards.get(o);
      return c ? { x: c.x + cardBox.w / 2, y: cardBox.y + cardBox.h / 2 } : null;
    },
    load: loadLevel,
    cellCenter: (i) => cellCenter(L, i),
    WEED,
  };
}
