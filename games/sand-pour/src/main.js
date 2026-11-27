import './style.css';
import { COL, SAND, TXT } from './theme.js';
import { LEVELS } from './levels.js';
import { COLORS, createGame, pour, canPour, solved } from './sim.js';
import { setPalette, createTube, fillTube, stepTube, updateFree, paintTube } from './sand.js';
import { createPours, clearPours, startPour, updatePours, busy, poseTarget, drawStream, STREAM_G } from './pour.js';
import { layout, hitSpot, drawBackdrop, drawBottleShadow, drawBottle, drawHud } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

setPalette([...COLORS].map((k) => SAND[k]));
const colorIndex = (letter) => COLORS.indexOf(letter) + 1;

// ---------- state ----------
const ui = { w: 0, h: 0, dpr: 1 };
const P = createPours();
let levelIndex = 0;
let game;
let tubes = [];
let poses = [];
let picked = -1; // bottle the player has picked up
let hover = -1;
let lay = { spots: [], shelves: [], cs: 4 };

function loadLevel(i) {
  levelIndex = (i + LEVELS.length) % LEVELS.length;
  game = createGame(LEVELS[levelIndex]);
  clearPours(P);
  tubes = game.bottles.map((b) => {
    const t = createTube();
    fillTube(t, b.map(colorIndex));
    return t;
  });
  poses = tubes.map(() => ({ dx: 0, lift: 0, lean: 0 }));
  picked = -1;
}
loadLevel(0);

/** The player tapped / clicked bottle i (or pressed its number). */
function tapBottle(i) {
  if (i < 0 || i >= tubes.length || busy(P, tubes, i)) return;
  if (picked < 0) {
    if (game.bottles[i].length) picked = i;
    return;
  }
  if (picked === i) {
    picked = -1;
    return;
  }
  if (canPour(game, picked, i)) {
    const m = pour(game, picked, i);
    startPour(P, picked, i, colorIndex(m.color), m.n);
    picked = -1;
    return;
  }
  // can't pour there: pick that bottle instead
  picked = game.bottles[i].length ? i : -1;
}

// ---------- input ----------
const spotAt = (x, y) => lay.spots.findIndex((s) => hitSpot(s, x, y));
canvas.addEventListener('pointerdown', (e) => {
  const i = spotAt(e.clientX, e.clientY);
  if (i >= 0) tapBottle(i);
  else picked = -1;
});
canvas.addEventListener('pointermove', (e) => {
  hover = spotAt(e.clientX, e.clientY);
  canvas.style.cursor = hover >= 0 && !busy(P, tubes, hover) ? 'pointer' : 'default';
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (/^[0-9]$/.test(e.key)) tapBottle((Number(e.key) + 9) % 10); // 1 = first bottle … 0 = tenth
  else if (e.key === 'Escape') picked = -1;
  else if (e.key === 'r' || e.key === 'R') loadLevel(levelIndex);
  else if (e.key === 'n' || e.key === 'N') loadLevel(levelIndex + 1); // step 1 only: try the test levels
  else if (e.key === 'p' || e.key === 'P') loadLevel(levelIndex - 1);
});

function resize() {
  ui.dpr = Math.min(2, window.devicePixelRatio || 1);
  ui.w = window.innerWidth;
  ui.h = window.innerHeight;
  canvas.width = Math.round(ui.w * ui.dpr);
  canvas.height = Math.round(ui.h * ui.dpr);
}
addEventListener('resize', resize);
resize();

// ---------- loop ----------
const STEP = 1 / 60;
let acc = 0;
let last = performance.now();

function update(dt) {
  const top = Math.min(ui.h * 0.16, 110);
  lay = layout({ x: ui.w * 0.04, y: top, w: ui.w * 0.92, h: ui.h - top - ui.h * 0.04 }, tubes.length);
  // bottles ease towards where they should be (picked up, pouring, back down)
  const k = 1 - Math.exp(-dt * 16);
  for (let i = 0; i < tubes.length; i++) {
    const want = poseTarget(P, i, picked, lay.spots);
    poses[i].dx += (want.dx - poses[i].dx) * k;
    poses[i].lift += (want.lift - poses[i].lift) * k;
    poses[i].lean += (want.lean - poses[i].lean) * k;
  }
  updatePours(P, dt, tubes, lay.spots, poses);
  acc += dt;
  while (acc >= STEP) {
    for (const t of tubes) {
      updateFree(t, STEP, STREAM_G / lay.cs);
      stepTube(t);
    }
    acc -= STEP;
  }
}

function draw() {
  ctx.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
  drawBackdrop(ctx, ui.w, ui.h, lay.shelves);
  // the pouring bottle is drawn last, over its neighbours
  const order = tubes.map((_, i) => i).sort((a, b) => Number(P.list.some((p) => p.from === a)) - Number(P.list.some((p) => p.from === b)) || (a === picked) - (b === picked));
  for (const i of order) drawBottleShadow(ctx, lay.spots[i], poses[i]);
  for (const i of order) {
    paintTube(tubes[i]);
    drawBottle(ctx, lay.spots[i], poses[i], tubes[i]);
  }
  drawStream(ctx, P, lay.cs);
  const top = Math.max(10, Math.min(ui.h * 0.03, 22));
  drawHud(ctx, ui, top, [
    `${TXT.level} ${levelIndex + 1}: ${game.level.name}`,
    solved(game) ? TXT.sorted : `${TXT.moves}: ${game.moves}`,
  ]);
}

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
  window.__sp = {
    get game() {
      return game;
    },
    get tubes() {
      return tubes;
    },
    get lay() {
      return lay;
    },
    get picked() {
      return picked;
    },
    get pours() {
      return P;
    },
    tapBottle,
    loadLevel,
    COL,
  };
}
