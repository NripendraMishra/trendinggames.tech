// Trap Temple — game state, screens, levels, death/restart, save, main loop.
import { initAudio, isMuted, setMuted, sfx } from './audio.js';
import { createInput } from './input.js';
import { COLS, ROWS, doorBox, fellOut, overlap, parseLevel, touchesSpike } from './level.js';
import { LEVELS } from './levels.js';
import { createPlayer, stepPlayer } from './player.js';
import { createTraps, doorCell, doorReady, drawTraps, makeSolid, onBump, updateTraps } from './traps.js';
import * as Track from './track.js';
import {
  COLORS,
  drawBackdrop,
  drawBits,
  drawButtons,
  drawCaption,
  drawDoor,
  drawFade,
  drawHud,
  drawIcons,
  drawPage,
  drawPanel,
  drawPlayer,
  drawPointer,
  drawQuip,
  drawSpikes,
  drawTiles,
  layoutMenu,
} from './render.js';

const STEP = 1 / 120; // fixed physics step → same jump on every device
const RESPAWN_DELAY = 0.55; // seconds between dying and trying again
const EXIT_FADE = 0.45;
const QUIP_TIME = 1.4;
const SAVE_KEY = 'trapTemple.progress.v1';
const deathsText = (n) => `${n} death${n === 1 ? '' : 's'}`;

// one-liners after a death, by what killed you
const QUIPS = {
  pit: ['Mind the gap!', 'Gravity wins.', 'Long way down...'],
  crumble: ['The floor had other plans.', 'Crumbly!', 'Should have jumped.'],
  spikes: ['Pointy.', 'Ouch!', 'Those were always there.'],
  hidden: ['Surprise!', "Didn't see that coming?", 'Sneaky spikes.'],
  crusher: ['Look up next time.', 'Flat explorer.', 'Squish!'],
  fake: ['Not that door!', 'Too easy, right?', 'Wrong door!'],
  boulder: ['Rock beats explorer.', 'Run faster!', 'Bowled over!'],
};

/** Saved progress: level to continue from, deaths so far in this run, fewest deaths for a full clear, mute. */
function loadProgress() {
  const fresh = { level: 0, deaths: 0, best: null, muted: false };
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!saved || typeof saved !== 'object') return fresh;
    return {
      level: Number.isInteger(saved.level) && saved.level >= 0 && saved.level < LEVELS.length ? saved.level : 0,
      deaths: Number.isInteger(saved.deaths) && saved.deaths >= 0 ? saved.deaths : 0,
      best: Number.isInteger(saved.best) && saved.best >= 0 ? saved.best : null,
      muted: saved.muted === true,
    };
  } catch {
    return fresh;
  }
}

function saveProgress() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch {
    // private mode / storage full — the game still works, it just won't remember
  }
}

const progress = loadProgress();
setMuted(progress.muted);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { w: 0, h: 0, dpr: 1 };
const area = { x: 0, y: 0, w: 0, h: 0, tile: 0 }; // play area in CSS px
let buttons = []; // touch buttons: [{ name, x, y, r }]
let mode = 'desktop'; // 'desktop' | 'portrait' | 'landscape' (the last two = touch layouts)
const icons = { pause: null, mute: null }; // [x, y, w, h] rects of the pause / sound icons
const panel = { x: 0, y: 0, w: 0, h: 0, tile: 0 }; // where menus are drawn (whole screen on touch)
let rotateHint = null; // portrait: { x, y } of the "turn your phone" hint
let menu = []; // buttons of the screen on show, rebuilt every frame: [{ label, action, primary, x, y, w, h }]

// touch buttons only work while playing — on menus a tap goes to the menu buttons
const input = createInput(canvas, () => (playing() ? buttons : []));

const game = {
  index: 0,
  level: null,
  player: null,
  traps: null, // trap runtime state (fresh on every spawn)
  solid: null, // stone + trap cells
  state: 'title', // 'title' | 'play' | 'dead' | 'exit' | 'paused' | 'done'
  timer: 0,
  fadeIn: 0,
  deaths: 0,
  deathPop: 0,
  shake: 0,
  bits: [], // particles (tile units): death burst, debris, dust, sparkles
  time: 0,
  moved: false, // has the player pressed anything yet (hides the controls hint)
  quip: null, // { text, x, y, t } — death one-liner
  lastQuip: '',
  newBest: false,
};

function spawn() {
  const { start } = game.level;
  game.player = createPlayer(start.x + 0.15, start.y + 0.1);
  game.traps = createTraps(game.level); // dying resets every trap
  game.solid = makeSolid(game.level, game.traps);
}

function loadLevel(index, state = 'play') {
  game.index = index;
  game.level = parseLevel(LEVELS[index]);
  spawn();
  game.state = state;
  game.fadeIn = 1;
  game.levelDeaths = game.deaths; // deaths when this level started
  if (state === 'play') Track.levelStart(index + 1);
  game.quip = null;
  progress.level = index;
  progress.deaths = game.deaths;
  saveProgress();
}

// ---------------- effects ----------------

function burst(x, y, n, { colors, speed = 5, up = 4, size = 0.15, max = 0.6, g = 30, round = false, alpha = 1 }) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
    const sp = speed * (0.5 + Math.random() * 0.6);
    game.bits.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - up,
      s: size * (0.7 + Math.random() * 0.6),
      color: colors[i % colors.length],
      life: 0,
      max: max * (0.8 + Math.random() * 0.4),
      g,
      round,
      alpha,
    });
  }
}

const DUST = ['#e2c48c', '#c9a46a'];
const dust = (x, y, n = 5) => burst(x, y, n, { colors: DUST, speed: 2, up: 0.6, size: 0.16, max: 0.4, g: -2, round: true, alpha: 0.7 });
const sparkle = (x, y) => burst(x, y, 10, { colors: ['#ffd36e', '#fff3dc'], speed: 4, up: 1, size: 0.1, max: 0.5, g: 4 });

function onTrapEvent(e) {
  if (e.type === 'crumble') sfx.crumble();
  else if (e.type === 'debris') burst(e.x, e.y, 3, { colors: DUST, speed: 1.5, up: 0, size: 0.18, max: 0.7, g: 25 });
  else if (e.type === 'spikes') sfx.spikes();
  else if (e.type === 'crusherLand') {
    sfx.crusherLand();
    dust(e.x - 0.4, e.y, 4);
    dust(e.x + 0.4, e.y, 4);
  } else if (e.type === 'doorRun') {
    sfx.doorRun();
    sparkle(e.x, e.y);
  } else if (e.type === 'boulder') sfx.boulder();
  else if (e.type === 'reveal') {
    sfx.reveal();
    sparkle(e.x, e.y);
  }
}

// ---------------- death / exit ----------------

function die(cause) {
  const p = game.player;
  game.state = 'dead';
  game.timer = RESPAWN_DELAY;
  game.deaths++;
  game.deathPop = 1;
  game.shake = 1;
  progress.deaths = game.deaths;
  saveProgress();
  sfx.die();
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  burst(cx, cy, 14, { colors: [COLORS.shirt, COLORS.skin, COLORS.hat, COLORS.pants], speed: 7 });

  const lines = QUIPS[cause] ?? QUIPS.spikes;
  let text = lines[Math.floor(Math.random() * lines.length)];
  if (text === game.lastQuip) text = lines[(lines.indexOf(text) + 1) % lines.length];
  game.lastQuip = text;
  game.quip = { text, x: cx, y: Math.min(cy, game.level.rows - 1) - 1.3, t: QUIP_TIME };
}

function reachDoor() {
  game.state = 'exit';
  Track.levelEnd(game.index + 1, true, { deaths: game.deaths - game.levelDeaths });
  game.timer = EXIT_FADE;
  sfx.door();
}

function finishRun() {
  game.state = 'done';
  game.newBest = progress.best === null || game.deaths < progress.best;
  if (game.newBest) progress.best = game.deaths;
  progress.level = 0; // the next visit starts a new run
  progress.deaths = 0;
  saveProgress();
  sfx.victory();
  Track.send('game_complete', { deaths: game.deaths });
}

// ---------------- screens ----------------

function startRun(fromSaved) {
  game.deaths = fromSaved ? progress.deaths : 0;
  game.moved = false;
  loadLevel(fromSaved ? progress.level : 0);
}

function toTitle() {
  game.deaths = progress.deaths;
  loadLevel(progress.level, 'title');
}

function toggleMute() {
  setMuted(!isMuted());
  progress.muted = isMuted();
  saveProgress();
  sfx.click();
}

const playing = () => game.state === 'play' || game.state === 'dead' || game.state === 'exit';

function pause(silent = false) {
  if (!playing()) return;
  game.pausedFrom = game.state;
  game.state = 'paused';
  if (!silent) sfx.click();
}

// switching apps / tabs pauses the game (phones: a call, a notification...)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause(true);
});

const ACTIONS = {
  play: () => startRun(false),
  continue: () => startRun(true),
  newGame: () => startRun(false),
  resume: () => (game.state = game.pausedFrom ?? 'play'),
  restart: () => {
    spawn();
    game.state = 'play';
    game.fadeIn = 0.6;
  },
  menu: () => toTitle(),
  again: () => startRun(false),
};

function runAction(name) {
  sfx.click();
  ACTIONS[name]();
}

/** The buttons of the screen on show (title / pause / end). */
function menuItems() {
  if (game.state === 'title') {
    return progress.level > 0
      ? [
          { label: `Continue · Level ${progress.level + 1}`, action: 'continue', primary: true },
          { label: 'New Game', action: 'newGame' },
        ]
      : [{ label: 'Play', action: 'play', primary: true }];
  }
  if (game.state === 'paused') {
    return [
      { label: 'Resume', action: 'resume', primary: true },
      { label: 'Restart Level', action: 'restart' },
      { label: 'Main Menu', action: 'menu' },
    ];
  }
  if (game.state === 'done') {
    return [
      { label: 'Play Again', action: 'again', primary: true },
      { label: 'Main Menu', action: 'menu' },
    ];
  }
  return [];
}

// pad = extra forgiving margin for fingers
const inside = (b, x, y, pad = 0) => x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad;

// clicks / taps outside the touch buttons: icons and menu buttons
input.onTap = (x, y) => {
  const pad = mode === 'desktop' ? 0 : 8;
  if (inside(icons.mute, x, y, pad)) return toggleMute();
  if (playing() && inside(icons.pause, x, y, pad)) return pause();
  const b = menu.find((m) => inside(m, x, y));
  if (b) runAction(b.action);
};

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyM') toggleMute();
  else if (e.code === 'Escape' || e.code === 'KeyP') {
    if (playing()) pause();
    else if (game.state === 'paused') runAction('resume');
  } else if (e.code === 'Enter') {
    const primary = menuItems().find((m) => m.primary);
    if (primary) runAction(primary.action);
  }
});

// sound can only start after a user gesture
window.addEventListener('pointerdown', initAudio);
window.addEventListener('keydown', initAudio);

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
  mode = portraitControls ? 'portrait' : sideControls ? 'landscape' : 'desktop';
  const safe = safeInsets(); // notch / home bar

  // free region the play area must fit in
  let left = 0;
  let right = view.w;
  let maxH = view.h;
  let r = 0; // landscape button radius
  if (portraitControls) maxH = view.h * 0.62; // leave room for the controls below
  if (sideControls) {
    r = Math.min(view.h * 0.1, 52);
    left = safe.left + r * 4.4; // two buttons side by side + margins
    right = view.w - safe.right - r * 2.6; // one bigger jump button + margin
  }

  area.w = Math.min(right - left, maxH * aspect);
  area.tile = Math.floor(area.w / COLS);
  area.w = area.tile * COLS;
  area.h = area.tile * ROWS;
  area.x = Math.round(left + (right - left - area.w) / 2);
  // portrait: play area near the top (a slim band above it is kept for the HUD), controls below
  area.y = portraitControls ? Math.round(Math.max(view.h * 0.08, safe.top + 48)) : Math.round((view.h - area.h) / 2);

  // pause / sound icons: in the top wall on desktop; finger-sized and outside the level on touch
  if (portraitControls) {
    const s = 40;
    const y = area.y - s - 4;
    icons.pause = { x: view.w - safe.right - 8 - s, y, w: s, h: s };
    icons.mute = { x: icons.pause.x - s - 10, y, w: s, h: s };
  } else if (sideControls) {
    const s = Math.min(44, r * 1.1);
    const x = view.w - safe.right - r * 1.3 - s / 2; // above the jump button
    icons.pause = { x, y: safe.top + 10, w: s, h: s };
    icons.mute = { x, y: safe.top + 20 + s, w: s, h: s };
  } else {
    const t = area.tile;
    const s = Math.max(22, t * 0.8);
    const y = area.y + (t - s) / 2;
    icons.pause = { x: area.x + area.w - t * 0.15 - s, y, w: s, h: s };
    icons.mute = { x: icons.pause.x - s - t * 0.15, y, w: s, h: s };
  }

  // menus: inside the play area on desktop, the whole screen on touch (the play area can be tiny there)
  if (input.touchMode) {
    Object.assign(panel, { x: 0, y: 0, w: view.w, h: view.h, opaque: true });
    panel.tile = Math.floor(Math.min(view.w / 13, view.h / 11, 44));
  } else {
    Object.assign(panel, area, { opaque: false });
  }

  buttons = [];
  rotateHint = null;
  if (portraitControls) {
    const top = area.y + area.h;
    const zoneH = view.h - top - safe.bottom;
    const br = Math.min(zoneH * 0.28, view.w * 0.13);
    const cy = top + zoneH * 0.55;
    rotateHint = { x: view.w / 2, y: top + Math.min(zoneH * 0.14, 40) };
    buttons = [
      { name: 'left', x: view.w * 0.17, y: cy, r: br },
      { name: 'right', x: view.w * 0.17 + br * 2.4, y: cy, r: br },
      { name: 'jump', x: view.w * 0.82, y: cy, r: br * 1.1 },
    ];
  } else if (sideControls) {
    const cy = view.h - safe.bottom - r * 1.6;
    buttons = [
      { name: 'left', x: safe.left + r * 1.1, y: cy, r },
      { name: 'right', x: safe.left + r * 3.25, y: cy, r },
      { name: 'jump', x: view.w - safe.right - r * 1.3, y: cy, r: r * 1.1 },
    ];
  }
}

/** Safe-area insets (notch, rounded corners, home bar) in CSS px — read through a hidden probe element. */
let probe = null;
function safeInsets() {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(probe);
  }
  const cs = getComputedStyle(probe);
  const px = (v) => parseFloat(v) || 0;
  return { top: px(cs.paddingTop), right: px(cs.paddingRight), bottom: px(cs.paddingBottom), left: px(cs.paddingLeft) };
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
    b.vy += (b.g ?? 30) * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  game.bits = game.bits.filter((b) => b.life < b.max);
  if (game.quip) {
    game.quip.t -= dt;
    if (game.quip.t <= 0) game.quip = null;
  }

  if (game.state === 'title' || game.state === 'paused' || game.state === 'done') {
    // Space / Up / the jump button = the main button of the screen
    if (pendingJump) {
      const primary = menuItems().find((m) => m.primary);
      if (primary) runAction(primary.action);
    }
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
        finishRun();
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
    const fallSpeed = p.vy;
    stepPlayer(p, inp, STEP, game.solid, bump);
    pendingJump = false; // a press counts once
    acc -= STEP;
    if (p.justJumped) {
      sfx.jump();
      dust(p.x + p.w / 2, p.y + p.h, 4);
    }
    if (p.justLanded && fallSpeed > 6) {
      sfx.land();
      dust(p.x + p.w / 2, p.y + p.h, fallSpeed > 14 ? 6 : 3);
    }
    const trapHit = updateTraps(traps, p, STEP, game.solid);
    for (const e of traps.events) onTrapEvent(e);
    traps.events.length = 0;
    if (traps.shake) {
      game.shake = Math.max(game.shake, traps.shake);
      traps.shake = 0;
    }
    const d = doorCell(traps);
    if (trapHit) die(trapHit);
    else if (touchesSpike(lv, p)) die('spikes');
    else if (fellOut(lv, p)) die(traps.falls.some((f) => f.state !== 'idle') ? 'crumble' : 'pit');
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
  const t = area.tile;
  drawBackdrop(ctx, area);
  drawDoor(ctx, area, doorCell(game.traps), game.time);
  drawSpikes(ctx, area, lv.spikes);
  drawTiles(ctx, area, { rows: ROWS, cols: COLS, solid: lv.stone });
  drawTraps(ctx, area, game.traps, game.time, drawDoor);
  if (game.state !== 'dead') drawPlayer(ctx, area, game.player);
  drawBits(ctx, area, game.bits);

  // level-1 style hints: point at the door, and show the keys until the player moves
  if (lv.hint && playing()) {
    const d = doorCell(game.traps);
    drawPointer(ctx, area, area.x + (d.c + 0.5) * t, area.y + (d.r - 0.75) * t, lv.hint, game.time);
  }
  if (game.index === 0 && !game.moved && !input.touchMode && playing()) {
    drawCaption(ctx, area, area.x + (lv.start.x + 3.2) * t, area.y + (lv.start.y - 1.2) * t, '← → to run   ·   Space to jump');
  }
  if (game.quip) {
    drawQuip(ctx, area, area.x + game.quip.x * t, area.y + game.quip.y * t, game.quip.text, game.quip.t / 0.35);
  }

  if (game.state !== 'title') {
    const inset = mode === 'desktop' ? area.x + area.w - icons.mute.x + t * 0.25 : undefined;
    drawHud(ctx, area, { level: game.index + 1, name: lv.name, deaths: game.deaths, deathPop: game.deathPop, inset });
  }

  if (game.state === 'exit') drawFade(ctx, area, 1 - game.timer / EXIT_FADE);
  drawFade(ctx, area, game.fadeIn);

  // controls zone (portrait): nudge toward landscape, where the level is much bigger
  if (rotateHint && playing()) drawCaption(ctx, area, rotateHint.x, rotateHint.y, '↻ Turn your phone sideways for a bigger view', 0.7);

  menu = layoutMenu(panel, menuItems(), game.state === 'paused' ? 0.42 : 0.56);
  const keysHelp = mode === 'desktop' ? '← → run  ·  Space jump  ·  Esc pause  ·  M sound' : mode === 'portrait' ? '↻ Turn your phone sideways for a bigger view' : '';
  if (game.state === 'title') {
    const sub = progress.best === null ? 'Nothing here is what it seems.' : `Best clear: ${deathsText(progress.best)}`;
    drawPanel(ctx, panel, { title: 'TRAP TEMPLE', titleSize: 1.7, titleColor: '#ffd36e', titleY: 0.26, sub, buttons: menu, footer: keysHelp, time: game.time });
  } else if (game.state === 'paused') {
    drawPanel(ctx, panel, { title: 'Paused', titleY: 0.24, buttons: menu, footer: keysHelp });
  } else if (game.state === 'done') {
    const sub = [`Deaths: ${game.deaths}`, game.newBest ? 'New best!' : `Best: ${deathsText(progress.best)}`];
    drawPanel(ctx, panel, { title: 'Temple Cleared!', titleColor: '#ffd36e', titleY: 0.22, subY: 0.36, sub, buttons: menu, time: game.time });
  }
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); // UI below does not shake
  drawIcons(ctx, icons, { muted: isMuted(), showPause: playing() });
  if (playing()) drawButtons(ctx, buttons, { left: input.left, right: input.right, jump: input.jump });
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
game.deaths = progress.deaths;
loadLevel(progress.level, 'title');
resize();
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  window.__tt = {
    game,
    input,
    area,
    panel,
    icons,
    get mode() {
      return mode;
    },
    get buttons() {
      return buttons;
    },
    progress,
    resize,
    loadLevel,
    get menu() {
      return menu;
    },
  };
}
