import './style.css';
import { createGame, stepGame, delivered, STEP, CHUNK_LIFE } from './physics.js';
import { LEVELS } from './levels.js';
import { createInput } from './input.js';
import { worldTransform, drawBackdrop, drawGround, drawStartPatch, drawFinish, drawBridges, drawVehicle } from './render.js';
import { touchingGround } from './vehicle.js';
import { setMuted, setHeld, setEngine, sfx } from './sound.js';
import { createFx, spawnCrack, spawnConfetti, spawnPuff, updateFx, clearFx, shakeOffset, drawFx, drawPops, drawPuffs } from './fx.js';
import { UI, unit, drawPanel, layoutButtons, buttonsTop, layoutLevels, drawLevels, layoutIcons, drawIcons, drawHud, drawHint, layoutPedals, drawPedals } from './ui.js';
import { COL, TXT, HORROR } from './theme.js';
import * as Night from './horror.js';
import * as NightScare from './horror-scare.js';
import * as Track from './track.js';
import { moreGamesButton, openMoreGames } from './more-games.js';
import * as Portal from './portal.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const SAVE_KEY = TXT.saveKey;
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
setMuted(progress.muted);
/** Levels open to play: the first one, plus every level after one with at least 1 star. */
function unlockedCount() {
  let n = 1;
  while (n < N && progress.stars[n - 1] > 0) n++;
  return n;
}
const totalStars = () => progress.stars.reduce((a, b) => a + b, 0);

// ---------- state ----------
const ui = { w: 0, h: 0, dpr: 1 };
const cam = { x: 0, y: 2, ppm: 40, w: 0, h: 0, zoom: 1 };
const fx = createFx();
let state = 'title'; // title | select | play | paused | result
let levelIndex = progress.last;
let game;
let endReal = 0; // real seconds since the run ended
let result = null; // { stars, newBest } of the finished run
let hover = null;
let sel = 0; // keyboard selection on the level grid
let realTime = 0;
let held = false; // the portal stopped the game (an ad is on)

function loadLevel(i) {
  levelIndex = Math.max(0, Math.min(N - 1, i));
  game = createGame(levelIndex);
  const p = game.tractor.chassis.getPosition();
  cam.x = p.x + 2;
  cam.y = p.y + 1.5;
  cam.zoom = 1;
  endReal = 0;
  result = null;
  clearFx(fx);
}
loadLevel(levelIndex);

function startLevel(i) {
  loadLevel(i);
  Track.levelStart(levelIndex + 1);
  Portal.gameStart();
  progress.last = levelIndex;
  saveProgress();
  state = 'play';
}

/** Called once when a run ends: store stars and best time. */
function recordResult() {
  const i = levelIndex;
  const stars = game.status === 'won' ? game.stars : 0;
  Track.levelEnd(i + 1, game.status === 'won', game.status === 'won' ? { stars } : { reason: game.status });
  Portal.runEnded(game.status === 'won');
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
  restart: () => (state === 'result' ? Portal.adBreak(() => startLevel(levelIndex)) : startLevel(levelIndex)),
  next: () => Portal.adBreak(() => (levelIndex + 1 < N ? startLevel(levelIndex + 1) : ACTIONS.levels())),
  mute: () => {
    progress.muted = !progress.muted;
    setMuted(progress.muted);
    saveProgress();
  },
  pause: () => state === 'play' && (state = 'paused'),
  more: openMoreGames,
};
const run = (b) => {
  if (!b) return;
  sfx.click();
  ACTIONS[b.action](b.arg);
};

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
      title: TXT.title,
      dim: `rgba(${COL.shadeRgb},0.5)`, // keep the tractor visible behind the title
      titleColor: UI.gold,
      titleSize: 3.2,
      time: realTime,
      sub: TXT.tagline,
      buttons: [
          { label: n > 0 ? `Play · Level ${n + 1}` : 'Play', action: 'play', primary: true },
          { label: 'Levels', action: 'levels' },
          ...moreGamesButton,
        ],
      footer: input.touchMode
        ? `★ ${totalStars()} / ${N * 3}${portrait() && !Portal.GAMEPIX ? '   ·   Turn your phone sideways for a wider view' : ''}`
        : `★ ${totalStars()} / ${N * 3}   ·   → / D: gas   ← / A: brake   Esc: pause`,
    };
  }
  if (state === 'paused') {
    return {
      title: TXT.paused,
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
        title: TXT.won,
        titleColor: UI.gold,
        stars: result.stars,
        sub: [`${left} of ${game.cargo.length} pumpkins  ·  ${game.endAt.toFixed(1)} s (par ${L.par} s)`, tip],
        buttons: [
            { label: last ? 'All Levels' : 'Next Level', action: 'next', primary: true },
            { label: 'Retry', action: 'restart' },
            { label: 'Levels', action: 'levels' },
            ...moreGamesButton,
          ],
      };
    }
    const crashed = game.status === 'crashed';
    return {
      title: crashed ? TXT.crashed : TXT.spilled,
      titleColor: UI.red,
      sub: crashed
        ? TXT.crashSub
        : [`${TXT.needA}${L.need}${TXT.needB}`, TXT.spillTip],
      buttons: [
          { label: 'Try Again', action: 'restart', primary: true },
          { label: 'Levels', action: 'levels' },
          ...moreGamesButton,
        ],
    };
  }
  return null;
}

const levelGrid = () => layoutLevels(ui, N);
const icons = () => layoutIcons(ui, { top: safe.top, right: safe.right });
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
  if (held) return;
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
input.onTap = (x, y) => !held && run(targets().find((b) => inside(b, x, y)));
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
  // about 14 m of world visible vertically, at least 18 m horizontally (12 m on a phone held upright)
  cam.ppm = Math.min(cam.h / 14, cam.w / (portrait() ? 12 : 18));
  safe = safeInsets();
}

const portrait = () => ui.h > ui.w * 1.1;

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
  for (const e of game.events) {
    if (e.type === 'crack') {
      spawnCrack(fx, e.x, e.y, e.vx, e.vy);
      sfx.crack();
    } else if (e.type === 'lost') sfx.thud();
    else if (e.type === 'won') {
      sfx.win();
      spawnConfetti(fx, game.finishX + 0.8, groundAt(game.finishX) + 2.8);
    } else if (e.type === 'crashed' || e.type === 'spilled') sfx.fail();
  }
  game.events.length = 0;
  exhaustAndDust(dt);
  updateFx(fx, dt);
  if (game.status !== 'drive') {
    if (!result) recordResult();
    endReal += dt;
    if (state === 'play' && endReal >= RESULT_DELAY) state = 'result';
  }
  if (HORROR) state = NightScare.step(state, game, endReal);

  // camera: aimed at the tractor with a ~0.25 s lag, lead room ahead in the driving direction,
  // and a slight zoom-out at speed so more of the road ahead is visible
  const c = game.tractor.chassis;
  const p = c.getPosition();
  const vx = c.getLinearVelocity().x;
  const k = 1 - Math.exp(-dt * 4);
  // (lead room shrinks on narrow screens so the trailer stays in view)
  const lead = Math.max(0.35, Math.min(1, cam.w / cam.ppm / 18));
  cam.x += (p.x + (1.5 + Math.max(-2, Math.min(4, vx * 0.3))) * lead - cam.x) * k;
  cam.y += (p.y + 1.5 - cam.y) * k;
  const zoom = 1 - Math.min(0.12, Math.abs(vx) * 0.011);
  cam.zoom += (zoom - cam.zoom) * (1 - Math.exp(-dt * 1.5));
}

// exhaust smoke (more on the gas) and dust kicked up behind the driving wheels
function exhaustAndDust(dt) {
  if (state === 'paused' || state === 'select') return;
  const t = game.tractor;
  const c = t.chassis;
  const a = c.getAngle();
  const v = c.getLinearVelocity();
  const gas = state === 'play' && game.status === 'drive' && input.gas;
  const ex = c.getWorldPoint({ x: 0.465, y: 1.25 });
  if (Math.random() < dt * (gas ? 22 : 5)) {
    spawnPuff(fx, ex.x, ex.y, v.x * 0.3 - 0.4 + Math.sin(a), 0.8 + Math.random() * 0.4, {
      r: gas ? 0.1 : 0.07,
      grow: 0.5,
      life: gas ? 1.1 : 0.8,
      color: COL.smokeRgb,
      alpha: gas ? 0.32 : 0.2,
    });
  }
  for (const w of [t.rear, t.tWheel]) {
    const speed = Math.abs(v.x);
    if (speed < 1.2 || !touchingGround(w)) continue;
    if (Math.random() > dt * Math.min(30, speed * 3)) continue;
    const r = w.getFixtureList().getShape().getRadius();
    const wp = w.getPosition();
    spawnPuff(fx, wp.x - r * 0.4, wp.y - r * 0.85, -Math.sign(v.x) * (0.4 + Math.random() * 0.8), 0.3 + Math.random() * 0.6, {
      r: 0.12,
      grow: 0.9,
      life: 0.7,
      color: COL.dustRgb,
      alpha: Math.min(0.55, 0.2 + speed * 0.04),
    });
  }
}

// road height, by binary search over the ground polyline (sorted by x after the start wall)
function groundAt(x) {
  const pts = game.pts;
  let lo = 1;
  let hi = pts.length - 2;
  if (x <= pts[lo].x) return pts[lo].y;
  if (x >= pts[hi].x) return pts[hi].y;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (pts[m].x <= x) lo = m;
    else hi = m;
  }
  const a = pts[lo];
  const b = pts[hi];
  return b.x > a.x ? a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y) : a.y;
}

function draw() {
  if (HORROR) Night.setTime(realTime);
  ctx.setTransform(1, 0, 0, 1, 0, 0); // the UI pass below leaves a dpr scale behind
  const sh = shakeOffset(fx);
  const view = { ...cam, ppm: cam.ppm * cam.zoom, x: cam.x + sh.x, y: cam.y + sh.y };
  drawBackdrop(ctx, view, levelIndex);
  worldTransform(ctx, view);
  drawStartPatch(ctx, groundAt);
  drawFinish(ctx, game.finishX, groundAt);
  drawGround(ctx, view, game.pts, groundAt);
  drawBridges(ctx, game.bridges, game.planks, groundAt);
  drawPuffs(ctx, fx);
  drawVehicle(ctx, game, CHUNK_LIFE);
  drawFx(ctx, fx);
  if (HORROR) Night.nightOverlay(ctx, view);

  ctx.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
  const L = game.level;
  if (state === 'play' || state === 'paused' || state === 'result') {
    drawHud(
      ctx,
      ui,
      {
      level: levelIndex + 1,
      name: L.name,
      left: delivered(game),
      total: game.cargo.length,
      need: L.need,
      progress: Math.max(0, Math.min(1, (game.tractor.chassis.getPosition().x - 4) / (game.finishX - 4))),
      time: game.status === 'drive' ? game.time : game.endAt,
      par: L.par,
        icons: hudIcons(),
      },
      { top: safe.top, left: safe.left },
    );
    const toScreen = (x, y) => ({
      x: ((x - view.x) * view.ppm + view.w / 2) / ui.dpr,
      y: (view.h / 2 - (y - view.y) * view.ppm) / ui.dpr,
    });
    drawPops(ctx, fx, toScreen, unit(ui));
  }
  if (state === 'play' && input.touchMode) drawPedals(ctx, input.pedals, { gas: input.gas, brake: input.brake });
  if (state === 'play' && levelIndex === 0 && !game.started) {
    const how = input.touchMode ? 'Hold GAS to drive.' : 'Hold → or D to drive.';
    drawHint(ctx, ui, `${how} ${TXT.hint}`, 1, input.touchMode ? ui.h * 0.42 : null);
  }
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
  if (HORROR) NightScare.draw(ctx, ui, game, endReal, state);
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

// engine runs while a level is on screen and not paused; pitch follows the rear wheel, gas adds load
function engineSound() {
  const on = state === 'play' || state === 'result';
  const rpm = Math.min(1, Math.abs(game.tractor.rear.getAngularVelocity()) / 17);
  const gas = state === 'play' && game.status === 'drive' && input.gas ? 1 : 0;
  setEngine(rpm, gas, on);
}

function frame(now) {
  // pedals only while driving; on menus every tap goes to the buttons
  if (state === 'play' && input.touchMode) input.pedals = layoutPedals(ui, safe);
  else if (input.pedals.length) {
    input.pedals = [];
    input.releaseAll();
  }
  const dt = Math.min(0.1, (now - last) / 1000); // clamp: no physics catch-up storm after a hidden tab
  last = now;
  if (!held) {
    update(dt);
    engineSound();
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function setGameHeld(on) {
  held = on;
  setHeld(on);
  input.releaseAll();
}
Portal.start({ onPause: () => setGameHeld(true), onResume: () => setGameHeld(false) });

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
