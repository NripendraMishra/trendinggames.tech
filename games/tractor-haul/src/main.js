import './style.css';
import { createGame, stepGame, delivered, groundYAt, STEP, CHUNK_LIFE } from './physics.js';
import { LEVELS } from './levels.js';
import { createInput } from './input.js';
import { drawSky, worldTransform, drawGround, drawFlag, drawBodies } from './render.js';
import { createFx, spawnCrack, updateFx, clearFx, shakeOffset, drawFx, drawPops } from './fx.js';
import { UI, unit, drawPanel, layoutButtons, buttonsTop, layoutLevels, drawLevels, layoutIcons, drawIcons, drawHud, drawHint } from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const SAVE_KEY = 'tractorHaul.progress.v1';
const RESULT_DELAY = 1.2; // seconds between the run ending and the result screen
const N = LEVELS.length;

// ---------- saved progress: stars + best time per level, last level played, mute ----------
function loadProgress() {
  const fresh = { stars: Array(N).fill(0), best: Array(N).fill(null), last: 0, muted: false };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!s || typeof s !== 'object') return fresh;
    const arr = (a, ok) => fresh.stars.map((_, i) => (Array.isArray(a) && ok(a[i]) ? a[i] : null));
    return {
      stars: arr(s.stars, (v) => Number.isInteger(v * 2) && v >= 0 && v <= 3).map((v) => v ?? 0),
      best: arr(s.best, (v) => typeof v === 'number' && v > 0),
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
/** Levels open to play: the first one, plus every level after one with at least 1 star. */
function unlockedCount() {
  let n = 1;
  while (n < N && progress.stars[n - 1] > 0) n++;
  return n;
}
const totalStars = () => progress.stars.reduce((a, b) => a + b, 0);

// ---------- state ----------
const ui = { w: 0, h: 0, dpr: 1 };
const cam = { x: 0, y: 2, ppm: 40, w: 0, h: 0 };
const fx = createFx();
let state = 'title'; // title | select | play | paused | result
let levelIndex = progress.last;
let game;
let endReal = 0; // real seconds since the run ended
let result = null; // { stars, newBest } of the finished run
let hover = null;
let sel = 0; // keyboard selection on the level grid
let realTime = 0;

function loadLevel(i) {
  levelIndex = Math.max(0, Math.min(N - 1, i));
  game = createGame(levelIndex);
  const p = game.tractor.chassis.getPosition();
  cam.x = p.x + 2;
  cam.y = p.y + 1.5;
  endReal = 0;
  result = null;
  clearFx(fx);
}
loadLevel(levelIndex);

function startLevel(i) {
  loadLevel(i);
  progress.last = levelIndex;
  saveProgress();
  state = 'play';
}

/** Called once when a run ends: store stars and best time. */
function recordResult() {
  const i = levelIndex;
  const stars = game.status === 'won' ? game.stars : 0;
  let newBest = false;
  if (game.status === 'won' && delivered(game) === game.cargo.length) {
    newBest = progress.best[i] == null || game.endAt < progress.best[i];
    if (newBest) progress.best[i] = +game.endAt.toFixed(2);
  }
  const moreStars = stars > progress.stars[i];
  if (moreStars) progress.stars[i] = stars;
  saveProgress();
  result = { stars, newBest, moreStars };
}

const ACTIONS = {
  play: () => startLevel(continueLevel()),
  levels: () => {
    state = 'select';
    sel = Math.min(levelIndex, unlockedCount() - 1);
  },
  title: () => (state = 'title'),
  level: (i) => i < unlockedCount() && startLevel(i),
  resume: () => (state = 'play'),
  restart: () => startLevel(levelIndex),
  next: () => (levelIndex + 1 < N ? startLevel(levelIndex + 1) : ACTIONS.levels()),
  mute: () => {
    progress.muted = !progress.muted;
    saveProgress();
  },
  pause: () => state === 'play' && (state = 'paused'),
};
const run = (b) => b && ACTIONS[b.action](b.arg);

/** "Play" goes to the furthest open level, or the last one played if that is further along. */
const continueLevel = () => Math.min(unlockedCount() - 1, Math.max(progress.last, unlockedCount() - 1));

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
      title: 'Tractor Haul',
      dim: 'rgba(28,18,10,0.5)', // keep the tractor visible behind the title
      titleColor: UI.gold,
      titleSize: 3.2,
      time: realTime,
      sub: 'Deliver the pumpkins. Don’t drop them!',
      buttons: [
          { label: n > 0 ? `Play · Level ${n + 1}` : 'Play', action: 'play', primary: true },
          { label: 'Levels', action: 'levels' },
        ],
      footer: `★ ${totalStars()} / ${N * 3}   ·   → / D: gas   ← / A: brake   Esc: pause`,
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
    const left = delivered(game);
    if (game.status === 'won') {
      const all = left === game.cargo.length;
      const inPar = game.endAt <= L.par;
      const tip =
        result.stars >= 3
          ? result.newBest
            ? 'New best time!'
            : 'Perfect delivery!'
          : all
            ? `Beat ${L.par} s for ★★★`
            : inPar
              ? 'Deliver every pumpkin, none cracked, for ★★★'
              : `Every pumpkin, within ${L.par} s, for ★★★`;
      const last = levelIndex + 1 >= N;
      return {
        title: 'Delivered!',
        titleColor: UI.gold,
        stars: result.stars,
        sub: [`${left} of ${game.cargo.length} pumpkins  ·  ${game.endAt.toFixed(1)} s (par ${L.par} s)`, tip],
        buttons: [
            { label: last ? 'All Levels' : 'Next Level', action: 'next', primary: true },
            { label: 'Retry', action: 'restart' },
            { label: 'Levels', action: 'levels' },
          ],
      };
    }
    const crashed = game.status === 'crashed';
    return {
      title: crashed ? 'Crashed!' : 'Too many lost!',
      titleColor: UI.red,
      sub: crashed
        ? ['The tractor flipped over.', 'Ease off the gas on steep hills.']
        : [`You need at least ${L.need} whole pumpkins.`, 'Hard bumps and jumps crack them: slow down!'],
      buttons: [
          { label: 'Try Again', action: 'restart', primary: true },
          { label: 'Levels', action: 'levels' },
        ],
    };
  }
  return null;
}

const levelGrid = () => layoutLevels(ui, N);
const icons = () => layoutIcons(ui);
const inside = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

/** Everything clickable on the current screen. */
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

// ---------- input ----------
const input = createInput(canvas, (code) => {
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
  if (state === 'select') {
    const cols = levelGrid().cols;
    const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[code];
    if (move) sel = Math.max(0, Math.min(unlockedCount() - 1, sel + move));
  }
  // level skipping for testing
  if (import.meta.env.DEV && code === 'BracketRight') startLevel((levelIndex + 1) % N);
  if (import.meta.env.DEV && code === 'BracketLeft') startLevel((levelIndex + N - 1) % N);
});
input.onTap = (x, y) => run(targets().find((b) => inside(b, x, y)));
input.onHover = (x, y) => {
  hover = targets().find((b) => inside(b, x, y)) ?? null;
  canvas.style.cursor = hover ? 'pointer' : 'default';
};

function resize() {
  ui.dpr = Math.min(devicePixelRatio || 1, 2);
  ui.w = innerWidth;
  ui.h = innerHeight;
  cam.w = canvas.width = Math.round(ui.w * ui.dpr);
  cam.h = canvas.height = Math.round(ui.h * ui.dpr);
  // about 14 m of world visible vertically, at least 18 m horizontally
  cam.ppm = Math.min(cam.h / 14, cam.w / 18);
}
addEventListener('resize', resize);
resize();

// ---------- loop ----------
let acc = 0;
let last = performance.now();
const IDLE = { gas: false, brake: false };

function update(dt) {
  realTime += dt;
  if (state === 'paused' || state === 'select') return; // world frozen behind the menu
  acc += dt;
  while (acc >= STEP) {
    stepGame(game, state === 'play' ? input : IDLE);
    acc -= STEP;
  }
  for (const e of game.events) if (e.type === 'crack') spawnCrack(fx, e.x, e.y, e.vx, e.vy);
  game.events.length = 0; // sound hooks in here later
  updateFx(fx, dt);
  if (game.status !== 'drive') {
    if (!result) recordResult();
    endReal += dt;
    if (state === 'play' && endReal >= RESULT_DELAY) state = 'result';
  }

  // camera: follow the tractor, look a bit ahead in the driving direction
  const c = game.tractor.chassis;
  const p = c.getPosition();
  const vx = c.getLinearVelocity().x;
  const k = 1 - Math.exp(-dt * 4);
  cam.x += (p.x + 1.5 + Math.max(-2, Math.min(4, vx * 0.3)) - cam.x) * k;
  cam.y += (p.y + 1.5 - cam.y) * k;
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); // the UI pass below leaves a dpr scale behind
  drawSky(ctx, cam.w, cam.h);
  const sh = shakeOffset(fx);
  const view = { ...cam, x: cam.x + sh.x, y: cam.y + sh.y };
  worldTransform(ctx, view);
  drawGround(ctx, view, game.pts);
  drawFlag(ctx, game.finishX, groundYAt(game.pts, game.finishX));
  drawBodies(ctx, game.world, cam.ppm, game.clock, CHUNK_LIFE);
  drawFx(ctx, fx);

  ctx.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
  const L = game.level;
  if (state === 'play' || state === 'paused' || state === 'result') {
    drawHud(ctx, ui, {
      level: levelIndex + 1,
      name: L.name,
      left: delivered(game),
      total: game.cargo.length,
      need: L.need,
      progress: Math.max(0, Math.min(1, (game.tractor.chassis.getPosition().x - 4) / (game.finishX - 4))),
      time: game.status === 'drive' ? game.time : game.endAt,
      par: L.par,
      icons: hudIcons(),
    });
    const toScreen = (x, y) => ({
      x: ((x - view.x) * view.ppm + view.w / 2) / ui.dpr,
      y: (view.h / 2 - (y - view.y) * view.ppm) / ui.dpr,
    });
    drawPops(ctx, fx, toScreen, unit(ui));
  }
  if (state === 'play' && levelIndex === 0 && !game.started) drawHint(ctx, ui, 'Hold → or D to drive. Hard bumps crack pumpkins!', 1);
  if (state === 'select') {
    drawLevels(ctx, ui, levelGrid(), {
      stars: progress.stars,
      unlocked: unlockedCount(),
      totalStars: totalStars(),
      maxStars: N * 3,
      hover,
      sel,
    });
  } else {
    const s = screen();
    if (s) drawPanel(ctx, ui, { ...s, hover });
  }
  drawIcons(ctx, icons(), { muted: progress.muted, showPause: state === 'play' });
}

// HUD pumpkins: whole ones first, then lost ones in the order they went; a just-lost one flashes
function hudIcons() {
  const ok = game.cargo.filter((p) => !p.lost);
  const gone = game.cargo.filter((p) => p.lost).sort((a, b) => a.lostAt - b.lostAt);
  return [
    ...ok.map(() => ({ state: 'ok', flash: 0 })),
    ...gone.map((p) => ({ state: p.cracked ? 'cracked' : 'lost', flash: Math.max(0, 1 - (game.time - p.lostAt) / 0.7) })),
  ];
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); // clamp: no physics catch-up storm after a hidden tab
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  window.__th = {
    get game() {
      return game;
    },
    get state() {
      return state;
    },
    input,
    progress,
    targets,
    run,
    startLevel,
    ui,
    unit: () => unit(ui),
  };
}
