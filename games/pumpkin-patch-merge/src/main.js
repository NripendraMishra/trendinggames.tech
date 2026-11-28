import './style.css';
import { COL, TXT, HORROR } from './theme.js';
import * as Night from './horror.js';
import * as Scare from './horror-scare.js';
import * as Track from './track.js';
import { LEVELS } from './levels.js';
import { createGame, drop, canMerge, movable, tapBag, tick, rainEvery, shownOrders, canDeliver, deliver, status, stars, emptyCells, WEED } from './sim.js';
import { layout, cellCenter, cellAt, drawBackdrop, drawCellMark, drawText } from './render.js';
import { drawItem } from './items.js';
import { drawSack, sackHit, drawOrderCard, drawCoin, drawHand, drawRipple, drawTip } from './hud.js';
import { guideStep, tipFor } from './tutorial.js';
import { unit, sidePad, buttonH, hitButton, fill, drawGameButtons, drawCard, drawTitle, drawSelect } from './ui.js';
import { FARM_ITEMS, farmRate, idleCoins, collectCoins, buyItem, drawFarmScreen } from './farm.js';
import { setMuted, ambience, sfx } from './sound.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const TAU = Math.PI * 2;

const N = LEVELS.length;
const SAVE_KEY = TXT.saveKey;

// ---------- saved progress: best stars per level, the last level played, the coin wallet, the farm and mute ----------
function loadProgress() {
  const fresh = { stars: Array(N).fill(0), last: 0, coins: 0, farm: { owned: {}, since: 0 }, muted: false };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!s || typeof s !== 'object') return fresh;
    const owned = {};
    for (const it of FARM_ITEMS) if (s.farm && s.farm.owned && s.farm.owned[it.id] === true) owned[it.id] = true;
    const since = s.farm && Number.isFinite(s.farm.since) && s.farm.since > 0 ? s.farm.since : 0;
    return {
      stars: fresh.stars.map((_, i) => (Array.isArray(s.stars) && Number.isInteger(s.stars[i]) && s.stars[i] >= 0 && s.stars[i] <= 3 ? s.stars[i] : 0)),
      last: Number.isInteger(s.last) && s.last >= 0 && s.last < N ? s.last : 0,
      coins: Number.isInteger(s.coins) && s.coins >= 0 ? s.coins : 0,
      farm: { owned, since: Object.keys(owned).length ? since || Date.now() : 0 },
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
const ui = { w: 0, h: 0, dpr: 1, fs: 16, cx: 0, safe: { top: 0, right: 0, bottom: 0, left: 0 } };
let screen = 'title'; // title | select | farm | game
let screenT = 0; // seconds on this screen (for the pop-in animations)
let paused = false;
let pauseT = 0;
let buttons = []; // what can be clicked right now
let hotButton = null; // the button under the pointer
let farmPops = {}; // decoration id → seconds since it was bought (it grows in on the farm)
let farmFx = []; // "+12" texts after Collect
let levelIndex = continueLevel();
let game;
let L = { x: 0, y: 0, cs: 1, cols: 1, rows: 1, bw: 1, bh: 1, pad: 0 };
let bag = { x: 0, y: 0, size: 80, squash: 0, shake: 0 };
let cardBox = { y: 0, h: 60, w: 96, gap: 12 };
let cards = new Map(); // order index → { x, a, bump } (slide-in, position, bump on delivery)
let leaving = []; // filled orders fading out: { o, x, t }
let vis = []; // per cell: offset (in cells) the item eases back from, pop timer, sway phase, seed flight
let fx = []; // bursts, deliveries, weed bits, little texts
let drag = null; // { from, id, x, y, gx, gy }
let hover = -1;
let ending = null; // { kind: 'won' | 'full', t, stars, coins, best (beat an earlier star count) }
let guide = { key: '', t: 0 }; // level-1 hand: which step it shows and for how long
let weedsPulled = false; // the weed tip stops once the player has pulled a pair
let time = 0;
let combo = { n: 0, at: -9 }; // merges in quick succession (game clock of the last one)
let hudCoins = 0; // coins shown in the HUD: they count when the sold plant reaches its card
let coinBump = 0; // the HUD coin pops when it counts
let shake = 0; // the board shakes when the patch overflows
let confetti = []; // petals and leaves falling after a win
let prevDue = 0; // how close the next rain drop was last frame (for the warning ticks)

const COMBO_GAP = 2.2; // seconds between merges that still count as a combo
const newVis = () => ({ ox: 0, oy: 0, pop: 9, phase: Math.random() * TAU, fly: 1, fx0: 0, fy0: 0 });

function loadLevel(i) {
  levelIndex = Math.max(0, Math.min(N - 1, i));
  game = createGame(LEVELS[levelIndex]);
  vis = game.cells.map(newVis);
  fx = [];
  cards = new Map();
  leaving = [];
  drag = null;
  ending = null;
  paused = false;
  combo = { n: 0, at: -9 };
  hudCoins = 0;
  coinBump = 0;
  shake = 0;
  confetti = [];
  prevDue = 0;
  relayout();
}

function go(to) {
  screen = to;
  screenT = 0;
  paused = false;
  drag = null;
  hotButton = null;
  buttons = [];
}

function startLevel(i) {
  if (i < 0 || i >= unlockedCount()) return;
  loadLevel(i);
  Track.levelStart(levelIndex + 1);
  progress.last = levelIndex;
  saveProgress();
  go('game');
}

function setPaused(on) {
  if (screen !== 'game' || ending) return;
  if (on && drag) endDrag(-9999, -9999);
  paused = on;
  pauseT = 0;
  hotButton = null;
}

function collectFarm() {
  const n = collectCoins(progress.farm, Date.now());
  if (n <= 0) return sfx.nope();
  sfx.collect(n);
  progress.coins += n;
  saveProgress();
  farmFx.push({ text: `+${n}`, t: 0 });
}

function buyFarm(id) {
  if (!buyItem(progress, id, Date.now())) return sfx.nope();
  sfx.buy();
  farmPops[id] = 0;
  saveProgress();
}

function toggleMute() {
  progress.muted = !progress.muted;
  setMuted(progress.muted);
  saveProgress();
}

function press(id) {
  if (id.startsWith('level:')) {
    const i = Number(id.slice(6));
    if (i >= unlockedCount()) return sfx.nope();
    sfx.click();
    return startLevel(i);
  }
  if (id.startsWith('buy:')) return buyFarm(id.slice(4));
  if (id !== 'collect') sfx.click();
  switch (id) {
    case 'mute':
      return toggleMute();
    case 'play':
      return startLevel(continueLevel());
    case 'levels':
      return go('select');
    case 'farm':
      return go('farm');
    case 'back':
    case 'home':
      return go('title');
    case 'collect':
      return collectFarm();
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

function relayout() {
  const fs = (ui.fs = Math.max(14, Math.min(ui.h * 0.03, 22)));
  const S = ui.safe;
  const iw = ui.w - S.left - S.right;
  ui.cx = S.left + iw / 2;
  // order cards along the top, the seed bag at the bottom, the patch in between
  let ch = Math.max(52, Math.min(ui.h * 0.1, 86));
  ch = Math.min(ch, (iw * 0.96) / (3 * 1.65 + 2 * 0.22)); // three cards always fit across
  cardBox = { y: S.top + fs * 0.7, h: ch, w: ch * 1.65, gap: ch * 0.22 };
  // narrow phones: if three cards would run into the HUD (left) or the buttons (right), they get their own row
  const u = unit(ui);
  const barLeft = ui.w - S.right - sidePad(u) * 2.2 - buttonH(u) * 3;
  const half = (3 * cardBox.w + 2 * cardBox.gap) / 2;
  if (ui.cx - half < S.left + fs * 7.5 || ui.cx + half > barLeft - fs * 0.4) cardBox.y = S.top + fs * 6.3;
  const top = cardBox.y + ch + fs * 0.9;
  const size = Math.max(64, Math.min(ui.h * 0.13, 112));
  const tipH = fs * 2.6; // the tip line at the bottom
  if (ui.h < 520 && ui.w > ui.h * 1.3) {
    // short landscape phones: the bag stands to the right of the patch, so the patch gets the full height
    const area = { x: S.left + iw * 0.04, y: top, w: iw * 0.92 - size * 2.2, h: ui.h - S.bottom - tipH - top };
    L = layout(area, game.cols, game.rows);
    bag = { ...bag, size, x: L.x + L.bw + L.pad + size * 0.95, y: L.y + L.bh / 2 + size * 0.55 };
    return;
  }
  bag = { ...bag, size, x: ui.cx, y: ui.h - S.bottom - fs * 2.4 };
  const bottom = ui.h - (bag.y - size * 0.98) + fs * 0.4;
  L = layout({ x: S.left + iw * 0.04, y: top, w: iw * 0.92, h: ui.h - top - bottom }, game.cols, game.rows);
}

const slotX = (slot, n) => ui.cx - (n * cardBox.w + (n - 1) * cardBox.gap) / 2 + slot * (cardBox.w + cardBox.gap);
const cardRect = (x) => ({ x, y: cardBox.y, w: cardBox.w, h: cardBox.h });
const hitRect = (r, px, py) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;

/** Which shown order card is under the point (order index), or -1. */
function cardAt(px, py) {
  for (const o of shownOrders(game)) {
    const c = cards.get(o);
    if (c && hitRect(cardRect(c.x), px, py)) return o;
  }
  return -1;
}

function checkEnd() {
  if (ending) return;
  const s = status(game);
  if (s === 'play') return;
  if (drag) endDrag(-9999, -9999);
  const st = s === 'won' ? stars(game.level, game.time) : 0;
  ending = { kind: s, t: 0, chimed: 0, stars: st, coins: game.coins, best: st > progress.stars[levelIndex] && progress.stars[levelIndex] > 0 };
  Track.levelEnd(levelIndex + 1, s === 'won', s === 'won' ? { stars: st, coins: game.coins } : { reason: s, coins: game.coins });
  // the coins from what was sold go to the wallet, won or lost; a win keeps the best stars
  progress.coins += game.coins;
  if (st > progress.stars[levelIndex]) progress.stars[levelIndex] = st;
  saveProgress();
  if (s === 'won') {
    sfx.win();
    startConfetti();
  } else {
    sfx.lose();
    shake = 1;
  }
  if (HORROR && s !== 'won') Scare.begin();
}

/** Petals, leaves and pumpkin bits rain down over the patch after a win. */
function startConfetti() {
  const cols = [...COL.meadowFlowers, COL.leaf, COL.pumpkin, COL.flower];
  confetti = Array.from({ length: 70 }, (_, i) => ({
    x: Math.random() * ui.w,
    y: -ui.fs * (1 + Math.random() * 12),
    vx: (Math.random() - 0.5) * ui.fs * 3,
    vy: ui.fs * (6 + Math.random() * 6),
    rot: Math.random() * TAU,
    vr: (Math.random() - 0.5) * 8,
    s: ui.fs * (0.3 + Math.random() * 0.3),
    col: cols[i % cols.length],
    leaf: i % 3 === 0,
  }));
}

/** The result card's sounds, in step with its animation: a chime per star, coin ticks, New best. */
function resultSounds() {
  const t = ending.t - 0.6; // the card's own clock
  while (ending.chimed < ending.stars && t >= 0.35 + ending.chimed * 0.3 + 0.12) sfx.star(ending.chimed++);
  if (ending.coins > 0 && t >= 1.0 && t <= 1.5) sfx.tick();
  if (ending.best && !ending.bestPlayed && t >= 1.3) {
    ending.bestPlayed = true;
    sfx.newBest();
  }
}

/** A drop from the bag (tapped or rained) flies from the bag mouth to its cell. */
function landDrop(r) {
  const c = cellCenter(L, r.cell);
  vis[r.cell] = { ...newVis(), fly: 0, fx0: (bag.x - c.x) / L.cs, fy0: (bag.y - bag.size * 0.75 - c.y) / L.cs };
}

// ---------- actions ----------
function pressBag() {
  if (ending || drag) return;
  const r = tapBag(game);
  if (r.fail) {
    if (r.fail === 'full') {
      sfx.noRoom();
      bag.shake = 1;
      fx.push({ kind: 'text', text: TXT.noRoom, x: bag.x, y: bag.y - bag.size * 1.05, t: 0 });
    }
    checkEnd();
    return;
  }
  bag.squash = 1;
  sfx.bag();
  landDrop(r);
  checkEnd();
}

/** The player let go of the dragged item at (px, py) — the pointer. */
function endDrag(px, py) {
  const { from, gx, gy } = drag;
  drag = null;
  const ix = px - gx; // where the item is drawn right now
  const iy = py - gy;
  const o = cardAt(px, py);
  if (o >= 0 && canDeliver(game, from, o)) {
    const r = deliver(game, from, o);
    vis[from] = newVis();
    sfx.sell();
    fx.push({ kind: 'deliver', tier: r.tier, coins: r.coins, filled: r.filled, o, x: ix, y: iy, t: 0 });
    if (r.filled) {
      const c = cards.get(o);
      leaving.push({ o, x: c.x, t: 0 });
      cards.delete(o);
    }
    checkEnd();
    return;
  }
  const to = cellAt(L, px, py);
  const r = to >= 0 ? drop(game, from, to) : null;
  if (!r) {
    // back to where it came from
    const c = cellCenter(L, from);
    vis[from].ox = (ix - c.x) / L.cs;
    vis[from].oy = (iy - c.y) / L.cs;
    if (Math.hypot(ix - c.x, iy - c.y) > L.cs * 0.3) sfx.place();
    return;
  }
  const ct = cellCenter(L, to);
  const cf = cellCenter(L, from);
  if (r.kind === 'merge') {
    vis[to] = { ...newVis(), pop: 0 };
    vis[from] = newVis();
    // merges close together make a combo: each one pops a little higher
    combo = { n: game.time - combo.at < COMBO_GAP ? combo.n + 1 : 0, at: game.time };
    sfx.merge(r.tier, combo.n);
    if (r.tier >= 6) {
      sfx.prize();
      shake = Math.max(shake, 0.25);
    }
    fx.push({ kind: 'burst', cell: to, t: 0, tier: r.tier, life: r.tier >= 6 ? 0.9 : 0.6 });
    if (combo.n >= 2) fx.push({ kind: 'text', text: fill(TXT.combo, { n: combo.n + 1 }), x: ct.x, y: ct.y - L.cs * 0.55, t: 0, small: true });
  } else if (r.kind === 'clear') {
    vis[to] = newVis();
    vis[from] = newVis();
    sfx.weeds();
    fx.push({ kind: 'weeds', cell: to, t: 0 });
    weedsPulled = true;
  } else {
    if (r.kind === 'swap') sfx.swap();
    else sfx.place();
    // move or swap: the cells trade their looks, then each item eases in from where it was
    [vis[from], vis[to]] = [vis[to], vis[from]];
    vis[to].ox = (ix - ct.x) / L.cs;
    vis[to].oy = (iy - ct.y) / L.cs;
    if (r.kind === 'swap') {
      vis[from].ox = (ct.x - cf.x) / L.cs;
      vis[from].oy = (ct.y - cf.y) / L.cs;
    }
  }
  checkEnd();
}

// ---------- input ----------
const buttonAt = (x, y) => buttons.find((b) => hitButton(b, x, y));
const playing = () => screen === 'game' && !paused && !ending;
canvas.addEventListener('pointerdown', (e) => {
  if (drag) return;
  const b = buttonAt(e.clientX, e.clientY);
  if (b) return press(b.id);
  if (!playing()) return;
  if (sackHit(bag.x, bag.y, bag.size, e.clientX, e.clientY)) return pressBag();
  const i = cellAt(L, e.clientX, e.clientY);
  if (i < 0 || !movable(game.cells[i]) || vis[i].fly < 1) return;
  canvas.setPointerCapture(e.pointerId);
  const c = cellCenter(L, i);
  const v = vis[i];
  drag = { from: i, id: e.pointerId, x: e.clientX, y: e.clientY, gx: e.clientX - c.x - v.ox * L.cs, gy: e.clientY - c.y - v.oy * L.cs };
  v.ox = v.oy = 0;
  sfx.grab(game.cells[i]);
});
canvas.addEventListener('pointermove', (e) => {
  if (drag && e.pointerId === drag.id) {
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
  const b = drag ? null : buttonAt(e.clientX, e.clientY);
  hotButton = b ? b.id : null;
  const lockedTile = b && b.id.startsWith('level:') && Number(b.id.slice(6)) >= unlockedCount();
  hover = playing() && !b ? cellAt(L, e.clientX, e.clientY) : -1;
  const overBag = playing() && !b && sackHit(bag.x, bag.y, bag.size, e.clientX, e.clientY);
  canvas.style.cursor = drag ? 'grabbing' : (b && !lockedTile) || overBag ? 'pointer' : hover >= 0 && movable(game.cells[hover]) ? 'grab' : 'default';
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerup', (e) => {
  if (drag && e.pointerId === drag.id) endDrag(e.clientX, e.clientY);
});
canvas.addEventListener('pointercancel', (e) => {
  if (drag && e.pointerId === drag.id) endDrag(-9999, -9999);
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  const ok = k === 'enter' || k === ' ';
  if (ok) e.preventDefault();
  if (k === 'm') return press('mute');
  if (screen === 'title') {
    if (ok) press('play');
    else if (k === 'l') press('levels');
    else if (k === 'f') press('farm');
    return;
  }
  if (screen === 'select') {
    if (k === 'escape') press('back');
    else if (ok) press('play');
    return;
  }
  if (screen === 'farm') {
    if (k === 'escape') press('back');
    else if (k === 'c') press('collect');
    return;
  }
  if (ending) {
    if (ending.t < 1.0) return;
    if (ok) press(ending.kind === 'won' ? 'next' : 'retry');
    else if (k === 'r') press('retry');
    else if (k === 'escape') press('levels');
    return;
  }
  if (paused) {
    if (k === 'escape' || k === 'p' || ok) setPaused(false);
    else if (k === 'r') press('retry');
    return;
  }
  if (ok) pressBag();
  else if (k === 'r') press('retry');
  else if (k === 'escape' || k === 'p') setPaused(true);
});
// leaving the tab pauses a level
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing()) setPaused(true);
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
  ui.cx = ui.w / 2;
  if (game) relayout();
}
addEventListener('resize', resize);
resize();
loadLevel(levelIndex);

// ---------- loop ----------
function update(dt) {
  time += dt;
  screenT += dt;
  ambience(dt);
  for (const id in farmPops) farmPops[id] += dt;
  for (const f of farmFx) f.t += dt;
  farmFx = farmFx.filter((f) => f.t < 1.2);
  if (screen !== 'game') return;
  if (paused) {
    pauseT += dt;
    return;
  }
  if (!ending) {
    for (const r of tick(game, dt)) {
      if (r.fail) bag.shake = 1; // the patch overflowed
      else {
        bag.squash = 1;
        sfx.bag(true);
        landDrop(r);
      }
    }
    checkEnd();
    // a nearly full patch: dry ticks as the next drop comes close
    const every = rainEvery(game);
    const due = every < Infinity ? 1 - game.rainT / every : 0;
    if (!ending && emptyCells(game).length <= 2) for (const at of [0.7, 0.8, 0.9]) if (prevDue < at && due >= at) sfx.warn();
    prevDue = due;
  }
  const k = Math.exp(-dt * 13);
  for (const v of vis) {
    v.ox *= k;
    v.oy *= k;
    if (Math.abs(v.ox) < 0.002) v.ox = 0;
    if (Math.abs(v.oy) < 0.002) v.oy = 0;
    v.pop += dt;
  }
  vis.forEach((v, i) => {
    if (v.fly >= 1) return;
    v.fly += dt / 0.38;
    if (v.fly >= 1) {
      v.fly = 1;
      v.pop = 0.12; // lands with a small bounce and a puff of dust
      sfx.land();
      fx.push({ kind: 'dust', cell: i, t: 0, life: 0.45 });
    }
  });
  bag.squash = Math.max(0, bag.squash - dt * 5);
  bag.shake = Math.max(0, bag.shake - dt * 2.5);
  // order cards slide to their slots
  const shown = shownOrders(game);
  shown.forEach((o, slot) => {
    const want = slotX(slot, shown.length);
    if (!cards.has(o)) cards.set(o, { x: want, a: -0.4 - slot * 0.15, bump: 0 });
    const c = cards.get(o);
    c.x += (want - c.x) * (1 - Math.exp(-dt * 10));
    c.a = Math.min(1, c.a + dt * 3);
    c.bump = Math.max(0, c.bump - dt * 4);
  });
  for (const l of leaving) l.t += dt;
  leaving = leaving.filter((l) => l.t < 0.9);
  for (const f of fx) {
    f.t += dt;
    if (f.kind === 'deliver' && f.t >= 0.32 && !f.hit) {
      f.hit = true;
      const c = cards.get(f.o);
      if (c) c.bump = 1;
      hudCoins += f.coins;
      coinBump = 1;
      sfx.coin(f.coins);
      if (f.filled) sfx.order();
    }
  }
  fx = fx.filter((f) => f.t < (f.life || (f.kind === 'text' ? 1 : 0.6)));
  coinBump = Math.max(0, coinBump - dt * 4);
  shake = Math.max(0, shake - dt * 1.6);
  for (const p of confetti) {
    p.vy += ui.fs * 4 * dt;
    p.vx += Math.sin(time * 3 + p.rot) * ui.fs * 6 * dt;
    p.vx *= Math.exp(-dt * 1.5);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
  }
  confetti = confetti.filter((p) => p.y < ui.h + ui.fs * 2);
  if (ending) {
    ending.t += dt;
    if (HORROR && ending.kind !== 'won' && Scare.hold(dt)) ending.t = Math.min(ending.t, 0.6); // the LOST card waits for the scare
    resultSounds();
  }
  guide.t += dt;
}

const TUTORIAL_LEVEL = 0;
const FIRST_RAIN_LEVEL = 1;
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const showGuide = () => screen === 'game' && levelIndex === TUTORIAL_LEVEL && !ending && !paused;

/** The level-1 hand: taps the bag, or drags a plant to its partner / its order card, on a loop. */
function drawGuide(step) {
  const key = `${step.kind}:${step.from}:${step.to}:${step.o}`;
  if (key !== guide.key) guide = { key, t: 0 };
  if (drag || vis.some((v) => v.fly < 1)) {
    guide.t = 0;
    return;
  }
  const s = L.cs * 0.85;
  if (step.kind === 'bag') {
    const p = guide.t % 1.3;
    const tx = bag.x;
    const ty = bag.y - bag.size * 0.45;
    const u = Math.min(1, p / 0.35);
    const e = 1 - (1 - u) ** 2;
    if (p > 0.38 && p < 1.0) drawRipple(ctx, tx, ty, bag.size * 0.6, (p - 0.38) / 0.62);
    const lift = p > 0.5 ? Math.min(1, (p - 0.5) / 0.3) * s * 0.12 : 0;
    const press = p > 0.32 && p < 0.55 ? 1 : 0;
    drawHand(ctx, tx + (1 - e) * s * 0.5, ty + (1 - e) * s * 0.4 + lift, s, press, Math.min(u * 1.5, p > 1.0 ? 1 - (p - 1.0) / 0.3 : 1));
    return;
  }
  const a = cellCenter(L, step.from);
  let b;
  if (step.kind === 'merge') b = cellCenter(L, step.to);
  else {
    const c = cards.get(step.o);
    if (!c) return;
    b = { x: c.x + cardBox.w / 2, y: cardBox.y + cardBox.h / 2 };
  }
  const p = guide.t % 1.9;
  let x = a.x;
  let y = a.y;
  let press = 0;
  let alpha = 1;
  if (p < 0.3) {
    alpha = p / 0.3;
    press = p / 0.3;
  } else if (p < 1.3) {
    const u = (p - 0.3) / 1.0;
    const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
    x = a.x + (b.x - a.x) * e;
    y = a.y + (b.y - a.y) * e;
    press = 1;
  } else {
    x = b.x;
    y = b.y;
    press = Math.max(0, 1 - (p - 1.3) / 0.25);
    alpha = p < 1.55 ? 1 : 1 - (p - 1.55) / 0.35;
  }
  if (press > 0.5 && p >= 0.3) {
    ctx.save();
    ctx.globalAlpha = 0.6 * alpha;
    drawItem(ctx, step.tier, x, y, L.cs, time, 0, 0.9);
    ctx.restore();
  }
  drawHand(ctx, x + s * 0.02, y + s * 0.05, s, press, alpha);
}

/** Pop after a merge: squash small, overshoot, settle. */
function popScale(t) {
  if (t >= 0.45) return 1;
  const u = t / 0.45;
  return 1 - 0.45 * (1 - u) ** 2 * Math.cos(u * 9);
}

function drawFx(f) {
  const u = Math.min(1, f.t / (f.life || 0.6));
  ctx.save();
  if (f.kind === 'burst' && f.tier >= 6) {
    // prize pumpkin: golden rays, a ring and sparkles thrown wide
    const c = cellCenter(L, f.cell);
    ctx.globalAlpha = (1 - u) ** 1.2;
    ctx.translate(c.x, c.y);
    ctx.rotate(u * 0.8);
    ctx.fillStyle = COL.sunGlow;
    for (let i = 0; i < 10; i++) {
      ctx.rotate(TAU / 10);
      ctx.beginPath();
      ctx.moveTo(0, -L.cs * 0.15);
      ctx.lineTo(L.cs * 0.09, -L.cs * (0.5 + u * 0.7));
      ctx.lineTo(-L.cs * 0.09, -L.cs * (0.5 + u * 0.7));
      ctx.closePath();
      ctx.fill();
    }
    ctx.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
    ctx.strokeStyle = COL.star;
    ctx.lineWidth = L.cs * 0.07 * (1 - u);
    ctx.beginPath();
    ctx.arc(c.x, c.y, L.cs * (0.25 + 0.7 * u), 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + 0.3;
      const d = L.cs * (0.3 + 0.9 * Math.sqrt(u));
      ctx.fillStyle = i % 2 ? COL.star : COL.sparkle;
      ctx.beginPath();
      ctx.arc(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d + u * u * L.cs * 0.4, L.cs * 0.05 * (1 - u * 0.6), 0, TAU);
      ctx.fill();
    }
  } else if (f.kind === 'dust') {
    // a seed lands: little puffs of soil to both sides
    const c = cellCenter(L, f.cell);
    ctx.fillStyle = COL.moundLight;
    ctx.globalAlpha = 0.7 * (1 - u);
    for (let i = 0; i < 5; i++) {
      const side = i % 2 ? 1 : -1;
      const k = 0.5 + (i >> 1) * 0.35;
      ctx.beginPath();
      ctx.arc(c.x + side * L.cs * (0.12 + u * 0.3 * k), c.y + L.cs * (0.18 - u * 0.12 * k), L.cs * (0.04 + u * 0.05), 0, TAU);
      ctx.fill();
    }
  } else if (f.kind === 'burst' || f.kind === 'weeds') {
    const c = cellCenter(L, f.cell);
    ctx.globalAlpha = (1 - u) ** 1.5;
    if (f.kind === 'burst') {
      ctx.strokeStyle = COL.burst;
      ctx.lineWidth = L.cs * 0.05 * (1 - u);
      ctx.beginPath();
      ctx.arc(c.x, c.y, L.cs * (0.2 + 0.4 * u), 0, TAU);
      ctx.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + (f.tier || 0);
      const d = L.cs * (0.22 + 0.38 * Math.sqrt(u));
      ctx.fillStyle = f.kind === 'weeds' ? (i % 2 ? COL.weed : COL.mound) : i % 2 ? COL.flower : COL.sparkle;
      ctx.beginPath();
      ctx.arc(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d + (f.kind === 'weeds' ? u * u * L.cs * 0.3 : 0), L.cs * 0.035 * (1 - u * 0.7), 0, TAU);
      ctx.fill();
    }
  } else if (f.kind === 'deliver') {
    const c = cards.get(f.o) || leaving.find((l) => l.o === f.o);
    const tx = (c ? c.x : ui.w / 2) + cardBox.h * 0.5;
    const ty = cardBox.y + cardBox.h * 0.48;
    const v = Math.min(1, f.t / 0.32);
    const e = 1 - (1 - v) ** 2;
    if (v < 1) drawItem(ctx, f.tier, f.x + (tx - f.x) * e, f.y + (ty - f.y) * e - Math.sin(Math.PI * v) * L.cs * 0.4, L.cs, time, 0, 1 - 0.3 * e);
    else {
      ctx.globalAlpha = 1 - (f.t - 0.32) / 0.28;
      drawCoin(ctx, tx, ty - (f.t - 0.32) * cardBox.h * 2, ui.fs * 0.5);
    }
  } else if (f.kind === 'text') {
    ctx.globalAlpha = 1 - f.t;
    const pop = f.t < 0.15 ? 0.7 + (f.t / 0.15) * 0.4 : f.t < 0.25 ? 1.1 - ((f.t - 0.15) / 0.1) * 0.1 : 1;
    const y = f.y - f.t * ui.fs * 1.5;
    if (f.small) {
      // combo: bold pumpkin letters with a dark outline
      ctx.font = `900 ${Math.round(ui.fs * 1.15 * pop)}px system-ui, "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = ui.fs * 0.3;
      ctx.strokeStyle = COL.titleLine;
      ctx.strokeText(f.text, f.x, y);
      ctx.fillStyle = COL.titleLight;
      ctx.fillText(f.text, f.x, y);
    } else drawText(ctx, f.text, f.x, y, ui.fs * pop, 'center');
  }
  ctx.restore();
}

function drawConfetti() {
  for (const p of confetti) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(1, 0.55 + 0.45 * Math.sin(time * 6 + p.rot)); // tumbling
    ctx.fillStyle = p.col;
    ctx.beginPath();
    if (p.leaf) ctx.ellipse(0, 0, p.s, p.s * 0.45, 0, 0, TAU);
    else ctx.arc(0, 0, p.s * 0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function draw() {
  ctx.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
  if (screen === 'title') {
    drawBackdrop(ctx, ui, null);
    if (HORROR) Night.overlay(ctx, ui, time);
    const info = { total: totalStars(), max: N * 3, coins: progress.coins, ready: idleCoins(progress.farm, Date.now()).coins, level: continueLevel() + 1 };
    buttons = drawTitle(ctx, ui, TXT, { ...info, muted: progress.muted }, time, hotButton);
    return;
  }
  if (screen === 'select') {
    drawBackdrop(ctx, ui, null);
    if (HORROR) Night.overlay(ctx, ui, time);
    buttons = drawSelect(ctx, ui, TXT, { stars: progress.stars, unlocked: unlockedCount(), total: totalStars(), max: N * 3, current: continueLevel(), t: screenT }, hotButton);
    return;
  }
  if (screen === 'farm') {
    drawBackdrop(ctx, ui, null);
    if (HORROR) Night.overlay(ctx, ui, time);
    const idle = idleCoins(progress.farm, Date.now());
    buttons = drawFarmScreen(ctx, ui, TXT, { coins: progress.coins, owned: progress.farm.owned, idle, rate: farmRate(progress.farm.owned), time, pops: farmPops }, hotButton);
    const c = buttons.find((b) => b.id === 'collect');
    for (const f of farmFx) {
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.2);
      drawText(ctx, f.text, c.x + c.w / 2, c.y - ui.fs * (0.6 + f.t * 1.6), ui.fs * 1.2, 'center');
      ctx.globalAlpha = 1;
    }
    return;
  }
  drawGame();
}

function resultCard() {
  const t = Math.max(0, ending.t - 0.6);
  const icons = [
    { id: 'home', icon: 'home' },
    { id: 'levels', icon: 'grid' },
  ];
  if (ending.kind === 'won') {
    const last = levelIndex + 1 >= N;
    return {
      title: TXT.won,
      sub: last ? TXT.allDone : `${TXT.level} ${levelIndex + 1} · ${game.level.name}`,
      stars: ending.stars,
      info: `${TXT.time} ${clock(game.time)}`,
      coins: ending.coins,
      badge: ending.best ? TXT.newBest : null,
      buttons: [...icons, { id: 'retry', icon: 'retry' }, last ? { id: 'levels', label: TXT.levels, icon: 'grid', kind: 'main' } : { id: 'next', label: TXT.next, icon: 'next', kind: 'main' }],
      t,
    };
  }
  return {
    title: TXT.full,
    bad: true,
    sub: TXT.fullInfo,
    stars: null,
    info: `${TXT.time} ${clock(game.time)}`,
    coins: ending.coins,
    buttons: [...icons, { id: 'retry', label: TXT.tryAgain, icon: 'retry', kind: 'main' }],
    t,
  };
}

function pauseCard() {
  return {
    title: TXT.paused,
    sub: `${TXT.level} ${levelIndex + 1} · ${game.level.name}`,
    stars: null,
    buttons: [
      { id: 'home', icon: 'home' },
      { id: 'levels', icon: 'grid' },
      { id: 'retry', icon: 'retry' },
      { id: 'resume', label: TXT.resume, icon: 'play', kind: 'main' },
    ],
    t: pauseT,
  };
}

function drawGame() {
  // the board jolts when the patch overflows (and a little for a prize pumpkin)
  const jig = shake > 0 ? Math.sin(time * 52) * L.cs * 0.12 * shake * shake : 0;
  if (jig) {
    ctx.fillStyle = COL.grassBottom;
    ctx.fillRect(0, 0, ui.w, ui.h);
    ctx.save();
    ctx.translate(jig, Math.cos(time * 41) * jig * 0.4);
  }
  drawBackdrop(ctx, ui, L);
  // highlights while dragging: same plants glow, the cell under the pointer shows what a drop would do
  const dragTier = drag ? game.cells[drag.from] : 0;
  if (drag) {
    const under = cellAt(L, drag.x, drag.y);
    for (let i = 0; i < game.cells.length; i++) {
      if (i === drag.from) continue;
      if (i === under) drawCellMark(ctx, L, i, canMerge(game, drag.from, i) ? 'merge' : 'target', time);
      else if (canMerge(game, drag.from, i)) drawCellMark(ctx, L, i, 'hint', time);
    }
  } else if (!ending && hover >= 0 && movable(game.cells[hover])) drawCellMark(ctx, L, hover, 'target', time);
  for (let i = 0; i < game.cells.length; i++) {
    if (!game.cells[i] || (drag && drag.from === i)) continue;
    const c = cellCenter(L, i);
    const v = vis[i];
    if (v.fly < 1) {
      const e = 1 - (1 - v.fly) ** 2;
      const x = c.x + v.fx0 * (1 - e) * L.cs;
      const y = c.y + v.fy0 * (1 - e) * L.cs - Math.sin(Math.PI * v.fly) * L.cs * 0.9;
      drawItem(ctx, game.cells[i], x, y, L.cs, time, v.phase, 0.55 + 0.45 * e);
    } else drawItem(ctx, game.cells[i], c.x + v.ox * L.cs, c.y + v.oy * L.cs, L.cs, time, v.phase, popScale(v.pop));
  }
  // order cards
  const over = drag ? cardAt(drag.x, drag.y) : -1;
  for (const l of leaving) {
    const o = game.orders[l.o];
    drawOrderCard(ctx, cardRect(l.x), o, { a: l.t < 0.45 ? 1 : 1 - (l.t - 0.45) / 0.45, bump: Math.max(0, 1 - l.t * 3), t: time });
  }
  for (const o of shownOrders(game)) {
    const c = cards.get(o);
    if (!c) continue;
    const match = dragTier && canDeliver(game, drag.from, o);
    drawOrderCard(ctx, cardRect(c.x), game.orders[o], { a: Math.max(0, c.a), glow: match, over: match && over === o, bump: c.bump, t: time });
  }
  const every = rainEvery(game);
  const due = every < Infinity && !ending ? 1 - game.rainT / every : null; // how close the next rain drop is
  const wobble = due !== null && due > 0.82 ? (due - 0.82) / 0.18 : 0;
  drawSack(ctx, bag.x, bag.y, bag.size, due, time, bag.squash, Math.max(bag.shake, wobble * 0.35), emptyCells(game).length <= 2);
  for (const f of fx) drawFx(f);
  if (jig) ctx.restore();
  if (HORROR) Night.overlay(ctx, ui, time);
  const step = showGuide() ? guideStep(game) : null;
  if (drag) drawItem(ctx, dragTier, drag.x - drag.gx, drag.y - drag.gy, L.cs, time, vis[drag.from].phase, 1.12, L.cs * 0.08);
  // HUD: level, name, coins and the clock at the top left; restart and pause at the top right
  const fs = ui.fs;
  const S = ui.safe;
  const hx = S.left + fs; // HUD inside the safe area
  const hy = S.top;
  drawText(ctx, `${TXT.level} ${levelIndex + 1}`, hx, hy + fs * 0.8, fs);
  drawText(ctx, game.level.name, hx, hy + fs * 2.1, fs * 0.8, 'left', true);
  const bump = 1 + 0.35 * Math.sin(Math.PI * coinBump) * coinBump;
  drawCoin(ctx, hx + fs * 0.55, hy + fs * 4.05, fs * 0.55 * bump);
  drawText(ctx, String(hudCoins), hx + fs * 1.4, hy + fs * 3.5 - (bump - 1) * fs * 0.5, fs * bump);
  drawText(ctx, `${TXT.time} ${clock(game.time)}`, hx, hy + fs * 4.9, fs * 0.85, 'left', true);
  const tip = step ? step.text : !ending && tipFor(game, weedsPulled, levelIndex === FIRST_RAIN_LEVEL);
  const by = ui.h - S.bottom;
  const tipW = ui.w - S.left - S.right;
  if (tip) drawTip(ctx, { ...ui, w: tipW }, tip, ui.cx, by - fs * 1.25, fs * 0.85);
  else {
    const hint = game.cells.some((t, i) => t && shownOrders(game).some((o) => canDeliver(game, i, o))) ? TXT.orderHint : TXT.dragHint;
    // shrink the hint line until it fits a narrow phone
    ctx.font = `800 ${Math.round(fs * 0.8)}px system-ui, "Segoe UI", sans-serif`;
    const hs = Math.min(fs * 0.8, (fs * 0.8 * tipW * 0.92) / ctx.measureText(hint).width);
    drawText(ctx, hint, ui.cx, by - fs * 1.3 - hs * 0.5, hs, 'center', true);
  }
  if (step) drawGuide(step); // over the tip line, so the hand is never hidden
  const bar = drawGameButtons(ctx, ui, progress.muted, hotButton);
  if (HORROR) Scare.draw(ctx, ui, ending);
  buttons = !paused && !ending ? bar : [];
  if (paused) buttons = drawCard(ctx, ui, pauseCard(), hotButton);
  else if (ending && ending.t > 0.6) buttons = drawCard(ctx, ui, resultCard(), hotButton);
  drawConfetti();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// for testing from the console / scripts
if (import.meta.env.DEV) {
  // every sound effect is logged with its name, so tests can check what played
  const soundLog = [];
  for (const k of Object.keys(sfx)) {
    const f = sfx[k];
    sfx[k] = (...args) => {
      soundLog.push(k);
      return f(...args);
    };
  }
  window.__pm = {
    soundLog,
    get game() {
      return game;
    },
    get layout() {
      return L;
    },
    get bag() {
      return bag;
    },
    get level() {
      return levelIndex;
    },
    get ending() {
      return ending;
    },
    get screen() {
      return screen;
    },
    get paused() {
      return paused;
    },
    get buttons() {
      return buttons;
    },
    progress,
    press,
    save: saveProgress,
    /** pretend the farm's coins started counting `hours` ago */
    farmAgo(hours) {
      progress.farm.since = Date.now() - hours * 3600 * 1000;
    },
    get guide() {
      return showGuide() ? guideStep(game) : null;
    },
    cardCenter(o) {
      const c = cards.get(o);
      return c ? { x: c.x + cardBox.w / 2, y: cardBox.y + cardBox.h / 2 } : null;
    },
    load: loadLevel,
    cellCenter: (i) => cellCenter(L, i),
    WEED,
  };
}
