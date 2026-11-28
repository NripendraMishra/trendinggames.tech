// Rickshaw Jam — input, game state and main loop.
import { initAudio, isMuted, setMuted, sfx } from './audio.js';
import { clearParticles, confetti, drawParticles, puff, sparks, updateParticles } from './effects.js';
import { DIRS, cellsOf, isHorizontal, pathResult } from './level.js';
import { LEVELS } from './levels.js';
import * as Track from './track.js';
import {
  BODY_COLORS,
  STAR_TIMES,
  drawBackground,
  drawBoard,
  drawHint,
  drawHud,
  drawOverlay,
  drawVehicle,
  muteButtonRect,
  overlayLayout,
} from './render.js';

const MAX_HEARTS = 3;
const SAVE_KEY = 'rickshawJam.progress.v1';
const HINT_TEXT = 'Tap an auto to drive it out!';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const view = { w: 0, h: 0, dpr: 1 };
const layout = { hudH: 0, hudX: 0, hudW: 0, boardX: 0, boardY: 0, cell: 0, boardSize: 0 };

const game = {
  levelIndex: 0,
  size: 6,
  vehicles: [],
  hearts: MAX_HEARTS,
  heartPop: 0,
  state: 'play', // 'play' | 'won' | 'lost'
  endTimer: 0, // short pause before the win/lose panel appears
  overlayT: 0, // seconds since the panel appeared (pop-in + stars)
  starsPlayed: 0, // star sounds already played on the win panel
  stars: 0, // stars earned this level (= hearts left)
  screenShake: 0,
  hint: false, // level-1 tutorial visible
  hintT: 0,
};

// ---------- progress (saved in the browser) ----------

const clampLevel = (n) => Math.min(Math.max(0, n | 0), LEVELS.length - 1);

/** { level: index to resume at, best: highest index reached, stars: { [index]: best stars }, muted } */
function loadProgress() {
  try {
    const p = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (p && Number.isInteger(p.level)) {
      return {
        level: clampLevel(p.level),
        best: clampLevel(p.best ?? p.level),
        stars: p.stars && typeof p.stars === 'object' ? p.stars : {},
        muted: !!p.muted,
      };
    }
  } catch {
    // storage blocked (private mode / sandboxed iframe) — just start fresh
  }
  return { level: 0, best: 0, stars: {}, muted: false };
}

function saveProgress() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch {
    // ignore: game still works, it just won't remember
  }
}

const progress = loadProgress();
setMuted(progress.muted);

// ---------- layout ----------

function resize() {
  view.dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);

  const pad = Math.max(12, Math.min(view.w, view.h) * 0.04);
  // HUD height follows the smaller of height/width so it stays slim on phones
  layout.hudH = Math.max(52, Math.min(120, view.h * 0.11, view.w * 0.16));
  // HUD row spans at least the board, wider when there is room (landscape), capped for big screens
  layout.hudW = Math.min(560, view.w - pad * 2);
  const availW = view.w - pad * 2;
  const availH = view.h - layout.hudH - pad * 2;
  layout.cell = Math.floor(Math.min(availW, availH) / game.size);
  layout.boardSize = layout.cell * game.size;
  layout.boardX = Math.round((view.w - layout.boardSize) / 2);
  layout.boardY = Math.round(layout.hudH + pad + (availH - layout.boardSize) / 2);
  layout.hudW = Math.max(layout.hudW, layout.boardSize);
  layout.hudX = Math.round((view.w - layout.hudW) / 2);
}

/** Pixel centre of a vehicle at rest. */
function vehicleCenter(v) {
  const h = isHorizontal(v.dir);
  return {
    x: layout.boardX + (v.col + (h ? v.len : 1) / 2) * layout.cell,
    y: layout.boardY + (v.row + (h ? 1 : v.len) / 2) * layout.cell,
  };
}

/** Pixel point at the front (dir = 1) or rear (dir = -1) bumper, including the current offset. */
function bumperPoint(v, side) {
  const c = vehicleCenter(v);
  const d = DIRS[v.dir];
  const reach = (v.len / 2) * layout.cell * side + v.offset * layout.cell;
  return { x: c.x + d.dx * reach, y: c.y + d.dy * reach };
}

// ---------- level ----------

function loadLevel(index) {
  game.levelIndex = index;
  Track.levelStart(index + 1);
  const def = LEVELS[index];
  game.size = def.size;
  game.vehicles = def.vehicles.map((v, id) => ({
    ...v,
    id,
    color: BODY_COLORS[id % BODY_COLORS.length],
    offset: 0,
    alpha: 1,
    anim: null,
    leaving: false,
    shake: 0,
    shakeT: 0,
    flash: 0,
  }));
  game.hearts = MAX_HEARTS;
  game.heartPop = 0;
  game.state = 'play';
  game.endTimer = 0;
  game.overlayT = 0;
  game.starsPlayed = 0;
  game.hint = index === 0;
  game.hintT = 0;
  clearParticles();
  resize();
}

/** Vehicles still blocking the road (exiting ones are already out of the logic). */
const activeVehicles = () => game.vehicles.filter((v) => !v.leaving);

/** The auto the tutorial points at: the first one that can drive out right now. */
function hintTarget() {
  const act = activeVehicles();
  return act.find((v) => !v.anim && !pathResult(v, act, game.size).blocked);
}

// ---------- actions ----------

function tapVehicle(v) {
  if (v.leaving || v.anim) return;
  const res = pathResult(v, activeVehicles(), game.size);
  if (!res.blocked) {
    v.leaving = true;
    const to = res.distance + v.len + 0.8; // fully past the board edge
    v.anim = { type: 'exit', t: 0, dur: 0.22 + 0.045 * to, to };
    const rear = bumperPoint(v, -1);
    puff(rear.x, rear.y, layout.cell);
    sfx.horn();
    game.hint = false; // tutorial done once the player gets one out
  } else {
    game.hearts = Math.max(0, game.hearts - 1);
    v.anim = {
      type: 'bump',
      t: 0,
      fwd: 0.07 + 0.05 * res.free,
      back: 0.24,
      to: res.free + 0.1, // nudge just into the blocker
      blockerId: res.blockerId,
      hit: false,
    };
  }
}

function vehicleAtCell(col, row) {
  return activeVehicles().find((v) => cellsOf(v).some(([c, r]) => c === col && r === row));
}

function cellAt(x, y) {
  const col = Math.floor((x - layout.boardX) / layout.cell);
  const row = Math.floor((y - layout.boardY) / layout.cell);
  if (col < 0 || row < 0 || col >= game.size || row >= game.size) return null;
  return { col, row };
}

const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

canvas.addEventListener('pointerdown', (e) => {
  initAudio(); // browsers only allow sound after a user gesture
  const x = e.clientX;
  const y = e.clientY;

  if (inRect(x, y, muteButtonRect(layout))) {
    progress.muted = !isMuted();
    setMuted(progress.muted);
    saveProgress();
    sfx.click();
    return;
  }

  if (game.state !== 'play') {
    if (game.endTimer > 0 || game.overlayT < 0.25) return; // panel still popping in
    if (!inRect(x, y, overlayLayout(view, layout).button)) return;
    sfx.click();
    if (game.state === 'won') loadLevel((game.levelIndex + 1) % LEVELS.length);
    else loadLevel(game.levelIndex);
    return;
  }

  const hit = cellAt(x, y);
  if (!hit) return;
  const v = vehicleAtCell(hit.col, hit.row);
  if (v) tapVehicle(v);
});

// ---------- update ----------

const easeOutCubic = (p) => 1 - (1 - p) ** 3;

function onWin() {
  game.state = 'won';
  game.endTimer = 0.35;
  game.stars = game.hearts; // 3 hearts left = 3 stars
  Track.levelEnd(game.levelIndex + 1, true, { stars: game.stars });
  // save right away so closing the tab on the win panel still resumes at the next level
  const i = game.levelIndex;
  progress.level = (i + 1) % LEVELS.length;
  progress.best = Math.max(progress.best, Math.min(i + 1, LEVELS.length - 1));
  progress.stars[i] = Math.max(progress.stars[i] ?? 0, game.stars);
  saveProgress();
  confetti(view);
  sfx.win();
}

function onLose() {
  game.state = 'lost';
  Track.levelEnd(game.levelIndex + 1, false);
  game.endTimer = 0.35;
  sfx.lose();
}

function update(dt) {
  for (const v of game.vehicles) {
    const a = v.anim;
    if (a) {
      a.t += dt;
      if (a.type === 'exit') {
        const p = Math.min(1, a.t / a.dur);
        v.offset = a.to * p * p; // accelerate away
        v.alpha = 1 - Math.max(0, (p - 0.75) / 0.25);
        if (p >= 1) v.done = true;
      } else if (a.type === 'bump') {
        if (a.t < a.fwd) {
          const p = a.t / a.fwd;
          v.offset = a.to * p * p;
        } else {
          if (!a.hit) {
            a.hit = true;
            v.flash = 1;
            game.heartPop = 1;
            game.screenShake = 1;
            const blocker = game.vehicles.find((b) => b.id === a.blockerId);
            if (blocker) blocker.shake = 1;
            const front = bumperPoint(v, 1);
            sparks(front.x, front.y, layout.cell);
            sfx.crash();
            sfx.heartLost();
          }
          const p = Math.min(1, (a.t - a.fwd) / a.back);
          v.offset = a.to * (1 - easeOutCubic(p));
          if (p >= 1) {
            v.offset = 0;
            v.anim = null;
          }
        }
      }
    }
    if (v.shake > 0) {
      v.shake = Math.max(0, v.shake - dt * 4);
      v.shakeT += dt;
    }
    if (v.flash > 0) v.flash = Math.max(0, v.flash - dt * 3);
  }
  game.vehicles = game.vehicles.filter((v) => !v.done);
  game.heartPop = Math.max(0, game.heartPop - dt * 3);
  game.screenShake = Math.max(0, game.screenShake - dt * 5);
  if (game.hint) game.hintT += dt;
  updateParticles(dt);

  if (game.state === 'play') {
    const busy = game.vehicles.some((v) => v.anim);
    if (game.vehicles.length === 0) onWin();
    else if (game.hearts === 0 && !busy) onLose();
  } else if (game.endTimer > 0) {
    game.endTimer = Math.max(0, game.endTimer - dt);
  } else {
    game.overlayT += dt;
    // one "ding" per star as it lands on the win panel
    while (game.state === 'won' && game.starsPlayed < game.stars && game.overlayT >= STAR_TIMES[game.starsPlayed]) {
      sfx.star(game.starsPlayed);
      game.starsPlayed++;
    }
  }
}

// ---------- draw ----------

function draw() {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  drawBackground(ctx, view);

  if (game.screenShake > 0) {
    const s = game.screenShake * 5;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }

  drawHud(ctx, view, layout, {
    level: game.levelIndex + 1,
    hearts: game.hearts,
    maxHearts: MAX_HEARTS,
    heartPop: game.heartPop,
    muted: isMuted(),
  });
  drawBoard(ctx, layout, game.size);
  // moving vehicles on top so an exiting auto never slides under a parked one
  const sorted = [...game.vehicles].sort((a, b) => (a.anim ? 1 : 0) - (b.anim ? 1 : 0));
  for (const v of sorted) drawVehicle(ctx, v, layout);

  if (game.hint && game.state === 'play') {
    const target = hintTarget();
    if (target) {
      const c = vehicleCenter(target);
      drawHint(ctx, view, layout, c.x, c.y, game.hintT, HINT_TEXT);
    }
  }

  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  if (game.state !== 'play' && game.endTimer === 0) {
    if (game.state === 'won') {
      const last = game.levelIndex === LEVELS.length - 1;
      const words = ['Cleared!', 'Cleared!', 'Great!', 'Perfect!'];
      drawOverlay(ctx, view, layout, {
        title: 'Level Complete!',
        stars: game.stars,
        subtitle: last ? `All ${LEVELS.length} levels cleared!` : words[game.stars],
        buttonLabel: last ? 'Play Again' : 'Next ▶',
        t: game.overlayT,
      });
    } else {
      drawOverlay(ctx, view, layout, {
        title: 'Out of Hearts',
        subtitle: 'Think about the order, then tap',
        buttonLabel: 'Try Again',
        t: game.overlayT,
      });
    }
  }
  drawParticles(ctx); // confetti falls over the panel too
}

// ---------- loop ----------

let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); // clamp after tab switches
  lastT = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
loadLevel(progress.level);
requestAnimationFrame(frame);

// Debug hook for automated checks — dev server only, not in the production build.
if (import.meta.env.DEV) window.__rj = { game, layout, loadLevel, progress };
