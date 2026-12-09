// Step 1: one snake in the arena that steers with the mouse or keys and grows on food.
import './style.css';
import { COL, TXT } from './theme.js';
import { DT, createWorld, addSnake, steerTo, step, radiusOf } from './sim.js';
import { drawWorld, toScreen } from './render.js';
import { createInput, wantedAngle } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const ui = { w: 0, h: 0, dpr: 1 };
const input = createInput(canvas);

const world = createWorld(Date.now() % 100000);
const player = addSnake(world, { x: 0, y: 0, angle: -Math.PI / 2 });
const cam = { x: player.x, y: player.y, z: 1 };
const CAM_LAG = 0.12; // seconds: the camera trails the head a little
let acc = 0;
let frozen = false; // DEV: stop the sim for screenshots

function resize() {
  ui.dpr = Math.min(devicePixelRatio || 1, 2);
  ui.w = innerWidth;
  ui.h = innerHeight;
  canvas.width = Math.round(ui.w * ui.dpr);
  canvas.height = Math.round(ui.h * ui.dpr);
}
addEventListener('resize', resize);
resize();

/** Zoom: the short side of the screen shows about 760 world px, and a bit more as the snake grows. */
const zoomFor = (snake) => (Math.min(ui.w, ui.h) / 760) * (1 / (1 + (radiusOf(snake.mass) - radiusOf(10)) * 0.04));

function update(dt) {
  const head = toScreen(cam, ui.w, ui.h, player.x, player.y);
  const want = wantedAngle(input, head, player.angle);
  if (want !== null) steerTo(player, want);
  step(world, dt);
  const k = 1 - Math.exp(-dt / CAM_LAG);
  cam.x += (player.x - cam.x) * k;
  cam.y += (player.y - cam.y) * k;
  cam.z += (zoomFor(player) - cam.z) * k * 0.3;
}

function drawHud() {
  ctx.fillStyle = COL.hud;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(`${TXT.length}: ${Math.round(player.mass)}`, 14, 12);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!frozen) {
    acc += dt;
    while (acc >= DT) {
      update(DT);
      acc -= DT;
    }
  }
  drawWorld(ctx, world, cam, ui.w, ui.h, ui.dpr);
  drawHud();
  requestAnimationFrame(frame);
}
cam.z = zoomFor(player);
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  window.__ss = {
    world,
    player,
    freeze: (on = true) => (frozen = on),
    /** Runs the sim for t seconds at once (screenshots of a grown snake). */
    run: (t) => {
      for (let i = 0; i < t / DT; i++) update(DT);
    },
  };
}
