import './style.css';
import { createGame, stepGame, flipSwitch, levelOver, STEP } from './sim.js';
import { LEVELS } from './levels.js';
import { layoutView, toCell, drawFloor, drawBelts, drawSwitches, drawSources, drawBoxes, drawJars } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const ui = { w: 0, h: 0, dpr: 1 };
const HUD_H = 56;

let game = createGame(LEVELS[0]);
let view = { T: 40, ox: 0, oy: 0 };
let travel = 0; // how far the belt surface has moved, for the slat animation
let hover = null;

function resize() {
  ui.dpr = Math.min(2, window.devicePixelRatio || 1);
  ui.w = window.innerWidth;
  ui.h = window.innerHeight;
  canvas.width = Math.round(ui.w * ui.dpr);
  canvas.height = Math.round(ui.h * ui.dpr);
}
addEventListener('resize', resize);
resize();

function restart() {
  game = createGame(LEVELS[0]);
}

canvas.addEventListener('pointerdown', (e) => {
  if (levelOver(game)) return restart();
  const [c, r] = toCell(view, e.clientX, e.clientY);
  const t = game.board.get(c, r);
  if (t) flipSwitch(game, t);
});
canvas.addEventListener('pointermove', (e) => {
  const [c, r] = toCell(view, e.clientX, e.clientY);
  hover = game.board.get(c, r)?.kind === 'switch' ? [c, r] : null;
  canvas.style.cursor = hover ? 'pointer' : 'default';
});
addEventListener('keydown', (e) => {
  if (e.code === 'KeyR') restart();
});

function drawHud() {
  ctx.fillStyle = 'rgba(40,18,8,0.55)';
  ctx.fillRect(0, 0, ui.w, HUD_H);
  ctx.fillStyle = '#fff3dc';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`${game.level.name}`, 16, HUD_H / 2);
  ctx.textAlign = 'right';
  const left = game.queue.length + game.jars.length;
  ctx.fillText(`✔ ${game.good}   ✘ ${game.bad}   jars left ${left}   speed ${game.speed.toFixed(2)}`, ui.w - 16, HUD_H / 2);
  if (levelOver(game)) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, ui.h / 2 - 50, ui.w, 100);
    ctx.fillStyle = '#fff3dc';
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText(`Done: ${game.good} right, ${game.bad} wrong — click to play again`, ui.w / 2, ui.h / 2);
  }
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    stepGame(game);
    travel += game.speed * STEP;
    game.events.length = 0;
    acc -= STEP;
  }
  view = layoutView(game.board, ui.w, ui.h, HUD_H);
  ctx.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
  drawFloor(ctx, ui.w, ui.h);
  drawBelts(ctx, view, game.board, travel);
  drawSources(ctx, view, game.board);
  drawBoxes(ctx, view, game.board);
  drawJars(ctx, view, game);
  drawSwitches(ctx, view, game.board, hover);
  drawHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// for testing from the console / scripts
window.__sb = { get game() { return game; }, get view() { return view; } };
