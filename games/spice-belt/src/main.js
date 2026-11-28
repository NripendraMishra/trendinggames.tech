import './style.css';
import { createGame, stepGame, flipSwitch, botMove, waiting, starsFor, MAX_MISS, STEP } from './sim.js';
import { LEVELS } from './levels.js';
import { boardView, toBoard, screenUp, drawFloor, drawBelts, drawSwitches, drawSources, drawBoxes, drawJars } from './render.js';
import { createFx, clearFx, spawnBreak, spawnGood, spawnConfetti, shakeOffset, updateFx, drawFx } from './fx.js';
import { setMuted, setHum, sfx } from './sound.js';
import * as Track from './track.js';
import { UI, unit, drawPanel, layoutButtons, buttonsTop, layoutLevels, drawLevels, layoutIcons, drawIcons, drawHint, drawHud, hudLayout } from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const SAVE_KEY = 'spiceBelt.progress.v1';
const RESULT_DELAY = 0.9; // seconds between the run ending and the result screen
const N = LEVELS.length;

// ---------- saved progress: stars per level, last level played, mute ----------
function loadProgress() {
  const fresh = { stars: Array(N).fill(0), last: 0, muted: false };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!s || typeof s !== 'object') return fresh;
    return {
      stars: fresh.stars.map((_, i) => (Array.isArray(s.stars) && Number.isInteger(s.stars[i]) && s.stars[i] >= 0 && s.stars[i] <= 3 ? s.stars[i] : 0)),
      last: Number.isInteger(s.last) && s.last >= 0 && s.last < N ? s.last : 0,
      muted: s.muted === true,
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
/** Levels open to play: the first one, plus every level after one with at least 1 star. */
function unlockedCount() {
  let n = 1;
  while (n < N && progress.stars[n - 1] > 0) n++;
  return n;
}
const totalStars = () => progress.stars.reduce((a, b) => a + b, 0);
/** "Play" goes to the furthest open level, or the last one played if that is further along. */
const continueLevel = () => Math.min(unlockedCount() - 1, Math.max(progress.last, unlockedCount() - 1));

// ---------- state ----------
const ui = { w: 0, h: 0, dpr: 1 };
const fx = createFx();
const touchMode = window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
let state = 'title'; // title | select | play | paused | result
let levelIndex = continueLevel();
let game;
let view = { T: 40, ox: 0, oy: 0 };
let demo = true; // the bot plays behind the title screen
let endReal = 0; // real seconds since the run ended
let result = null; // { win, stars, moreStars }
let hover = null; // button under the mouse
let hoverCell = null; // switch under the mouse
let sel = 0; // keyboard selection on the level grid
let realTime = 0;
let flipped = false; // the player has turned a switch this run (hides the first-level hint)
let missAt = -9; // real time of the last broken jar (HUD flash)
let streak = 0; // jars in a row into the right box (the plop rises in pitch)

function loadLevel(i, asDemo = false) {
  levelIndex = Math.max(0, Math.min(N - 1, i));
  game = createGame(LEVELS[levelIndex]);
  demo = asDemo;
  clearFx(fx);
  endReal = 0;
  result = null;
  flipped = false;
  streak = 0;
}
loadLevel(levelIndex, true);

function startLevel(i) {
  loadLevel(i);
  Track.levelStart(levelIndex + 1);
  progress.last = levelIndex;
  saveProgress();
  state = 'play';
}

/** Called once when a run ends: store stars. */
function recordResult() {
  const win = game.over === 'win';
  const stars = win ? starsFor(game.bad) : 0;
  Track.levelEnd(levelIndex + 1, win, win ? { stars } : { reason: game.over });
  const moreStars = stars > progress.stars[levelIndex];
  if (moreStars) progress.stars[levelIndex] = stars;
  saveProgress();
  result = { win, stars, moreStars };
}

const ACTIONS = {
  play: () => startLevel(continueLevel()),
  levels: () => {
    state = 'select';
    sel = Math.min(levelIndex, unlockedCount() - 1);
  },
  title: () => {
    state = 'title';
    loadLevel(continueLevel(), true);
  },
  level: (i) => i < unlockedCount() && startLevel(i),
  resume: () => (state = 'play'),
  restart: () => startLevel(levelIndex),
  next: () => (levelIndex + 1 < N ? startLevel(levelIndex + 1) : ACTIONS.levels()),
  mute: () => {
    progress.muted = !progress.muted;
    setMuted(progress.muted);
    saveProgress();
  },
  pause: () => state === 'play' && (state = 'paused'),
};
const run = (b) => {
  if (!b) return;
  sfx.click();
  ACTIONS[b.action](b.arg);
};

// switching apps / tabs pauses the game
document.addEventListener('visibilitychange', () => {
  if (document.hidden) ACTIONS.pause();
});

// ---------- screens ----------
/** The panel on show, with its buttons placed under the title / stars / text. */
function screen() {
  const s = rawScreen();
  if (s) s.buttons = layoutButtons(ui, s.buttons, buttonsTop(ui, s));
  return s;
}
function rawScreen() {
  const L = game.level;
  if (state === 'title') {
    const n = continueLevel();
    return {
      title: 'Spice Belt',
      dim: 'rgba(28,18,10,0.55)', // the demo belt keeps running behind the title
      titleColor: UI.gold,
      titleSize: 3.2,
      time: realTime,
      sub: 'Flip the switches. Send every jar to its box!',
      buttons: [
        { label: n > 0 ? `Play · Level ${n + 1}` : 'Play', action: 'play', primary: true },
        { label: 'Levels', action: 'levels' },
      ],
      footer: touchMode
        ? `★ ${totalStars()} / ${N * 3}   ·   Tap a switch to turn it`
        : `★ ${totalStars()} / ${N * 3}   ·   Click a switch or press its number   ·   Esc: pause`,
    };
  }
  if (state === 'paused') {
    return {
      title: 'Paused',
      sub: `Level ${levelIndex + 1}: ${L.name}`,
      buttons: [
        { label: 'Resume', action: 'resume', primary: true },
        { label: 'Restart Level', action: 'restart' },
        { label: 'Levels', action: 'levels' },
        { label: 'Main Menu', action: 'title' },
      ],
    };
  }
  if (state === 'result') {
    if (result.win) {
      const tip =
        result.stars >= 3
          ? 'Perfect sorting!'
          : game.bad === 1
            ? '1 jar broke. Break none for ★★★'
            : `${game.bad} jars broke. Break none for ★★★`;
      const last = levelIndex + 1 >= N;
      return {
        title: result.stars >= 3 ? 'Perfect!' : 'Level done!',
        titleColor: UI.gold,
        stars: result.stars,
        sub: [`${game.good} of ${game.total} jars sorted`, tip],
        buttons: [
          { label: last ? 'All Levels' : 'Next Level', action: 'next', primary: true },
          { label: 'Retry', action: 'restart' },
          { label: 'Levels', action: 'levels' },
        ],
      };
    }
    return {
      title: 'Too many broken!',
      titleColor: UI.red,
      sub: [`${game.bad} jars broke. You can break ${MAX_MISS} at most.`, 'Watch the next jars and turn switches early.'],
      buttons: [
        { label: 'Try Again', action: 'restart', primary: true },
        { label: 'Levels', action: 'levels' },
      ],
    };
  }
  return null;
}

const levelGrid = () => layoutLevels(ui, N);
const icons = () => layoutIcons(ui, { top: safe.top, right: safe.right });
const inside = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

/** Everything clickable on the current screen (apart from the switches). */
function targets() {
  const ic = icons();
  const list = [ic.mute];
  if (state === 'play') list.push(ic.pause);
  if (state === 'select') {
    const g = levelGrid();
    list.push(...g.tiles.filter((t) => t.arg < unlockedCount()), g.back);
  } else list.push(...(screen()?.buttons ?? []));
  return list;
}

/**
 * The switch nearest a point, if the player may turn it now. The touch area is a circle a bit
 * bigger than the tile (fingers are not precise), shared fairly when two switches sit side by side.
 */
const REACH = 0.8; // tiles from the switch centre
function switchAt(x, y) {
  if (state !== 'play' || game.over) return null;
  const p = toBoard(view, x, y);
  let best = null;
  let bestD = REACH;
  for (const sw of game.board.switches) {
    const d = Math.hypot(p.x - (sw.c + 0.5), p.y - (sw.r + 0.5));
    if (d < bestD) {
      best = sw;
      bestD = d;
    }
  }
  return best;
}

function turn(sw) {
  if (sw && flipSwitch(game, sw)) {
    flipped = true;
    sfx.flip();
  }
}

// ---------- input ----------
canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // long press on Android
canvas.addEventListener('pointerdown', (e) => {
  const b = targets().find((t) => inside(t, e.clientX, e.clientY));
  if (b) return run(b);
  turn(switchAt(e.clientX, e.clientY));
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  hover = targets().find((b) => inside(b, e.clientX, e.clientY)) ?? null;
  const sw = hover ? null : switchAt(e.clientX, e.clientY);
  hoverCell = sw ? [sw.c, sw.r] : null;
  canvas.style.cursor = hover || sw ? 'pointer' : 'default';
});
addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  const code = e.code;
  if (code === 'KeyM') return ACTIONS.mute();
  if (code === 'Escape' || code === 'KeyP') {
    if (state === 'play') return ACTIONS.pause();
    if (state === 'paused') return ACTIONS.resume();
    if (state === 'select') return ACTIONS.title();
    return;
  }
  if (code === 'KeyR' && (state === 'play' || state === 'paused' || state === 'result')) return ACTIONS.restart();
  if (code === 'Enter' || code === 'Space') {
    if (state === 'select') return ACTIONS.level(sel);
    if (state === 'play') return;
    return run(screen()?.buttons.find((b) => b.primary));
  }
  const n = /^(Digit|Numpad)([1-9])$/.exec(code);
  if (n && state === 'play') return turn(game.board.switches[+n[2] - 1]);
  if (state === 'select') {
    const cols = levelGrid().cols;
    const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[code];
    if (move) sel = Math.max(0, Math.min(unlockedCount() - 1, sel + move));
  }
  // level skipping for testing
  if (import.meta.env.DEV && code === 'BracketRight') startLevel((levelIndex + 1) % N);
  if (import.meta.env.DEV && code === 'BracketLeft') startLevel((levelIndex + N - 1) % N);
});

// ---------- layout ----------
/** Safe-area insets (notch, rounded corners, home bar) in CSS px — read through a hidden probe element. */
let safe = { top: 0, right: 0, bottom: 0, left: 0 };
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
function resize() {
  ui.dpr = Math.min(2, window.devicePixelRatio || 1);
  ui.w = window.innerWidth;
  ui.h = window.innerHeight;
  canvas.width = Math.round(ui.w * ui.dpr);
  canvas.height = Math.round(ui.h * ui.dpr);
  safe = safeInsets();
}
addEventListener('resize', resize);
resize();

// ---------- loop ----------
let acc = 0;
let last = performance.now();

function update(dt) {
  realTime += dt;
  if (state === 'paused' || state === 'select') return; // belt frozen behind the menu
  acc += dt;
  while (acc >= STEP) {
    if (demo) botMove(game);
    stepGame(game);
    handleEvents();
    acc -= STEP;
  }
  updateFx(fx, dt);
  if (game.over) {
    if (demo) {
      // the title demo just loops
      if ((endReal += dt) > 1.5) loadLevel(levelIndex, true);
      return;
    }
    if (!result) recordResult();
    endReal += dt;
    if (state === 'play' && endReal >= RESULT_DELAY) state = 'result';
  }
}

function handleEvents() {
  for (const ev of game.events) {
    if (ev.type === 'good') {
      spawnGood(fx, ev.x, ev.y, ev.color);
      streak++;
      if (!demo) sfx.good(streak);
    } else if (ev.type === 'bad') {
      spawnBreak(fx, ev.x, ev.y, ev.color);
      missAt = realTime;
      streak = 0;
      if (!demo) sfx.bad();
    } else if (demo) continue;
    else if (ev.type === 'drop') sfx.drop();
    else if (ev.type === 'auto') sfx.auto();
    else if (ev.type === 'win') {
      sfx.win();
      const { cols, rows } = game.board;
      const up = screenUp(view);
      const down = { x: -up.x, y: -up.y };
      // two bursts from the lower part of the board as seen on screen
      for (const side of [-0.2, 0.2]) {
        const r = { x: -up.y, y: up.x }; // screen-right in the board frame
        spawnConfetti(fx, cols / 2 + down.x * cols * 0.25 + r.x * cols * side * 2, rows / 2 + down.y * rows * 0.25 + r.y * rows * side * 2, down);
      }
    } else if (ev.type === 'fail') sfx.fail();
  }
  game.events.length = 0;
}

const hintOn = () => state === 'play' && levelIndex === 0 && !flipped && waiting(game) + game.jars.length > 0;

function draw() {
  ctx.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
  const playing = state === 'play' || state === 'paused' || state === 'result';
  const top = playing ? hudLayout(ui, safe).bottom : safe.top + unit(ui);
  const hint = hintOn();
  const hintRoom = hint ? unit(ui) * 3.4 : 0; // keep the first-level hint clear of the boxes
  view = boardView(game.board, { x: safe.left, y: top, w: ui.w - safe.left - safe.right, h: ui.h - safe.bottom - top - hintRoom });
  const sh = shakeOffset(fx);
  const board = { ...view, ox: view.ox + sh.x * view.T, oy: view.oy + sh.y * view.T }; // shaken copy for drawing

  drawFloor(ctx, ui.w, ui.h);
  ctx.save();
  ctx.translate(view.cx, view.cy);
  ctx.rotate(view.rot);
  drawBelts(ctx, board, game.board, game.travel);
  drawSources(ctx, board, game.board, game);
  drawBoxes(ctx, board, game.board, game.time);
  drawJars(ctx, board, game, 'ground');
  drawBelts(ctx, board, game.board, game.travel, 'bridge');
  drawJars(ctx, board, game, 'bridge');
  drawSwitches(ctx, board, game.board, state === 'play' ? hoverCell : null, game.time, !touchMode);
  drawFx(ctx, board, fx);
  ctx.restore();

  if (playing) {
    drawHud(
      ctx,
      ui,
      {
        level: levelIndex + 1,
        name: game.level.name,
        done: game.good + game.bad,
        total: game.total,
        bad: game.bad,
        maxMiss: MAX_MISS,
        next: game.drops.length === 1 ? game.drops[0].queue.filter(Boolean).slice(0, 4) : [],
        missFlash: Math.max(0, 1 - (realTime - missAt) / 0.5),
      },
      safe,
    );
  }
  if (hint) {
    const how = touchMode ? 'Tap a switch to turn it.' : 'Click a switch (or press 1) to turn it.';
    drawHint(ctx, ui, `${how} Send each jar to the box of its colour!`, Math.min(1, game.time * 2), ui.h - safe.bottom - unit(ui) * 2);
  }
  if (state === 'select') {
    drawLevels(ctx, ui, levelGrid(), { stars: progress.stars, unlocked: unlockedCount(), totalStars: totalStars(), maxStars: N * 3, hover, sel });
  } else {
    const s = screen();
    if (s) drawPanel(ctx, ui, { ...s, hover });
  }
  drawIcons(ctx, icons(), { muted: progress.muted, showPause: state === 'play' });
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  update(dt);
  setHum(game.speed, state === 'play' && !game.over);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// for testing from the console / scripts
if (import.meta.env.DEV) {
  window.__sb = {
    get game() {
      return game;
    },
    get state() {
      return state;
    },
    get view() {
      return view;
    },
    progress,
    targets,
    run,
    startLevel,
    botMove,
    ui,
  };
}
