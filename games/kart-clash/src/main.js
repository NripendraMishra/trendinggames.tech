import './style.css';
import { COL, TXT, HORROR } from './theme.js';
import * as Night from './horror.js';
import * as Scare from './horror-scare.js';
import { ARENAS } from './arena.js';
import { DT, P, speed, damage } from './sim.js';
import { MATCH_TIME, WIN_PLACES, createMatch, stepMatch, standings, placeOf } from './match.js';
import { drawGround, drawShadows, drawObstacles, drawCones } from './render.js';
import { drawKart, drawHusk } from './kart.js';
import { drawBoxes, drawOils, drawShield } from './pickups.js';
import { drawTags, drawYouRing, drawHud, RESULTS_AT } from './hud.js';
import { createFx, stepFx, updateFx, drawSkids, drawSmoke, drawSparks, drawSpeedLines } from './fx.js';
import { PAINTS, DECALS, botColors, loadProgress, saveProgress, recordMatch, buyOrUse, openCount } from './garage.js';
import { hitButton, drawTitle, drawArenas, drawGarage, drawResults, drawPause, drawGameButtons, lookOf } from './ui.js';
import * as sound from './sound.js';
import * as Touch from './touch.js';
import * as Track from './track.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const N = ARENAS.length;

const ui = { w: 0, h: 0, dpr: 1, safe: { top: 0, right: 0, bottom: 0, left: 0 } };
/** The screen inside the safe-area insets (notch, rounded corners, home bar): where the HUD and controls go. */
const area = () => ({ x: ui.safe.left, y: ui.safe.top, w: ui.w - ui.safe.left - ui.safe.right, h: ui.h - ui.safe.top - ui.safe.bottom });
const touch = Touch.createTouch();
let match, world, player, fx;
let time = 0;
let acc = 0; // sim time not yet stepped
// camera: follows the player like a camera operator, a little late, with room ahead of the kart
const cam = { x: 0, y: 0, z: 1, kick: 0 }; // kick = a short punch-in when the player knocks someone out
const CAM_LAG = 0.28; // seconds
const CAM_LEAD = 0.34; // seconds of travel kept ahead of the kart
// hit-stop: the match stands still for a moment when the player knocks someone out or is wrecked
const HOLD_KO = 0.07;
const HOLD_WRECK = 0.13;
let hold = 0;
let scared = false; // horror: the jump scare for this match has started

// ---------- saved progress ----------
const SAVE_KEY = TXT.saveKey;
const progress = loadProgress(SAVE_KEY);
const save = () => saveProgress(SAVE_KEY, progress);
sound.setMuted(!!progress.muted);
const look = () => lookOf(progress.paint, progress.decal);
/** Is there something in the garage the player can buy right now? (a "!" on the Garage button) */
const canBuy = () => [...PAINTS.filter((x) => !progress.paints.includes(x.id)), ...DECALS.filter((x) => !progress.decals.includes(x.id))].some((x) => x.price <= progress.coins);

// ---------- screens ----------
let screen = 'title'; // title | arenas | garage | game
let screenT = 0; // seconds on this screen (pop-in animations)
let demo = false; // the match behind the menus: bots only, the player's kart driven by a bot
let paused = false;
let pauseT = 0;
let result = null; // the results card once a match has been booked
let buttons = []; // what can be clicked right now
let hot = null; // the button under the pointer
let arenaNo = progress.last; // the arena being played (0-based)
let arenaSel = progress.last; // the highlighted tile on the arena select
const garage = { row: 'paint', paint: progress.paint, decal: progress.decal };

/** New match. opts as createMatch, plus arena = an arena number (0-based). */
function newMatch(opts = {}) {
  if (typeof opts.arena === 'number') arenaNo = opts.arena;
  match = createMatch({ look: look(), botColors: botColors(progress.paint), ...opts, arena: ARENAS[arenaNo] });
  world = match.world;
  player = match.player;
  fx = createFx();
  cam.x = player.x;
  cam.y = player.y;
  cam.z = baseZoom();
  acc = 0;
  hold = 0;
  result = null;
  paused = false;
  scared = false;
  Touch.release(touch);
  if (HORROR) Scare.reset();
}

/** The menus run a bots-only match on the arena "Play" would start, with the player's own kart in it. */
function startDemo() {
  demo = true;
  newMatch({ arena: progress.last, playerBot: 'normal', look: look() });
  match.count = 0.5;
}

function go(to) {
  if (to !== 'game' && (!demo || screen === 'game')) startDemo();
  if (to === 'garage') Object.assign(garage, { row: 'paint', paint: progress.paint, decal: progress.decal });
  if (to === 'arenas') arenaSel = Math.min(arenaNo, openCount(progress) - 1);
  screen = to;
  screenT = 0;
  hot = null;
  keys.clear();
  Touch.release(touch);
}

function play(arena) {
  if (arena >= openCount(progress)) return;
  demo = false;
  progress.last = arena;
  save();
  newMatch({ arena });
  Track.levelStart(arena + 1);
  go('game');
}

function setPaused(p) {
  if (screen !== 'game' || match.phase === 'end') return;
  if (p === paused) return;
  paused = p;
  pauseT = 0;
  keys.clear();
  Touch.release(touch);
  if (p) sound.sfx.pause();
  else sound.sfx.resume();
}

/** The match just ended: pay the coins, open the next arena, remember the best place. */
function bookMatch() {
  const st = match.result || standings(match);
  const place = placeOf(match, player);
  const r = recordMatch(progress, arenaNo, place, player.ko, WIN_PLACES);
  Track.levelEnd(arenaNo + 1, r.won, { place, kos: player.ko });
  save();
  result = {
    st, me: player, place, won: r.won, coins: r.coins, unlocked: r.unlocked,
    allWon: r.won && r.firstWin && progress.won >= N && arenaNo === N - 1,
    hasNext: r.won && arenaNo + 1 < openCount(progress),
    t0: world.t,
  };
}

function press(id) {
  if (id === 'mute') {
    progress.muted = !progress.muted;
    save();
    sound.setMuted(progress.muted);
    if (!progress.muted) sound.sfx.click();
    return;
  }
  if (['play', 'arenas', 'garage', 'back', 'restart', 'retry', 'next'].includes(id)) sound.sfx.click();
  if (id === 'play') return play(progress.last);
  if (id === 'arenas') return go('arenas');
  if (id === 'garage') return go('garage');
  if (id === 'back') return go(screen === 'garage' || screen === 'arenas' ? 'title' : 'arenas');
  if (id === 'pause') return setPaused(true);
  if (id === 'resume') return setPaused(false);
  if (id === 'restart' || id === 'retry') return play(arenaNo);
  if (id === 'next') return play(Math.min(arenaNo + 1, openCount(progress) - 1));
  if (id.startsWith('arena:')) {
    const i = +id.slice(6);
    if (i < openCount(progress)) {
      sound.sfx.click();
      play(i);
    } else sound.sfx.nope();
    return;
  }
  if (id.startsWith('paint:') || id.startsWith('decal:')) {
    const kind = id.slice(0, 5), item = id.slice(6);
    // a second click on the one being tried buys / puts it on
    if (garage.row === kind && garage[kind] === item) return press('action');
    sound.sfx.tick();
    garage.row = kind;
    garage[kind] = item;
    // the other row goes back to what is in use if it was only being tried
    const other = kind === 'paint' ? 'decal' : 'paint';
    if (!progress[other + 's'].includes(garage[other])) garage[other] = progress[other];
    return;
  }
  if (id === 'action') {
    const kind = garage.row, item = garage[kind];
    const owned = progress[kind + 's'].includes(item);
    if (owned && progress[kind] === item) return sound.sfx.nope(); // already in use
    if (buyOrUse(progress, kind, item)) {
      if (owned) sound.sfx.equip();
      else sound.sfx.buy();
      save();
      if (demo) Object.assign(player, look()); // the kart in the demo behind the menus too
    } else sound.sfx.nope(); // not enough coins
  }
}

// ---------- input ----------
const keys = new Set();
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift', ShiftLeft: 'drift', ShiftRight: 'drift',
};
const USE_KEYS = new Set(['KeyE', 'KeyQ', 'KeyX', 'ControlLeft', 'ControlRight']);
let useQueued = false; // a power-up press waiting for the next sim step

/** Arrow keys on the arena grid / the garage rows. */
function moveSel(dx, dy) {
  if (screen === 'arenas') {
    const cols = ui.w >= ui.h ? 4 : 2;
    const open = openCount(progress);
    const to = arenaSel + dx + dy * cols;
    if (to >= 0 && to < open) {
      if (to !== arenaSel) sound.sfx.tick();
      arenaSel = to;
    } else sound.sfx.nope();
    return;
  }
  if (screen === 'garage') {
    if (dy) {
      const row = dy < 0 ? 'paint' : 'decal';
      if (row !== garage.row) press(`${row}:${progress[row]}`);
      return;
    }
    const list = garage.row === 'paint' ? PAINTS : DECALS;
    const i = list.findIndex((x) => x.id === garage[garage.row]);
    const to = Math.max(0, Math.min(list.length - 1, i + dx));
    if (to !== i) press(`${garage.row}:${list[to].id}`);
  }
}

addEventListener('keydown', (e) => {
  const code = e.code;
  const ok = code === 'Enter' || code === 'NumpadEnter' || (code === 'Space' && screen !== 'game');
  const esc = code === 'Escape';
  const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[code];
  if (code === 'KeyM') {
    if (!e.repeat) press('mute');
    return;
  }
  if (screen !== 'game') {
    if (ok || esc || arrow || code === 'Space') e.preventDefault();
    if (e.repeat && !arrow) return;
    if (screen === 'title') {
      if (ok) press('play');
      else if (code === 'KeyA') press('arenas');
      else if (code === 'KeyG') press('garage');
    } else if (screen === 'arenas') {
      if (esc) press('back');
      else if (ok) press(`arena:${arenaSel}`);
      else if (arrow) moveSel(...arrow);
    } else if (screen === 'garage') {
      if (esc) press('back');
      else if (ok) press('action');
      else if (arrow) moveSel(...arrow);
    }
    return;
  }
  // in a match
  if (result) {
    if (ok || esc || code === 'KeyR' || code === 'KeyG') e.preventDefault();
    if (e.repeat || world.t - result.t0 < 0.8) return;
    if (ok) press(result.hasNext ? 'next' : 'retry');
    else if (code === 'KeyR') press('retry');
    else if (code === 'KeyG') press('garage');
    else if (esc) press('back');
    return;
  }
  if (esc || code === 'KeyP') {
    e.preventDefault();
    if (!e.repeat) setPaused(!paused);
    return;
  }
  if (paused) {
    if (ok) {
      e.preventDefault();
      setPaused(false);
    } else if (code === 'KeyR') play(arenaNo);
    return;
  }
  if (code === 'Enter' || code === 'NumpadEnter' || USE_KEYS.has(code)) {
    e.preventDefault();
    if (!e.repeat && match.phase !== 'end') useQueued = true;
    return;
  }
  const k = KEYMAP[code];
  if (!k) return;
  keys.add(k);
  e.preventDefault();
});
addEventListener('keyup', (e) => {
  const k = KEYMAP[e.code];
  if (k) keys.delete(k);
});
addEventListener('blur', () => keys.clear());
// leaving the tab pauses a match
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'game' && !paused && match.phase !== 'end') setPaused(true);
});

const buttonAt = (x, y) => buttons.find((b) => hitButton(b, x, y));
/** Touches drive the kart only in a running match (not on cards or menus). */
const driving = () => screen === 'game' && !demo && !paused && !result && match.phase !== 'end';
canvas.addEventListener('pointerdown', (e) => {
  const b = buttonAt(e.clientX, e.clientY);
  if (b) press(b.id);
  else if (e.pointerType === 'touch' && driving() && Touch.down(touch, e.pointerId, e.clientX, e.clientY, area())) e.preventDefault();
  if (e.pointerType === 'touch') touch.on = true;
});
for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, (e) => Touch.up(touch, e.pointerId));
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') {
    Touch.move(touch, e.pointerId, e.clientX, e.clientY, area());
    return;
  }
  const b = buttonAt(e.clientX, e.clientY);
  hot = b ? b.id : null;
  const locked = b && b.id.startsWith('arena:') && +b.id.slice(6) >= openCount(progress);
  canvas.style.cursor = b && !locked ? 'pointer' : 'default';
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

let scripted = null; // DEV: tests drive the kart with an input object instead of keys
let zoomOverride = null; // DEV: a fixed camera zoom for overview shots
let frozen = false; // DEV: freeze the sim for screenshots
const playerInput = () =>
  scripted ||
  Touch.input(touch, player, area()) || { up: keys.has('up'), down: keys.has('down'), left: keys.has('left'), right: keys.has('right'), drift: keys.has('drift') };

// ---------- layout ----------
const baseZoom = () => Math.min(ui.w, ui.h) / 680;

function resize() {
  ui.dpr = Math.min(2, window.devicePixelRatio || 1);
  ui.w = window.innerWidth;
  ui.h = window.innerHeight;
  canvas.width = Math.round(ui.w * ui.dpr);
  canvas.height = Math.round(ui.h * ui.dpr);
  ui.safe = safeInsets();
  Touch.layout(touch, area());
}

/** Safe-area insets in CSS px, read through a hidden probe element. */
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

// DEV: ?arena=3 in the URL skips the title and starts arena 3 (opened if it was locked)
const devArena = import.meta.env.DEV ? +new URLSearchParams(location.search).get('arena') : 0;
if (devArena >= 1 && devArena <= N) {
  progress.won = Math.max(progress.won, devArena - 1);
  play(devArena - 1);
} else startDemo();

// ---------- update ----------
function updateCamera(dt) {
  const k = player;
  let lx = k.vx * CAM_LEAD, ly = k.vy * CAM_LEAD;
  const ll = Math.hypot(lx, ly);
  if (ll > 220) {
    lx *= 220 / ll;
    ly *= 220 / ll;
  }
  const f = 1 - Math.exp(-dt / CAM_LAG);
  cam.x += (k.x + lx - cam.x) * f;
  cam.y += (k.y + ly - cam.y) * f;
  // zoom out a touch at speed, so there is more to see ahead
  const zt = baseZoom() * (1 - 0.1 * Math.min(1, speed(k) / P.maxSpeed));
  cam.kick *= Math.exp(-dt / 0.14);
  cam.z += (zt - cam.z) * (1 - Math.exp(-dt / 0.6));
  if (zoomOverride) cam.z = zoomOverride;
  // keep the view over the arena (a strip of the outside may show at the edges)
  const a = world.arena, m = 300;
  const hw = ui.w / 2 / cam.z, hh = ui.h / 2 / cam.z;
  cam.x = a.w + 2 * m > hw * 2 ? Math.min(Math.max(cam.x, hw - m), a.w + m - hw) : a.w / 2;
  cam.y = a.h + 2 * m > hh * 2 ? Math.min(Math.max(cam.y, hh - m), a.h + m - hh) : a.h / 2;
}

function update(dt) {
  time += dt;
  screenT += dt;
  if (paused) pauseT += dt;
  if (!frozen && !paused) {
    if (hold > 0) hold = Math.max(0, hold - dt);
    else runSim(dt);
    if (demo) {
      fx.shake = 0; // the demo is scenery: no shaking, no red flash
      fx.hurt = 0;
      if (match.phase === 'end' && world.t - match.endAt > 2) startDemo();
    } else if (match.phase === 'end' && !result) {
      if (HORROR && !scared && placeOf(match, player) > WIN_PLACES) {
        scared = true;
        Scare.begin(ui);
      }
      const wait = HORROR && Scare.hold(dt); // the LOST card waits for the scare
      if (!wait && world.t - match.endAt >= RESULTS_AT) bookMatch();
    }
    updateCamera(dt);
  }
  updateSound(dt);
}

function runSim(dt) {
  acc += dt;
  let n = 0;
  while (acc >= DT && n < 5) {
    const inp = demo ? {} : playerInput();
    if (touch.use) {
      touch.use = false;
      if (!demo && match.phase !== 'end') useQueued = true;
    }
    stepMatch(match, useQueued && !demo ? { ...inp, use: true } : inp);
    useQueued = false;
    stepFx(fx, world, DT);
    safe(sound.onEvents, world, demo);
    acc -= DT;
    n++;
    if (!demo) {
      for (const e of world.events) {
        if (e.type !== 'ko') continue;
        if (e.by === 0) {
          hold = Math.max(hold, HOLD_KO);
          cam.kick = 0.07;
        }
        if (e.kart === 0) hold = Math.max(hold, HOLD_WRECK);
      }
      if (hold > 0) {
        acc = DT * 0.999; // show this step's poses while the match stands still
        return;
      }
    }
  }
  if (n === 5) acc = 0; // fell far behind (tab was hidden): drop the backlog
  updateFx(fx, dt);
}

/** A fault in the sound must never stop the game loop. */
function safe(f, ...args) {
  try {
    f(...args);
  } catch (err) {
    if (import.meta.env.DEV) console.error(err);
  }
}

/** The loops follow the player's kart and the camera; the cues follow the match and the results card. */
function updateSound(dt) {
  const mode = screen !== 'game' || demo ? 'menu' : paused ? 'pause' : result ? 'results' : 'game';
  let throttle = 0.6; // the demo and bot-driven test karts
  if (!demo && !match.playerBrain) {
    const inp = playerInput();
    throttle = inp.throttle ?? (inp.up ? 1 : 0) - (inp.down ? 1 : 0);
  }
  if (paused || match.phase === 'end') throttle = 0;
  safe(sound.frame, dt, { mode, world, me: player, throttle, cam, halfW: ui.w / 2 / cam.z });
  if (screen === 'game' && !demo && !paused) safe(sound.matchCues, match);
  if (result) safe(sound.resultCues, result, world.t - result.t0);
}

// ---------- draw ----------
const lerpAngle = (a, b, u) => a + (((((b - a) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * u;

function drawWorld() {
  const { w, h, dpr } = ui;
  const u = frozen || paused ? 1 : acc / DT; // how far we are between the last step and the next one
  let sx = 0, sy = 0;
  if (fx.shake > 0.02) {
    sx = (Math.random() - 0.5) * fx.shake * 16;
    sy = (Math.random() - 0.5) * fx.shake * 16;
  }
  const z = cam.z * (1 + cam.kick), cx = cam.x + sx, cy = cam.y + sy;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = COL.outsides[world.arena.outside].base;
  ctx.fillRect(0, 0, w, h);
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (w / 2 - cx * z), dpr * (h / 2 - cy * z));
  const view = { x0: cx - w / 2 / z, y0: cy - h / 2 / z, x1: cx + w / 2 / z, y1: cy + h / 2 / z };

  const a = world.arena;
  drawGround(ctx, a, view, time);
  drawSkids(ctx, fx);
  drawOils(ctx, world, time);
  drawShadows(ctx, a);
  drawObstacles(ctx, world, time);
  drawBoxes(ctx, world, time);
  drawCones(ctx, world.cones);
  drawSmoke(ctx, fx);
  for (const k of world.karts) if (k.out > 0) drawHusk(ctx, k);
  const poses = world.karts.map((k) => ({ ...k, x: k.px + (k.x - k.px) * u, y: k.py + (k.y - k.py) * u, a: lerpAngle(k.pa, k.a, u) }));
  if (!demo) drawYouRing(ctx, poses[0], time);
  // the player's kart last, so it is always on top
  for (const k of [...poses.slice(1), poses[0]]) {
    if (k.out > 0) continue;
    if (k.ghost > 0) ctx.globalAlpha = Math.sin(time * 28) > 0 ? 0.75 : 0.35;
    drawKart(ctx, k, time);
    ctx.globalAlpha = 1;
    drawShield(ctx, k, time);
  }
  drawSparks(ctx, fx);
  if (HORROR) {
    Night.drawNight(ctx, { ui, cam: { x: cx, y: cy, z }, world, poses, time, me: demo ? null : poses[0] });
    Night.drawFog(ctx, view, time);
  }
  if (!demo) drawTags(ctx, { karts: poses }, time);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (HORROR) {
    Night.drawOverlay(ctx, w, h, time, paused || frozen ? 0 : frameDt);
    if (Night.takeThunder()) safe(sound.thunder);
  }
}

function drawHelp() {
  const { w, h } = ui;
  const since = match.phase === 'count' ? 0 : MATCH_TIME - match.time;
  const helpA = match.phase === 'end' || paused ? 0 : Math.max(0, Math.min(1, (14 - since) / 1.5));
  if (helpA <= 0) return;
  ctx.globalAlpha = helpA;
  const fs = Math.max(13, Math.min(17, w / 64));
  const hu = Math.max(0.7, Math.min(1.4, Math.min(w, h) / 720)); // the HUD's scale: sit above its bottom panel
  const by = h - 100 * hu - fs * 1.1;
  ctx.font = `600 ${fs}px system-ui, sans-serif`;
  const help = touch.on ? TXT.helpTouch : TXT.helpKeys;
  let lines = [help];
  if (ctx.measureText(help).width > w - fs * 3) {
    // too wide (a phone): split at the middle-most " · "
    const parts = help.split(' · ');
    let best = 1, bd = Infinity;
    for (let i = 1; i < parts.length; i++) {
      const d = Math.abs(ctx.measureText(parts.slice(0, i).join(' · ')).width - ctx.measureText(parts.slice(i).join(' · ')).width);
      if (d < bd) [best, bd] = [i, d];
    }
    lines = [parts.slice(0, best).join(' · '), parts.slice(best).join(' · ')];
  }
  const tw = Math.min(w - fs, Math.max(...lines.map((l) => ctx.measureText(l).width)));
  const lh = fs * 1.3;
  // on a touch screen it sits above the DRIFT button and the HP panel, clear of the thumbs
  const top = (touch.on ? h - ui.safe.bottom - 150 * hu - fs : by) - (lines.length - 1) * lh;
  ctx.fillStyle = COL.tip;
  ctx.beginPath();
  ctx.roundRect(w / 2 - tw / 2 - fs, top - fs * 1.1, tw + fs * 2, fs * 2.2 + (lines.length - 1) * lh, fs * 1.1);
  ctx.fill();
  ctx.fillStyle = COL.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, w / 2, top + i * lh, w - fs * 2));
  ctx.globalAlpha = 1;
}

function draw() {
  drawWorld();
  if (screen === 'title') {
    buttons = drawTitle(ctx, ui, { arena: progress.last, coins: progress.coins, won: progress.won, canBuy: canBuy(), muted: !!progress.muted, t: screenT }, time, hot);
  } else if (screen === 'arenas') {
    buttons = drawArenas(ctx, ui, { best: progress.best, open: openCount(progress), sel: arenaSel, coins: progress.coins, t: screenT, dpr: ui.dpr }, hot);
  } else if (screen === 'garage') {
    buttons = drawGarage(ctx, ui, { ...garage, prog: progress }, time, hot);
  } else {
    // streaks at the edges while the player boosts
    if (!paused && player.out <= 0 && player.boost > 0) drawSpeedLines(ctx, ui.w, ui.h, Math.min(1, player.boost / 0.35), time);
    const A = area();
    ctx.save();
    ctx.translate(A.x, A.y);
    drawHud(ctx, A, match, fx, time, touch.on);
    ctx.restore();
    if (driving()) Touch.draw(ctx, touch, A, player, world.t, time);
    drawHelp();
    if (HORROR && !demo) Scare.draw(ctx, ui);
    buttons = [];
    if (result) buttons = drawResults(ctx, ui, { ...result, t: world.t - result.t0 }, hot);
    else if (paused) buttons = drawPause(ctx, ui, pauseT, hot);
    else if (match.phase !== 'end') buttons = drawGameButtons(ctx, ui, !!progress.muted, hot, area());
  }
}

let last = performance.now();
let frameDt = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  frameDt = dt;
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// for testing from the console / scripts
if (import.meta.env.DEV) {
  window.__kc = {
    get match() {
      return match;
    },
    get world() {
      return world;
    },
    get player() {
      return player;
    },
    get fx() {
      return fx;
    },
    get screen() {
      return screen;
    },
    get paused() {
      return paused;
    },
    get result() {
      return result;
    },
    get buttons() {
      return buttons;
    },
    get garage() {
      return garage;
    },
    progress,
    save,
    soundLog: sound.soundLog,
    bus: sound.busState,
    get hold() {
      return hold;
    },
    scare: HORROR ? Scare.state : null,
    touch,
    press,
    go,
    play,
    cam,
    P,
    /** Drive with { up, down, left, right, drift } or { throttle, steer, drift }; null gives control back to the keys. */
    drive(input) {
      scripted = input;
    },
    use() {
      useQueued = true;
    },
    /** New match on the current screen; opts as createMatch (seed, skill, time, playerBot...), arena = number (0-based). */
    reset(opts) {
      if (screen !== 'game') {
        demo = false;
        screen = 'game';
        screenT = 0;
      }
      newMatch(opts);
    },
    zoom(z) {
      zoomOverride = z;
    },
    /** Hurt kart id (DEV): damage(world, kart, amount, by). */
    hurt(id, amount, by = -1) {
      damage(world, world.karts[id], amount, by, 'test');
      for (const e of world.events) if (e.type === 'ko' && e.kart === id) match.feed.push({ t: world.t, by: e.by, kart: e.kart });
    },
    pause(p) {
      frozen = p;
    },
  };
}
