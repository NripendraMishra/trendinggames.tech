import './style.css';
import { COL, SAND, TXT, HORROR } from './theme.js';
import * as Night from './horror.js';
import * as Scare from './horror-scare.js';
import * as Track from './track.js';
import { LEVELS, DEMO } from './levels.js';
import { CAP, COLORS, createGame, pour, undo, canPour, corked, status, limits, starsFor } from './sim.js';
import { setPalette, createTube, fillTube, stepTube, updateFree, paintTube, PER_LAYER, WALL } from './sand.js';
import { setMuted, setSceneVolume, setSand, sfx } from './sound.js';
import { createPours, clearPours, startPour, updatePours, busy, poseTarget, drawStream, STREAM_G } from './pour.js';
import { layout, hitSpot, drawBackdrop, drawBottleShadow, drawBottle } from './render.js';
import { unit, drawTopBar, topBarText, drawCard, drawTitle, titleDemoArea, drawSelect, hitButton, createFx, burst, updateFx, drawFx } from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

setPalette([...COLORS].map((k) => SAND[k]));
const colorIndex = (letter) => COLORS.indexOf(letter) + 1;
const N = LEVELS.length;
const SAVE_KEY = TXT.saveKey;

// ---------- saved progress: best stars per level, the last level played and mute ----------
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
    // private mode / storage full: the game still works, it just won't remember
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
/** "Play" goes to the last level played, or the furthest open one if that is further along. */
const continueLevel = () => Math.max(Math.min(progress.last, unlockedCount() - 1), unlockedCount() - 1);

// ---------- state ----------
const ui = { w: 0, h: 0, dpr: 1, safe: { top: 0, right: 0, bottom: 0, left: 0 } };
const P = createPours();
const fx = createFx();
let screen = 'title'; // title | select | game
let paused = false;
let screenT = 0; // seconds on this screen (for the pop-in animations)
let levelIndex = continueLevel();
let game;
let tubes = [];
let poses = [];
let corks = []; // 0..1 per bottle: how far its cork has popped in
let picked = -1; // bottle the player has picked up
let hover = -1;
let lay = { spots: [], shelves: [], cs: 4 };
// a level: 'play' → 'ending' (sand settles, corks pop / bottles shake) → 'result' (the card)
let phase = 'play';
let endKind = null; // 'won' | 'out' | 'stuck'
let endT = 0;
let result = null;
let pauseT = 0;
let shake = 0;
let buttons = []; // what can be clicked right now
let hotButton = null;
let time = 0;
// the title's demo: the bot picks a bottle, then pours
const bot = { step: 0, wait: 0.8, picked: false };

/** Sets up the bottles for a level object (a real level or the demo). */
function setBoard(level) {
  game = createGame(level);
  clearPours(P);
  fx.length = 0;
  tubes = game.bottles.map((b) => {
    const t = createTube();
    fillTube(t, b.map(colorIndex));
    return t;
  });
  poses = tubes.map(() => ({ dx: 0, lift: 0, lean: 0 }));
  corks = game.bottles.map((b) => (corked(b) ? 1 : 0));
  picked = -1;
  phase = 'play';
  endKind = null;
  result = null;
  shake = 0;
}

function startLevel(i) {
  if (i < 0 || i >= unlockedCount()) return;
  levelIndex = i;
  progress.last = i;
  saveProgress();
  setBoard(LEVELS[i]);
  Track.levelStart(i + 1);
  go('game');
}

function go(s) {
  screen = s;
  setSceneVolume(s === 'title' ? 0.35 : 1);
  screenT = 0;
  paused = false;
  hotButton = null;
  if (s === 'title') {
    setBoard(DEMO.level);
    Object.assign(bot, { step: 0, wait: 0.8, picked: false });
  }
}

const calm = () => !P.list.length && !P.stream.length && tubes.every((t) => !t.free.length);

/** The player tapped / clicked bottle i (or pressed its number). */
function tapBottle(i) {
  if (screen !== 'game' || paused || phase !== 'play') return;
  tap(i);
}
function tap(i) {
  if (i < 0 || i >= tubes.length || busy(P, tubes, i)) return;
  const pickable = (k) => game.bottles[k].length > 0 && !corked(game.bottles[k]);
  if (picked < 0) {
    if (pickable(i)) {
      picked = i;
      sfx.pick();
    } else sfx.nope();
    return;
  }
  if (picked === i) {
    picked = -1;
    sfx.down();
    return;
  }
  if (canPour(game, picked, i)) {
    const m = pour(game, picked, i);
    startPour(P, m.from, m.to, colorIndex(m.color), m.n);
    picked = -1;
    return;
  }
  // can't pour there: pick that bottle instead
  sfx.down();
  picked = pickable(i) ? i : -1;
  if (picked >= 0) sfx.pick();
}

/** Takes the last pour back (the sand pours back); the move stays spent. Only while nothing is pouring. */
function undoMove() {
  if (screen !== 'game' || paused || phase !== 'play' || P.list.length || P.stream.length || !game.history.length) return;
  const m = undo(game);
  startPour(P, m.to, m.from, colorIndex(m.color), m.n);
  picked = -1;
  sfx.undo();
}

function toggleMute() {
  progress.muted = !progress.muted;
  setMuted(progress.muted);
  saveProgress();
}

function setPaused(on) {
  if (screen !== 'game' || phase === 'result') return;
  paused = on;
  pauseT = 0;
  hotButton = null;
}

function press(id) {
  if (id !== 'undo' && !(id.startsWith('level:') && Number(id.slice(6)) >= unlockedCount())) sfx.click();
  else if (id.startsWith('level:')) sfx.nope();
  if (id.startsWith('level:')) return startLevel(Number(id.slice(6)));
  switch (id) {
    case 'mute':
      return toggleMute();
    case 'play':
      return startLevel(continueLevel());
    case 'levels':
      return go('select');
    case 'back':
    case 'home':
      return go('title');
    case 'undo':
      return undoMove();
    case 'retry':
      return startLevel(levelIndex);
    case 'next':
      return levelIndex + 1 < N ? startLevel(levelIndex + 1) : go('select');
    case 'pause':
      return setPaused(true);
    case 'resume':
      return setPaused(false);
  }
}

// ---------- input ----------
const spotAt = (x, y) => lay.spots.findIndex((s) => hitSpot(s, x, y));
const buttonAt = (x, y) => buttons.find((b) => hitButton(b, x, y));
canvas.addEventListener('pointerdown', (e) => {
  const b = buttonAt(e.clientX, e.clientY);
  if (b) return press(b.id);
  if (screen !== 'game' || paused || phase !== 'play') return;
  const i = spotAt(e.clientX, e.clientY);
  if (i >= 0) tapBottle(i);
  else picked = -1;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // long press on Android
canvas.addEventListener('pointermove', (e) => {
  const b = buttonAt(e.clientX, e.clientY);
  hotButton = b ? b.id : null;
  const playing = screen === 'game' && !paused && phase === 'play';
  hover = playing && !b ? spotAt(e.clientX, e.clientY) : -1;
  const lockedTile = b && b.id.startsWith('level:') && Number(b.id.slice(6)) >= unlockedCount();
  canvas.style.cursor = (b && !lockedTile) || (hover >= 0 && !busy(P, tubes, hover)) ? 'pointer' : 'default';
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'm') return toggleMute();
  if (screen === 'title') {
    if (k === 'enter' || k === ' ') press('play');
    else if (k === 'l') press('levels');
    return;
  }
  if (screen === 'select') {
    if (k === 'escape') press('back');
    else if (k === 'enter' || k === ' ') press('play');
    return;
  }
  if (phase === 'result') {
    if (k === 'enter' || k === ' ') press(result.won ? 'next' : 'retry');
    else if (k === 'r') press('retry');
    else if (k === 'escape') press('levels');
    return;
  }
  if (paused) {
    if (k === 'escape' || k === 'p' || k === 'enter' || k === ' ') setPaused(false);
    else if (k === 'r') press('retry');
    return;
  }
  if (/^[0-9]$/.test(k)) tapBottle((Number(k) + 9) % 10); // 1 = first bottle … 0 = tenth
  else if (k === 'escape') {
    if (picked >= 0) picked = -1;
    else setPaused(true);
  } else if (k === 'p') setPaused(true);
  else if (k === 'z' || k === 'u' || k === 'backspace') undoMove();
  else if (k === 'r') press('retry');
});
// leaving the tab pauses a level
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'game' && phase === 'play') setPaused(true);
});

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
function resize() {
  ui.dpr = Math.min(2, window.devicePixelRatio || 1);
  ui.w = window.innerWidth;
  ui.h = window.innerHeight;
  canvas.width = Math.round(ui.w * ui.dpr);
  canvas.height = Math.round(ui.h * ui.dpr);
  ui.safe = safeInsets();
}
addEventListener('resize', resize);
resize();

// ---------- end of a level ----------
function checkEnd() {
  if (phase !== 'play' || !calm()) return;
  const s = status(game);
  if (s === 'play') return;
  phase = 'ending';
  endKind = s;
  Track.levelEnd(levelIndex + 1, s === 'won', s === 'won' ? { stars: starsFor(game.level, game.moves), moves: game.moves } : { reason: s, moves: game.moves });
  endT = 0;
  picked = -1;
  if (s !== 'won') {
    shake = 1;
    sfx.lose();
  }
  if (HORROR && s !== 'won') Scare.begin();
}

function updateEnding(dt) {
  endT += dt;
  const won = endKind === 'won';
  // sand bursts out of the corked bottles once the last cork is in
  if (won && endT - dt < 0.45 && endT >= 0.45) {
    for (const s of lay.spots) burst(fx, s.x + s.w / 2, s.y - s.cs * 3, 14, s.cs * 0.9);
    sfx.win();
  }
  if (HORROR && !won && Scare.hold(endT)) return;
  if (endT < (won ? 1.25 : 0.9)) return;
  phase = 'result';
  const L = limits(game.level);
  if (won) {
    const stars = starsFor(game.level, game.moves);
    const before = progress.stars[levelIndex];
    if (stars > before) {
      progress.stars[levelIndex] = stars;
      saveProgress();
    }
    result = { won, stars, best: before > 0 && stars > before, moves: game.moves, par: L.par, t: 0, chimed: 0, bestRung: false };
  } else result = { won, kind: endKind, t: 0 };
}

/** The result card's contents. */
function resultCard() {
  const r = result;
  const name = `${TXT.level} ${levelIndex + 1}: ${game.level.name}`;
  if (r.won) {
    return {
      title: TXT.sorted,
      sub: name,
      stars: r.stars,
      info: `${TXT.moves}: ${r.moves}  (${TXT.best} ${r.par})`,
      badge: r.best ? TXT.newBest : null,
      buttons: [
        { id: 'levels', icon: 'grid' },
        { id: 'retry', label: TXT.retry, icon: 'retry' },
        levelIndex + 1 < N ? { id: 'next', label: TXT.next, icon: 'next', kind: 'main' } : { id: 'levels', label: TXT.levels, icon: 'grid', kind: 'main' },
      ],
      t: r.t,
    };
  }
  return {
    title: r.kind === 'out' ? TXT.outOfMoves : TXT.stuck,
    bad: true,
    sub: name,
    info: r.kind === 'out' ? TXT.outInfo : TXT.stuckInfo,
    buttons: [
      { id: 'levels', icon: 'grid' },
      { id: 'retry', label: TXT.retry, icon: 'retry', kind: 'main' },
    ],
    t: r.t,
  };
}

const pauseCard = () => ({
  title: TXT.paused,
  sub: `${TXT.level} ${levelIndex + 1}: ${game.level.name}`,
  buttons: [
    { id: 'home', icon: 'home' },
    { id: 'levels', icon: 'grid' },
    { id: 'retry', icon: 'retry' },
    { id: 'resume', label: TXT.resume, icon: 'play', kind: 'main' },
  ],
  t: pauseT,
});

// ---------- the title's demo ----------
function updateBot(dt) {
  if (!calm()) return;
  bot.wait -= dt;
  if (bot.wait > 0) return;
  if (bot.step >= DEMO.path.length) {
    // sorted: a little burst, then start over
    if (bot.step === DEMO.path.length) {
      for (const s of lay.spots) burst(fx, s.x + s.w / 2, s.y - s.cs * 3, 8, s.cs * 0.9);
      bot.step++;
      bot.wait = 2.2;
      sfx.win();
      return;
    }
    setBoard(DEMO.level);
    Object.assign(bot, { step: 0, wait: 0.8, picked: false });
    return;
  }
  const [a, b] = DEMO.path[bot.step];
  if (!bot.picked) {
    tap(a);
    bot.picked = true;
    bot.wait = 0.45;
  } else {
    tap(b);
    bot.picked = false;
    bot.step++;
    bot.wait = 0.35;
  }
}

// ---------- loop ----------
const STEP = 1 / 60;
let acc = 0;
let last = performance.now();

function bottleArea() {
  if (screen === 'title') return titleDemoArea(ui);
  // below the top bar (its text moves under the buttons on narrow screens) and inside the safe area
  const S = ui.safe;
  const bar = topBarText(ctx, ui, levelTitle(), `${TXT.movesLeft}: 99`).bottom;
  const top = Math.max(Math.min(ui.h * 0.16, 110), bar + unit(ui) * 0.4);
  const w = ui.w - S.left - S.right;
  return { x: S.left + w * 0.04, y: top, w: w * 0.92, h: ui.h - S.bottom - top - ui.h * 0.04 };
}

const levelTitle = () => `${TXT.level} ${levelIndex + 1}: ${game.level.name}`;

function update(dt) {
  screenT += dt;
  if (paused) {
    pauseT += dt;
    setSand(0, 0, 0, dt);
    return; // everything stands still
  }
  time += dt;
  lay = layout(bottleArea(), tubes.length);
  if (screen === 'title') updateBot(dt);
  // bottles ease towards where they should be (picked up, pouring, back down)
  const k = 1 - Math.exp(-dt * 16);
  for (let i = 0; i < tubes.length; i++) {
    const want = poseTarget(P, i, picked, lay.spots);
    poses[i].dx += (want.dx - poses[i].dx) * k;
    poses[i].lift += (want.lift - poses[i].lift) * k;
    poses[i].lean += (want.lean - poses[i].lean) * k;
    // a finished bottle gets its cork once its sand is in (pop when it lands)
    if (corked(game.bottles[i]) && !busy(P, tubes, i)) {
      const was = corks[i];
      corks[i] = Math.min(1, corks[i] + dt / 0.4);
      if (was < 0.55 && corks[i] >= 0.55) sfx.cork(corks.filter((c) => c >= 0.55).length);
    } else corks[i] = 0;
  }
  updatePours(P, dt, tubes, lay.spots, poses);
  for (const ev of P.events) {
    if (ev.type === 'tip') sfx.tip();
    else if (ev.type === 'down') sfx.down();
  }
  P.events.length = 0;
  acc += dt;
  while (acc >= STEP) {
    for (const t of tubes) {
      updateFree(t, STEP, STREAM_G / lay.cs);
      stepTube(t);
    }
    acc -= STEP;
  }
  updateSandSound(dt);
  updateFx(fx, dt);
  if (shake > 0.15 && Math.random() < dt * 30) sfx.clink();
  shake = Math.max(0, shake - dt * 1.8);
  if (screen === 'game') {
    checkEnd();
    if (phase === 'ending') updateEnding(dt);
    if (phase === 'result') {
      result.t += dt;
      // a chime as each star pops in, then the "new best" sparkle
      if (result.won) {
        while (result.chimed < result.stars && result.t >= 0.35 + result.chimed * 0.3 + 0.12) sfx.star(result.chimed++);
        if (result.best && !result.bestRung && result.t >= 1.3) {
          result.bestRung = true;
          sfx.newBest();
        }
      }
    }
  }
}

/** The sand's hiss and patter follow the grains: how many are in the air and how many just landed. */
function updateSandSound(dt) {
  const target = P.list.length ? P.list[P.list.length - 1].to : -1;
  let fill = 0;
  if (target >= 0) {
    let n = 0;
    for (const v of tubes[target].grid) if (v && v !== WALL) n++;
    fill = n / (PER_LAYER * CAP);
  }
  setSand(P.stream.length, P.landed, fill, dt);
  P.landed = 0;
}

function drawBoard() {
  // the pouring bottle is drawn last, over its neighbours
  const pouring = (i) => Number(P.list.some((p) => p.from === i));
  const order = tubes.map((_, i) => i).sort((a, b) => pouring(a) - pouring(b) || (a === picked) - (b === picked));
  // a lost level makes the bottles rattle on the shelf
  const jig = shake > 0 ? Math.sin(time * 55) * lay.cs * 0.9 * shake * shake : 0;
  const pose = (i) => (jig ? { ...poses[i], dx: poses[i].dx + jig * (i % 2 ? 1 : -1) } : poses[i]);
  for (const i of order) drawBottleShadow(ctx, lay.spots[i], pose(i));
  for (const i of order) {
    paintTube(tubes[i]);
    drawBottle(ctx, lay.spots[i], pose(i), tubes[i], corks[i]);
  }
  drawStream(ctx, P, lay.cs);
  drawFx(ctx, fx);
}

function draw() {
  ctx.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
  const hot = hotButton;
  if (screen === 'select') {
    drawBackdrop(ctx, ui.w, ui.h, []);
    if (HORROR) Night.overlay(ctx, ui, []);
    buttons = drawSelect(ctx, ui, TXT, { stars: progress.stars, unlocked: unlockedCount(), total: totalStars(), max: N * 3, current: continueLevel(), t: screenT }, hot);
    return;
  }
  drawBackdrop(ctx, ui.w, ui.h, lay.shelves);
  drawBoard();
  if (HORROR) Night.overlay(ctx, ui, lay.spots);
  if (screen === 'title') {
    buttons = drawTitle(ctx, ui, TXT, { total: totalStars(), max: N * 3, muted: progress.muted }, hot);
    return;
  }
  const L = limits(game.level);
  const bar = drawTopBar(
    ctx,
    ui,
    {
      title: levelTitle(),
      movesLabel: TXT.movesLeft,
      left: Math.max(0, L.max - game.moves),
      stars: starsFor(game.level, game.moves),
      undoLabel: TXT.undo,
      canUndo: phase === 'play' && game.history.length > 0 && !P.list.length && !P.stream.length,
      muted: progress.muted,
    },
    phase === 'play' && !paused ? hot : null,
  );
  if (HORROR) Scare.draw(ctx, ui, phase, endKind, endT, result ? result.t : 0);
  buttons = phase === 'play' && !paused ? bar : [];
  if (paused) buttons = drawCard(ctx, ui, pauseCard(), hot);
  else if (phase === 'result') buttons = drawCard(ctx, ui, resultCard(), hot);
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
go('title');
requestAnimationFrame(frame);

// for testing from the console / scripts
if (import.meta.env.DEV) {
  // every sound effect is logged with its time, so tests can check what played
  const soundLog = [];
  for (const k of Object.keys(sfx)) {
    const f = sfx[k];
    sfx[k] = (...args) => {
      soundLog.push([k, Math.round(performance.now())]);
      return f(...args);
    };
  }
  window.__sp = {
    soundLog,
    get game() {
      return game;
    },
    get tubes() {
      return tubes;
    },
    get lay() {
      return lay;
    },
    get picked() {
      return picked;
    },
    get pours() {
      return P;
    },
    get screen() {
      return screen;
    },
    get paused() {
      return paused;
    },
    get phase() {
      return phase;
    },
    get result() {
      return result;
    },
    get buttons() {
      return buttons;
    },
    get corks() {
      return corks;
    },
    get progress() {
      return progress;
    },
    get levelIndex() {
      return levelIndex;
    },
    tapBottle,
    undoMove,
    press,
    startLevel,
    unlockedCount,
    calm,
    COL,
  };
  if (HORROR) window.__sp.Night = Night;
}
