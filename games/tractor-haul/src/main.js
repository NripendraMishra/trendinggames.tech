import './style.css';
import { createGame, stepGame, STEP } from './physics.js';
import { createInput } from './input.js';
import { drawSky, worldTransform, drawGround, drawFlag, drawBodies, drawHud, drawBanner } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

let game = createGame();
const restart = () => {
  game = createGame();
  cam.x = 0;
  cam.y = 2;
};

const input = createInput((code) => {
  if (code === 'KeyR') restart();
});

const cam = { x: 0, y: 2, ppm: 40, w: 0, h: 0 };
function resize() {
  const dpr = devicePixelRatio || 1;
  cam.w = canvas.width = Math.round(innerWidth * dpr);
  cam.h = canvas.height = Math.round(innerHeight * dpr);
  // about 14 m of world visible vertically, at least 16 m horizontally
  cam.ppm = Math.min(cam.h / 14, cam.w / 16);
}
addEventListener('resize', resize);
resize();

let acc = 0;
let last = performance.now();
let fps = 60;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); // clamp: no physics catch-up storm after a hidden tab
  last = now;
  fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
  acc += dt;
  while (acc >= STEP) {
    stepGame(game, input);
    acc -= STEP;
  }

  // camera: follow the chassis, look a bit ahead in the driving direction
  const c = game.car.chassis;
  const p = c.getPosition();
  const vx = c.getLinearVelocity().x;
  const k = 1 - Math.exp(-dt * 4);
  cam.x += (p.x + Math.max(-3, Math.min(5, vx * 0.35)) - cam.x) * k;
  cam.y += (p.y + 1.5 - cam.y) * k;

  drawSky(ctx, cam.w, cam.h);
  worldTransform(ctx, cam);
  drawGround(ctx, cam, game.pts);
  drawFlag(ctx, game.finishX, game.pts.find((q) => q.x >= game.finishX)?.y ?? 0);
  drawBodies(ctx, game.world, cam.ppm);
  drawHud(ctx, [
    `Distance ${Math.max(0, p.x).toFixed(0)} / ${game.finishX.toFixed(0)} m`,
    `Speed ${Math.abs(vx * 3.6).toFixed(0)} km/h`,
    `FPS ${fps.toFixed(0)}`,
    '→ / D: gas   ← / A: brake & reverse   R: restart',
  ]);
  if (game.won) drawBanner(ctx, cam.w, cam.h, 'Finish!');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  window.__th = {
    get game() {
      return game;
    },
    input,
    cam,
    restart,
    stepGame,
  };
}
