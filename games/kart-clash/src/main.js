import './style.css';
import { COL, TXT } from './theme.js';
import { ARENAS } from './arena.js';
import { DT, P, createWorld, addKart, step, speed } from './sim.js';
import { drawGround, drawShadows, drawObstacles, drawCones } from './render.js';
import { drawKart } from './kart.js';
import { createFx, stepFx, updateFx, drawSkids, drawSmoke, drawSparks } from './fx.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const ui = { w: 0, h: 0, dpr: 1 };
let world, player, fx;
let time = 0;
let acc = 0; // sim time not yet stepped
// camera: follows the player like a camera operator, a little late, with room ahead of the kart
const cam = { x: 0, y: 0, z: 1 };
const CAM_LAG = 0.28; // seconds
const CAM_LEAD = 0.34; // seconds of travel kept ahead of the kart

function newMatch() {
  world = createWorld(ARENAS[0]);
  const s = world.arena.starts[0];
  player = addKart(world, { x: s.x, y: s.y, a: s.a, color: 0, num: 1, name: 'You' });
  fx = createFx();
  cam.x = player.x;
  cam.y = player.y;
  cam.z = baseZoom();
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
addEventListener('keydown', (e) => {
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
  acc += dt;
  let n = 0;
  while (acc >= DT && n < 5) {
    step(world, [playerInput()]);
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
  const u = acc / DT; // how far we are between the last step and the next one
  let sx = 0, sy = 0;
  if (fx.shake > 0.02) {
    sx = (Math.random() - 0.5) * fx.shake * 16;
    sy = (Math.random() - 0.5) * fx.shake * 16;
  }
  const z = cam.z, cx = cam.x + sx, cy = cam.y + sy;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = COL.grass;
  ctx.fillRect(0, 0, w, h);
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (w / 2 - cx * z), dpr * (h / 2 - cy * z));
  const view = { x0: cx - w / 2 / z, y0: cy - h / 2 / z, x1: cx + w / 2 / z, y1: cy + h / 2 / z };

  const a = world.arena;
  drawGround(ctx, a, view, time);
  drawSkids(ctx, fx);
  drawShadows(ctx, a);
  drawObstacles(ctx, a, time);
  drawCones(ctx, world.cones);
  drawSmoke(ctx, fx);
  for (const k of world.karts) {
    drawKart(ctx, { ...k, x: k.px + (k.x - k.px) * u, y: k.py + (k.y - k.py) * u, a: lerpAngle(k.pa, k.a, u) }, time);
  }
  drawSparks(ctx, fx);

  // help line (screen space)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const fs = Math.max(13, Math.min(18, w / 60));
  ctx.font = `600 ${fs}px system-ui, sans-serif`;
  const tw = ctx.measureText(TXT.helpKeys).width;
  ctx.fillStyle = COL.tip;
  ctx.beginPath();
  ctx.roundRect(w / 2 - tw / 2 - fs, h - fs * 3.2, tw + fs * 2, fs * 2.2, fs * 1.1);
  ctx.fill();
  ctx.fillStyle = COL.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(TXT.helpKeys, w / 2, h - fs * 2.1);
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
    reset: newMatch,
    zoom(z) {
      zoomOverride = z;
    },
  };
}
