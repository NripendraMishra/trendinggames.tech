// Step 2: the player's snake and 11 bots in the arena; heads die on bodies and the wall, boost costs mass.
// Dead snakes come back after a moment (the match rules replace this in step 3).
import './style.css';
import { COL, TXT } from './theme.js';
import { DT, createWorld, addSnake, steerTo, setBoost, step, radiusOf, revive, spawnPoint } from './sim.js';
import { SKILLS, createBrain, thinkBot } from './bots.js';
import { drawWorld, toScreen } from './render.js';
import { createInput, wantedAngle, wantsBoost } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const ui = { w: 0, h: 0, dpr: 1 };
const input = createInput(canvas);

const world = createWorld(Date.now() % 100000);
const player = addSnake(world, { x: 0, y: 0, angle: -Math.PI / 2 });
const BOTS = 11;
const BOT_SKILLS = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2]; // 4 easy, 4 normal, 3 hard
const brains = new Map();
for (let i = 0; i < BOTS; i++) {
  const bot = addSnake(world, { ...spawnPoint(world), look: 1 + i, mass: 10 + Math.floor(world.random() * 60) });
  brains.set(bot, createBrain(SKILLS[BOT_SKILLS[i]], world.random));
}
const RESPAWN_PLAYER = 1.5; // seconds (step 2 only)
const RESPAWN_BOT = 2.5;
const downAt = new Map(); // dead snake → world time it died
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
  setBoost(player, wantsBoost(input));
  for (const [bot, brain] of brains) if (bot.alive) thinkBot(world, bot, brain, dt);
  step(world, dt);
  for (const e of world.events) if (e.type === 'death') downAt.set(e.snake, world.time);
  for (const [snake, t] of downAt) {
    if (world.time - t < (snake === player ? RESPAWN_PLAYER : RESPAWN_BOT)) continue;
    revive(snake, spawnPoint(world));
    downAt.delete(snake);
  }
  const k = 1 - Math.exp(-dt / CAM_LAG);
  cam.x += (player.x - cam.x) * k;
  cam.y += (player.y - cam.y) * k;
  cam.z += (zoomFor(player) - cam.z) * k * 0.3;
}

function drawHud() {
  ctx.fillStyle = COL.hud;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(`${TXT.length}: ${Math.round(player.mass)}   Kills: ${player.kills}`, 14, 12);
  if (!player.alive) {
    ctx.textAlign = 'center';
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.fillText('Dead', ui.w / 2, ui.h / 2 - 14);
    ctx.textAlign = 'left';
  }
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
    brains,
    freeze: (on = true) => (frozen = on),
    /** Runs the sim for t seconds at once (screenshots of a grown snake). */
    run: (t) => {
      for (let i = 0; i < t / DT; i++) update(DT);
    },
  };
}
