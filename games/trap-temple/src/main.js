// Trap Temple — game state, levels, death/restart, main loop.
import { createInput } from './input.js';
import { COLS, ROWS, doorBox, fellOut, overlap, parseLevel, touchesSpike } from './level.js';
import { LEVELS } from './levels.js';
import { createPlayer, stepPlayer } from './player.js';
import { createTraps, doorCell, doorReady, drawTraps, makeSolid, onBump, updateTraps } from './traps.js';
import {
  COLORS,
  drawBackdrop,
  drawBits,
  drawButtons,
  drawCaption,
  drawDoor,
  drawFade,
  drawHud,
  drawMessage,
  drawPage,
  drawPlayer,
  drawPointer,
  drawSpikes,
  drawTiles,
} from './render.js';

const STEP = 1 / 120; // fixed physics step → same jump on every device
const RESPAWN_DELAY = 0.55; // seconds between dying and trying again
const EXIT_FADE = 0.45;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { w: 0, h: 0, dpr: 1 };
const area = { x: 0, y: 0, w: 0, h: 0, tile: 0 }; // play area in CSS px
let buttons = []; // [{ name, x, y, r }]

const input = createInput(canvas, () => buttons);

const game = {
  index: 0,
  level: null,
  player: null,
  traps: null, // trap runtime state (fresh on every spawn)
  solid: null, // stone + trap cells
  state: 'play', // 'play' | 'dead' | 'exit' | 'done'
  timer: 0,
  fadeIn: 0,
  deaths: 0,
  deathPop: 0,
  shake: 0,
  bits: [], // death burst particles (tile units)
  time: 0,
  moved: false, // has the player pressed anything yet (hides the controls hint)
};

function spawn() {
  const { start } = game.level;
  game.player = createPlayer(start.x + 0.15, start.y + 0.1);
  game.traps = createTraps(game.level); // dying resets every trap
  game.solid = makeSolid(game.level, game.traps);
}

function loadLevel(index) {
  game.index = index;
  game.level = parseLevel(LEVELS[index]);
  spawn();
  game.state = 'play';
  game.fadeIn = 1;
}

function die() {
  const p = game.player;
  game.state = 'dead';
  game.timer = RESPAWN_DELAY;
  game.deaths++;
  game.deathPop = 1;
  game.shake = 1;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  const colors = [COLORS.shirt, COLORS.skin, COLORS.hat, COLORS.pants];
  game.bits = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const sp = 4 + Math.random() * 5;
    return { x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 4, s: 0.12 + Math.random() * 0.1, color: colors[i % 4], life: 0, max: 0.6 };
  });
}

function reachDoor() {
  game.state = 'exit';
  game.timer = EXIT_FADE;
}

// taps outside the touch buttons (and Space/Up via the jump queue) restart after the final screen
input.onTap = () => {
  if (game.state === 'done') restartRun();
};

function restartRun() {
  game.deaths = 0;
  game.moved = false;
  loadLevel(0);
}

/**
 * Layout option A: the play area keeps its 20:11 shape.
 * Portrait phone → play area on top, controls in the free space below.
 * Landscape phone → side strips for the buttons (left: ← →, right: jump), so nothing covers the level.
 * Desktop (no touch) → play area as large as fits.
 */
function resize() {
  view.dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);

  const aspect = COLS / ROWS;
  const portraitControls = input.touchMode && view.h > view.w * 1.1;
  const sideControls = input.touchMode && !portraitControls;

  // free region the play area must fit in
  let left = 0;
  let right = view.w;
  let maxH = view.h;
  let r = 0; // landscape button radius
  if (portraitControls) maxH = view.h * 0.62; // leave room for the controls below
  if (sideControls) {
    r = Math.min(view.h * 0.1, 52);
    left = r * 4.4; // two buttons side by side + margins
    right = view.w - r * 2.6; // one bigger jump button + margin
  }

  area.w = Math.min(right - left, maxH * aspect);
  area.tile = Math.floor(area.w / COLS);
  area.w = area.tile * COLS;
  area.h = area.tile * ROWS;
  area.x = Math.round(left + (right - left - area.w) / 2);
  // portrait: play area near the top (a slim band above it is kept for the HUD), controls below
  area.y = portraitControls ? Math.round(view.h * 0.08) : Math.round((view.h - area.h) / 2);

  buttons = [];
  if (portraitControls) {
    const top = area.y + area.h;
    const zoneH = view.h - top;
    const br = Math.min(zoneH * 0.28, view.w * 0.13);
    const cy = top + zoneH * 0.5;
    buttons = [
      { name: 'left', x: view.w * 0.17, y: cy, r: br },
      { name: 'right', x: view.w * 0.17 + br * 2.4, y: cy, r: br },
      { name: 'jump', x: view.w * 0.82, y: cy, r: br * 1.1 },
    ];
  } else if (sideControls) {
    const cy = view.h - r * 1.6;
    buttons = [
      { name: 'left', x: r * 1.1, y: cy, r },
      { name: 'right', x: r * 3.25, y: cy, r },
      { name: 'jump', x: view.w - r * 1.3, y: cy, r: r * 1.1 },
    ];
  }
}

let acc = 0;
let pendingJump = false; // kept until a physics step uses it (a frame can run zero steps on 120 Hz+ screens)

function update(dt) {
  game.time += dt;
  if (input.consumeJump()) pendingJump = true;
  if (input.left || input.right || input.jump) game.moved = true;
  game.deathPop = Math.max(0, game.deathPop - dt * 3);
  game.shake = Math.max(0, game.shake - dt * 4);
  game.fadeIn = Math.max(0, game.fadeIn - dt * 3.5);

  for (const b of game.bits) {
    b.life += dt;
    b.vy += 30 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  game.bits = game.bits.filter((b) => b.life < b.max);

  if (game.state === 'done') {
    if (pendingJump) restartRun();
    pendingJump = false;
    acc = 0;
    return;
  }

  if (game.state === 'dead' || game.state === 'exit') {
    game.timer -= dt;
    pendingJump = false;
    acc = 0;
    if (game.timer <= 0) {
      if (game.state === 'dead') {
        spawn();
        game.state = 'play';
      } else if (game.index + 1 < LEVELS.length) {
        loadLevel(game.index + 1);
      } else {
        game.state = 'done';
      }
    }
    return;
  }

  acc += dt;
  const p = game.player;
  const lv = game.level;
  const traps = game.traps;
  const bump = (c, r) => onBump(traps, c, r);
  while (acc >= STEP && game.state === 'play') {
    const inp = { left: input.left, right: input.right, jump: input.jump, jumpPressed: pendingJump };
    stepPlayer(p, inp, STEP, game.solid, bump);
    pendingJump = false; // a press counts once
    acc -= STEP;
    const trapHit = updateTraps(traps, p, STEP, game.solid);
    if (traps.shake) {
      game.shake = Math.max(game.shake, traps.shake);
      traps.shake = 0;
    }
    const d = doorCell(traps);
    if (trapHit || touchesSpike(lv, p) || fellOut(lv, p)) die();
    else if (doorReady(traps) && overlap(p, doorBox(d.c, d.r))) reachDoor();
  }
}

function draw() {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  drawPage(ctx, view);
  if (game.shake > 0) {
    const s = game.shake * area.tile * 0.15;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  const lv = game.level;
  drawBackdrop(ctx, area);
  drawDoor(ctx, area, doorCell(game.traps), game.time);
  drawSpikes(ctx, area, lv.spikes);
  drawTiles(ctx, area, { rows: ROWS, cols: COLS, solid: lv.stone });
  drawTraps(ctx, area, game.traps, game.time, drawDoor);
  if (game.state === 'play' || game.state === 'exit') drawPlayer(ctx, area, game.player);
  drawBits(ctx, area, game.bits);

  // level-1 style hints: point at the door, and show the keys until the player moves
  if (lv.hint && game.state !== 'done') {
    const t = area.tile;
    const d = doorCell(game.traps);
    drawPointer(ctx, area, area.x + (d.c + 0.5) * t, area.y + (d.r - 0.75) * t, lv.hint, game.time);
  }
  if (game.index === 0 && !game.moved && !input.touchMode) {
    const t = area.tile;
    drawCaption(ctx, area, area.x + (lv.start.x + 3.2) * t, area.y + (lv.start.y - 1.2) * t, '← → to run   ·   Space to jump');
  }

  drawHud(ctx, area, { level: game.index + 1, name: lv.name, deaths: game.deaths, deathPop: game.deathPop });

  if (game.state === 'exit') drawFade(ctx, area, 1 - game.timer / EXIT_FADE);
  drawFade(ctx, area, game.fadeIn);
  if (game.state === 'done') {
    const how = input.touchMode ? 'Tap to play again' : 'Press Space to play again';
    drawMessage(ctx, area, 'Temple Cleared!', `Deaths: ${game.deaths}   ·   ${how}`);
  }

  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  drawButtons(ctx, buttons, { left: input.left, right: input.right, jump: input.jump });
}

let lastT = performance.now();
let lastTouchMode = input.touchMode;
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (input.touchMode !== lastTouchMode) {
    lastTouchMode = input.touchMode;
    resize(); // first touch on a laptop with a touchscreen → show the buttons
  }
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
loadLevel(0);
resize();
requestAnimationFrame(frame);

if (import.meta.env.DEV) window.__tt = { game, input, area, resize, loadLevel };
