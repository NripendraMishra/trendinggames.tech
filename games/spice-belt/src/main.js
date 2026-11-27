import './style.css';
import { createGame, stepGame, flipSwitch, nextSwitch, MAX_MISS, STEP } from './sim.js';
import { LEVELS } from './levels.js';
import { layoutView, toCell, drawFloor, drawBelts, drawSwitches, drawSources, drawBoxes, drawJars, drawJar } from './render.js';
import { createFx, clearFx, spawnBreak, spawnGood, updateFx, drawFx } from './fx.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const ui = { w: 0, h: 0, dpr: 1 };
const HUD_H = 56;
const RESULT_DELAY = 0.8; // seconds between the run ending and the result box

const fx = createFx();
let levelIndex = 0;
let game;
let view = { T: 40, ox: 0, oy: 0 };
let hover = null;
let endReal = 0; // real seconds since the run ended
let result = null; // { win, stars }

function resize() {
  ui.dpr = Math.min(2, window.devicePixelRatio || 1);
  ui.w = window.innerWidth;
  ui.h = window.innerHeight;
  canvas.width = Math.round(ui.w * ui.dpr);
  canvas.height = Math.round(ui.h * ui.dpr);
}
addEventListener('resize', resize);
resize();

function startLevel(i) {
  levelIndex = Math.max(0, Math.min(LEVELS.length - 1, i));
  game = createGame(LEVELS[levelIndex]);
  clearFx(fx);
  endReal = 0;
  result = null;
}
startLevel(0);

const resultReady = () => result && endReal >= RESULT_DELAY;

canvas.addEventListener('pointerdown', (e) => {
  if (resultReady()) return startLevel(result.win ? levelIndex + 1 : levelIndex);
  const [c, r] = toCell(view, e.clientX, e.clientY);
  flipSwitch(game, game.board.get(c, r));
});
canvas.addEventListener('pointermove', (e) => {
  const [c, r] = toCell(view, e.clientX, e.clientY);
  hover = game.board.get(c, r)?.kind === 'switch' ? [c, r] : null;
  canvas.style.cursor = hover && !game.over ? 'pointer' : 'default';
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyR') return startLevel(levelIndex);
  // N / P: next / previous level (until the level select screen exists)
  if (e.code === 'KeyN') return startLevel(levelIndex + 1);
  if (e.code === 'KeyP') return startLevel(levelIndex - 1);
  if (resultReady() && (e.code === 'Enter' || e.code === 'Space')) {
    e.preventDefault();
    return startLevel(result.win ? levelIndex + 1 : levelIndex);
  }
  const n = /^(Digit|Numpad)([1-9])$/.exec(e.code);
  if (n) flipSwitch(game, game.board.switches[+n[2] - 1]);
});

function handleEvents() {
  for (const ev of game.events) {
    if (ev.type === 'good') spawnGood(fx, ev.x, ev.y, ev.color);
    else if (ev.type === 'bad') spawnBreak(fx, ev.x, ev.y, ev.color);
    else if (ev.type === 'win' || ev.type === 'fail') result = { win: ev.type === 'win', stars: ev.stars };
  }
  game.events.length = 0;
}

// ---------- HUD: level name, broken jars (out of the allowed misses), next jars ----------
function drawHud() {
  ctx.fillStyle = 'rgba(40,18,8,0.6)';
  ctx.fillRect(0, 0, ui.w, HUD_H);
  ctx.fillStyle = '#fff3dc';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`${levelIndex + 1}. ${game.level.name}`, 16, HUD_H / 2);

  // misses: one cup per allowed miss, turns red with a cross when used
  const total = game.total;
  const done = game.good + game.bad;
  ctx.textAlign = 'right';
  ctx.fillText(`${done} / ${total}`, ui.w - 16, HUD_H / 2);
  const mx = ui.w - 120;
  for (let i = 0; i < MAX_MISS; i++) {
    const x = mx - i * 30;
    const used = i < game.bad;
    ctx.beginPath();
    ctx.arc(x, HUD_H / 2, 11, 0, Math.PI * 2);
    ctx.fillStyle = used ? '#c8352a' : 'rgba(255,243,220,0.18)';
    ctx.fill();
    ctx.strokeStyle = '#fff3dc';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (used) {
      ctx.beginPath();
      ctx.moveTo(x - 5, HUD_H / 2 - 5);
      ctx.lineTo(x + 5, HUD_H / 2 + 5);
      ctx.moveTo(x + 5, HUD_H / 2 - 5);
      ctx.lineTo(x - 5, HUD_H / 2 + 5);
      ctx.stroke();
    }
  }

  // next jars waiting in the chute (one-chute levels; with two chutes each chute shows its own)
  const next = game.drops.length === 1 ? game.drops[0].queue.filter(Boolean).slice(0, 4) : [];
  if (next.length) {
    const cx = ui.w / 2;
    ctx.textAlign = 'right';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,243,220,0.8)';
    ctx.fillText('Next', cx - 52, HUD_H / 2);
    next.forEach((c, i) => drawJar(ctx, cx - 30 + i * 36, HUD_H / 2, 52 - i * 6, c));
  }
}

function drawResult() {
  if (!resultReady()) return;
  const a = Math.min(1, (endReal - RESULT_DELAY) / 0.25);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(20,8,2,0.6)';
  ctx.fillRect(0, 0, ui.w, ui.h);
  const bw = Math.min(420, ui.w - 40);
  const bh = 200;
  const bx = (ui.w - bw) / 2;
  const by = (ui.h - bh) / 2;
  ctx.fillStyle = '#fff3dc';
  ctx.fillRect(bx, by, bw, bh);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#3b2418';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText(result.win ? 'Level done!' : 'Too many broken jars!', ui.w / 2, by + 44);
  if (result.win) {
    ctx.font = '40px system-ui, sans-serif';
    ctx.fillStyle = '#e0a21b';
    ctx.fillText('★'.repeat(result.stars) + '☆'.repeat(3 - result.stars), ui.w / 2, by + 100);
  }
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#6b4a35';
  ctx.fillText(`${game.good} right, ${game.bad} broken`, ui.w / 2, by + (result.win ? 142 : 100));
  ctx.fillText(result.win ? 'Click for the next level' : 'Click to try again', ui.w / 2, by + 172);
  ctx.globalAlpha = 1;
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    stepGame(game);
    handleEvents();
    acc -= STEP;
  }
  if (game.over) endReal += dt;
  updateFx(fx, dt);

  view = layoutView(game.board, ui.w, ui.h, HUD_H);
  ctx.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
  drawFloor(ctx, ui.w, ui.h);
  drawBelts(ctx, view, game.board, game.travel);
  drawSources(ctx, view, game.board, game);
  drawBoxes(ctx, view, game.board, game.time);
  drawJars(ctx, view, game, 'ground');
  drawBelts(ctx, view, game.board, game.travel, 'bridge');
  drawJars(ctx, view, game, 'bridge');
  drawSwitches(ctx, view, game.board, game.over ? null : hover, game.time);
  drawFx(ctx, view, fx);
  drawHud();
  drawResult();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// for testing from the console / scripts
window.__sb = {
  get game() {
    return game;
  },
  get view() {
    return view;
  },
  startLevel,
  nextSwitch,
  flipSwitch,
};
