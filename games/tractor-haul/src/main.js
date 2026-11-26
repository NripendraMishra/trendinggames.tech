import './style.css';
import { createGame, stepGame, delivered, groundYAt, STEP } from './physics.js';
import { LEVELS } from './levels.js';
import { createInput } from './input.js';
import { drawSky, worldTransform, drawGround, drawFlag, drawBodies, drawHud, drawBanner } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const cam = { x: 0, y: 2, ppm: 40, w: 0, h: 0 };
let game;
let levelIndex = 0;
function restart(index = levelIndex) {
  levelIndex = (index + LEVELS.length) % LEVELS.length;
  game = createGame(levelIndex);
  const p = game.tractor.chassis.getPosition();
  cam.x = p.x + 2;
  cam.y = p.y + 1.5;
}
restart();

const input = createInput((code) => {
  if (code === 'KeyR') restart();
  else if ((code === 'Enter' || code === 'Space') && game.status !== 'drive' && game.time - game.endAt > 0.6)
    restart(game.status === 'won' ? levelIndex + 1 : levelIndex);
  // level skipping for testing; the level select screen comes in step 4
  else if (import.meta.env.DEV && code === 'BracketRight') restart(levelIndex + 1);
  else if (import.meta.env.DEV && code === 'BracketLeft') restart(levelIndex - 1);
});

function resize() {
  const dpr = devicePixelRatio || 1;
  cam.w = canvas.width = Math.round(innerWidth * dpr);
  cam.h = canvas.height = Math.round(innerHeight * dpr);
  // about 14 m of world visible vertically, at least 18 m horizontally
  cam.ppm = Math.min(cam.h / 14, cam.w / 18);
}
addEventListener('resize', resize);
resize();

const END_TEXT = {
  won: ['Delivered!', '#ffd36e'],
  crashed: ['Crashed!', '#ff6b5a'],
  spilled: ['Too many pumpkins lost!', '#ff6b5a'],
};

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
  game.events.length = 0; // effects and sound hook in here later

  // camera: follow the tractor, look a bit ahead in the driving direction
  const c = game.tractor.chassis;
  const p = c.getPosition();
  const vx = c.getLinearVelocity().x;
  const k = 1 - Math.exp(-dt * 4);
  cam.x += (p.x + 1.5 + Math.max(-2, Math.min(4, vx * 0.3)) - cam.x) * k;
  cam.y += (p.y + 1.5 - cam.y) * k;

  drawSky(ctx, cam.w, cam.h);
  worldTransform(ctx, cam);
  drawGround(ctx, cam, game.pts);
  drawFlag(ctx, game.finishX, groundYAt(game.pts, game.finishX));
  drawBodies(ctx, game.world, cam.ppm);
  const L = game.level;
  drawHud(ctx, [
    `Level ${levelIndex + 1}: ${L.name}`,
    `Pumpkins ${delivered(game)} / ${game.cargo.length}   (need ${L.need})   Par ${L.par} s`,
    `Distance ${Math.max(0, p.x).toFixed(0)} / ${game.finishX.toFixed(0)} m`,
    `Speed ${Math.abs(vx * 3.6).toFixed(0)} km/h   Time ${(game.status === 'drive' ? game.time : game.endAt).toFixed(1)} s`,
    `FPS ${fps.toFixed(0)}`,
    '→ / D: gas   ← / A: brake & reverse   R: restart' + (import.meta.env.DEV ? '   [ ]: level' : ''),
  ]);
  if (game.status !== 'drive') {
    const [title, color] = END_TEXT[game.status];
    const won = game.status === 'won';
    const sub = won
      ? `${'★'.repeat(game.stars)}${'☆'.repeat(3 - game.stars)}   ${delivered(game)} of ${game.cargo.length} pumpkins in ${game.endAt.toFixed(1)} s  ·  Enter: next level  ·  R: retry`
      : 'Enter / R: try again';
    drawBanner(ctx, cam.w, cam.h, title, sub, color);
  }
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
    get levelIndex() {
      return levelIndex;
    },
  };
}
