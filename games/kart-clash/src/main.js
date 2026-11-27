import './style.css';
import { COL, TXT } from './theme.js';
import { ARENAS } from './arena.js';
import { DT, P, speed, damage } from './sim.js';
import { MATCH_TIME, createMatch, stepMatch } from './match.js';
import { drawGround, drawShadows, drawObstacles, drawCones } from './render.js';
import { drawKart, drawHusk } from './kart.js';
import { drawBoxes, drawOils, drawShield } from './pickups.js';
import { drawTags, drawYouRing, drawHud } from './hud.js';
import { createFx, stepFx, updateFx, drawSkids, drawSmoke, drawSparks } from './fx.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const ui = { w: 0, h: 0, dpr: 1 };
let match, world, player, fx;
let time = 0;
let acc = 0; // sim time not yet stepped
// camera: follows the player like a camera operator, a little late, with room ahead of the kart
const cam = { x: 0, y: 0, z: 1 };
const CAM_LAG = 0.28; // seconds
const CAM_LEAD = 0.34; // seconds of travel kept ahead of the kart

// which arena (0-based). DEV: ?arena=3 in the URL starts on arena 3; the arena select comes with the screens.
let arenaNo = import.meta.env.DEV ? Math.max(0, Math.min(ARENAS.length - 1, (+new URLSearchParams(location.search).get('arena') || 1) - 1)) : 0;

/** New match. opts as createMatch, plus arena = an arena number (0-based). */
function newMatch(opts = {}) {
  if (typeof opts.arena === 'number') arenaNo = opts.arena;
  match = createMatch({ ...opts, arena: ARENAS[arenaNo] });
  world = match.world;
  player = match.player;
  fx = createFx();
  cam.x = player.x;
  cam.y = player.y;
  cam.z = baseZoom();
  acc = 0;
}

// ---------- input ----------
const keys = new Set();
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift', ShiftLeft: 'drift', ShiftRight: 'drift',
};
const USE_KEYS = new Set(['KeyE', 'KeyQ', 'KeyX', 'ControlLeft', 'ControlRight']);
let useQueued = false; // a power-up press waiting for the next sim step
addEventListener('keydown', (e) => {
  if (e.code === 'Enter' || e.code === 'NumpadEnter') {
    e.preventDefault();
    if (match.phase === 'end' && world.t - match.endAt > 1.6) newMatch();
    else if (!e.repeat) useQueued = true;
    return;
  }
  if (USE_KEYS.has(e.code)) {
    e.preventDefault();
    if (!e.repeat) useQueued = true;
    return;
  }
  const k = KEYMAP[e.code];
  if (!k) return;
  keys.add(k);
  e.preventDefault();
});
addEventListener('keyup', (e) => {
  const k = KEYMAP[e.code];
  if (k) keys.delete(k);
});
addEventListener('blur', () => keys.clear());
let scripted = null; // DEV: tests drive the kart with an input object instead of keys
let zoomOverride = null; // DEV: a fixed camera zoom for overview shots
let paused = false; // DEV: freeze the sim for screenshots
const playerInput = () =>
  scripted || { up: keys.has('up'), down: keys.has('down'), left: keys.has('left'), right: keys.has('right'), drift: keys.has('drift') };

// ---------- layout ----------
const baseZoom = () => Math.min(ui.w, ui.h) / 680;

function resize() {
  ui.dpr = Math.min(2, window.devicePixelRatio || 1);
  ui.w = window.innerWidth;
  ui.h = window.innerHeight;
  canvas.width = Math.round(ui.w * ui.dpr);
  canvas.height = Math.round(ui.h * ui.dpr);
}
addEventListener('resize', resize);
resize();
newMatch();

// ---------- update ----------
function updateCamera(dt) {
  const k = player;
  let lx = k.vx * CAM_LEAD, ly = k.vy * CAM_LEAD;
  const ll = Math.hypot(lx, ly);
  if (ll > 220) {
    lx *= 220 / ll;
    ly *= 220 / ll;
  }
  const f = 1 - Math.exp(-dt / CAM_LAG);
  cam.x += (k.x + lx - cam.x) * f;
  cam.y += (k.y + ly - cam.y) * f;
  // zoom out a touch at speed, so there is more to see ahead
  const zt = baseZoom() * (1 - 0.1 * Math.min(1, speed(k) / P.maxSpeed));
  cam.z += (zt - cam.z) * (1 - Math.exp(-dt / 0.6));
  if (zoomOverride) cam.z = zoomOverride;
  // keep the view over the arena (a strip of the outside may show at the edges)
  const a = world.arena, m = 300;
  const hw = ui.w / 2 / cam.z, hh = ui.h / 2 / cam.z;
  cam.x = a.w + 2 * m > hw * 2 ? Math.min(Math.max(cam.x, hw - m), a.w + m - hw) : a.w / 2;
  cam.y = a.h + 2 * m > hh * 2 ? Math.min(Math.max(cam.y, hh - m), a.h + m - hh) : a.h / 2;
}

function update(dt) {
  time += dt;
  if (paused) return;
  acc += dt;
  let n = 0;
  while (acc >= DT && n < 5) {
    const inp = playerInput();
    stepMatch(match, useQueued ? { ...inp, use: true } : inp);
    useQueued = false;
    stepFx(fx, world, DT);
    acc -= DT;
    n++;
  }
  if (n === 5) acc = 0; // fell far behind (tab was hidden): drop the backlog
  updateFx(fx, dt);
  updateCamera(dt);
}

// ---------- draw ----------
const lerpAngle = (a, b, u) => a + (((((b - a) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * u;

function draw() {
  const { w, h, dpr } = ui;
  const u = paused ? 1 : acc / DT; // how far we are between the last step and the next one
  let sx = 0, sy = 0;
  if (fx.shake > 0.02) {
    sx = (Math.random() - 0.5) * fx.shake * 16;
    sy = (Math.random() - 0.5) * fx.shake * 16;
  }
  const z = cam.z, cx = cam.x + sx, cy = cam.y + sy;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = COL.outsides[world.arena.outside].base;
  ctx.fillRect(0, 0, w, h);
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (w / 2 - cx * z), dpr * (h / 2 - cy * z));
  const view = { x0: cx - w / 2 / z, y0: cy - h / 2 / z, x1: cx + w / 2 / z, y1: cy + h / 2 / z };

  const a = world.arena;
  drawGround(ctx, a, view, time);
  drawSkids(ctx, fx);
  drawOils(ctx, world, time);
  drawShadows(ctx, a);
  drawObstacles(ctx, world, time);
  drawBoxes(ctx, world, time);
  drawCones(ctx, world.cones);
  drawSmoke(ctx, fx);
  for (const k of world.karts) if (k.out > 0) drawHusk(ctx, k);
  const poses = world.karts.map((k) => ({ ...k, x: k.px + (k.x - k.px) * u, y: k.py + (k.y - k.py) * u, a: lerpAngle(k.pa, k.a, u) }));
  drawYouRing(ctx, poses[0], time);
  // the player's kart last, so it is always on top
  for (const k of [...poses.slice(1), poses[0]]) {
    if (k.out > 0) continue;
    if (k.ghost > 0) ctx.globalAlpha = Math.sin(time * 28) > 0 ? 0.75 : 0.35;
    drawKart(ctx, k, time);
    ctx.globalAlpha = 1;
    drawShield(ctx, k, time);
  }
  drawSparks(ctx, fx);
  drawTags(ctx, { karts: poses }, time);

  // screen space: HUD, and the keys for the first seconds
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawHud(ctx, ui, match, fx, time);
  const since = match.phase === 'count' ? 0 : MATCH_TIME - match.time;
  const helpA = match.phase === 'end' ? 0 : Math.max(0, Math.min(1, (14 - since) / 1.5));
  if (helpA > 0) {
    ctx.globalAlpha = helpA;
    const fs = Math.max(13, Math.min(17, w / 64));
    const hu = Math.max(0.7, Math.min(1.4, Math.min(w, h) / 720)); // the HUD's scale: sit above its bottom panel
    const by = h - 100 * hu - fs * 1.1;
    ctx.font = `600 ${fs}px system-ui, sans-serif`;
    const tw = ctx.measureText(TXT.helpKeys).width;
    ctx.fillStyle = COL.tip;
    ctx.beginPath();
    ctx.roundRect(w / 2 - tw / 2 - fs, by - fs * 1.1, tw + fs * 2, fs * 2.2, fs * 1.1);
    ctx.fill();
    ctx.fillStyle = COL.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(TXT.helpKeys, w / 2, by);
    ctx.globalAlpha = 1;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// for testing from the console / scripts
if (import.meta.env.DEV) {
  window.__kc = {
    get match() {
      return match;
    },
    get world() {
      return world;
    },
    get player() {
      return player;
    },
    get fx() {
      return fx;
    },
    cam,
    P,
    /** Drive with { up, down, left, right, drift } or { throttle, steer, drift }; null gives control back to the keys. */
    drive(input) {
      scripted = input;
    },
    use() {
      useQueued = true;
    },
    /** New match; opts as createMatch (seed, skill, time, playerBot...), arena = arena number (0-based). */
    reset: newMatch,
    zoom(z) {
      zoomOverride = z;
    },
    /** Hurt kart id (DEV): damage(world, kart, amount, by). */
    hurt(id, amount, by = -1) {
      damage(world, world.karts[id], amount, by, 'test');
      for (const e of world.events) if (e.type === 'ko' && e.kart === id) match.feed.push({ t: world.t, by: e.by, kart: e.kart });
    },
    pause(p) {
      paused = p;
    },
  };
}
