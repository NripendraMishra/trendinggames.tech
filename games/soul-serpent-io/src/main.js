// The page: which screen shows (title, party setup, online, play, pause, result), input → controls, the camera,
// drawing, and handing the sim's events to the feel (fx.js) and the sound (sound.js). An online game is the copy of
// a server room (connection.js), drawn and heard like an offline one.
// Behind the title and the setup a demo match runs, a bot at the player's controls (no sounds but the music).
import './style.css';
import { TXT, HORROR } from './theme.js';
import { DT, radiusOf } from './sim.js';
import { SOLO_TIME } from './match.js';
import { createGame, updateGame, MAX_PLAYERS } from './game.js';
import { SKILLS, createBrain, thinkBot } from './bots.js';
import { drawWorld, drawMood, lightning, toScreen, worldTransform } from './render.js';
import { createInput, soloControl, partyControl } from './input.js';
import * as Touch from './touch.js';
import { drawHud, drawOnlineHud, colorOf, HUD_TOP } from './hud.js';
import { hitButton, drawTitle, drawPartySetup, drawPause, drawPauseButton, drawSoundButton, drawSoloResult, drawPartyResult } from './ui.js';
import { drawOnlineSetup, drawConnecting, drawOnlineResult, drawNotice } from './ui.js';
import * as Connection from './connection.js';
import * as NameBox from './name-box.js';
import { nameOf } from './online.js';
import { rankOf } from './match.js';
import { createFx, fxEvents, updateFx, drawFx, drawWords, shakeOffset } from './fx.js';
import * as Sound from './sound.js';
import * as Scare from './scare.js';
import * as Track from './track.js';
import { loadProgress, saveProgress, recordSolo } from './save.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const ui = { w: 0, h: 0, dpr: 1, safe: { top: 0, right: 0, bottom: 0, left: 0 } }; // safe = notch / home bar insets
const input = createInput(canvas);
const progress = loadProgress(TXT.saveKey);
Sound.setMuted(progress.muted);
const TICK_FROM = 10; // seconds left in a solo match when the clock starts ticking
const FRAME_MARGIN = 260; // world px kept around the players in the party camera
const CAM_LAG = 0.12; // seconds: the camera trails the head a little
const RESULT_DELAY = 1.4; // seconds between the match ending and the result card (to see what happened)
const DANGER_NEAR = 600; // world px: another snake's head closer than this to a player's speeds up the heartbeat
const NOTICE_TIME = 4; // seconds a notice shows

let screen = 'title'; // title | setup | online (name) | connecting | play | pause | result
let link = null; // the online link while connecting or playing online
let notice = null; // { text, until }: a short message over the game
let game = null;
let demoBrain = null; // the bot driving the demo snake behind the menus
let partySize = 2;
let result = null; // the solo result card's numbers
let overFor = 0; // seconds since the match ended
let buttons = [];
let hot = null; // id of the button under the pointer
let pointer = null;
const cam = { x: 0, y: 0, z: 1 };
let acc = 0;
let frozen = false; // DEV: stop the sim for screenshots
let fx = createFx();
let lastSecond = null; // the clock's last whole second, for the ticks

function resize() {
  ui.dpr = Math.min(devicePixelRatio || 1, 2);
  ui.w = innerWidth;
  ui.h = innerHeight;
  canvas.width = Math.round(ui.w * ui.dpr);
  canvas.height = Math.round(ui.h * ui.dpr);
  ui.safe = safeInsets();
}

/** Safe-area insets in CSS px (notch, rounded corners, home bar), read through a hidden probe element. */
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

// ---------- screens ----------
function showDemo() {
  game = createGame(1, Date.now() % 100000);
  fx = createFx();
  demoBrain = createBrain(SKILLS[2], game.world.random);
  aimCamera(1);
}

function startMatch(players) {
  leaveOnline();
  game = createGame(players, Date.now() % 100000);
  if (HORROR) game.roundBreak += Scare.RESULT_AT; // the round card still shows its full time after the scare
  fx = createFx();
  Object.assign(input, { mouseDown: false });
  Touch.release(input.touch);
  overFor = 0;
  lastSecond = null;
  screen = 'play';
  if (HORROR) Scare.reset();
  aimCamera(1);
  Track.matchStart(players);
}

function toMenu() {
  leaveOnline();
  screen = 'title';
  if (HORROR) Scare.reset();
  showDemo();
}

/** What each button (and its key) does. */
function press(id) {
  if (id !== 'sound') Sound.click();
  if (id === 'solo') startMatch(1);
  else if (id === 'online') screen = 'online';
  else if (id === 'join') joinOnline();
  else if (id === 'reconnect') reconnectOnline();
  else if (id === 'party') screen = 'setup';
  else if (id.startsWith('n')) partySize = Number(id.slice(1));
  else if (id === 'start') startMatch(partySize);
  else if (id === 'back' || id === 'menu') toMenu();
  else if (id === 'pause' && game.mode !== 'online') pause(); // an online room never stops
  else if (id === 'resume') screen = 'play';
  else if (id === 'again' && game.mode === 'online') againOnline();
  else if (id === 'restart' || id === 'again') startMatch(game.playerCount);
  else if (id === 'sound') toggleSound();
}

// ---------- online ----------
/** Play pressed with a name: the demo keeps running behind 'Finding a room…' until the room arrives. */
function joinOnline() {
  progress.name = NameBox.value();
  saveProgress(TXT.saveKey, progress);
  reconnectOnline();
}

/** Into a room under the saved name (also from the lost-link card). */
function reconnectOnline() {
  leaveOnline();
  link = Connection.connect(progress.name);
  screen = 'connecting';
}

/** Called every step while connecting: in a room → play it; no server → play solo instead, and say why. */
function watchConnecting() {
  if (link.status === 'playing') return startOnline();
  if (link.status !== 'failed') return;
  const { isFull } = link;
  link = null;
  Track.onlineUnavailable(isFull);
  startMatch(1);
  showNotice(isFull ? 'Online rooms are full right now. Playing against bots.' : 'Online play is not available right now. Playing against bots.');
}

function startOnline() {
  const { mirror } = link;
  game = { mode: 'online', playerCount: 1, world: mirror.world, players: [mirror.you], match: onlineMatch() };
  fx = createFx();
  Object.assign(input, { mouseDown: false });
  Touch.release(input.touch);
  overFor = 0;
  screen = 'play';
  if (HORROR) Scare.reset();
  aimCamera(1);
  Track.onlineStart();
}

/** An online life: it ends when your snake dies (or the link breaks). waiting = asked to play again, not back yet. */
const onlineMatch = () => ({ over: false, outcome: null, timeLeft: Infinity, isWaiting: false, bornAt: performance.now(), bestRank: null });

function againOnline() {
  if (link.status !== 'playing') return reconnectOnline(); // the link broke: Enter on that card reconnects
  Connection.playAgain(link);
  game.match = { ...onlineMatch(), isWaiting: true };
  fx = createFx();
  overFor = 0;
  screen = 'play';
  if (HORROR) Scare.reset();
}

function leaveOnline() {
  if (link) Connection.disconnect(link);
  link = null;
}

function showNotice(text) {
  notice = { text, until: performance.now() / 1000 + NOTICE_TIME };
}

function updateOnline(dt) {
  const { match, world } = game;
  const you = game.players[0];
  const control = screen === 'play' && you.alive ? soloControl(input, toScreen(cam, ui.w, ui.h, you.x, you.y), you.angle, ui) : { angle: null, boost: false };
  Connection.step(link, dt, control);
  if (match.isWaiting && you.alive) {
    Object.assign(match, { isWaiting: false, bornAt: performance.now() });
    Track.onlineStart();
  }
  const wasOver = match.over;
  if (!match.over && !match.isWaiting && (!you.alive || link.status === 'lost')) Object.assign(match, { over: true, outcome: 'lost' });
  if (you.alive && !match.over) match.bestRank = Math.min(match.bestRank ?? Infinity, rankOf(world, you));
  fxEvents(fx, world.events, game.players, true);
  updateFx(fx, dt, game.players);
  const scareNow = HORROR && !wasOver && match.over && link.status !== 'lost';
  if (scareNow) Scare.begin(true);
  Sound.soundEvents(world.events, game.players, cam, world.time);
  if (!wasOver && match.over && !scareNow) Sound.matchEnd('lost');
  if (HORROR) Scare.update(dt);
  aimCamera(1 - Math.exp(-dt / CAM_LAG));
  if (!match.over || screen === 'result') return;
  overFor += dt;
  const wait = link.status === 'lost' ? 0 : HORROR && Scare.isActive() ? Scare.RESULT_AT : RESULT_DELAY;
  if (overFor >= wait) finishOnline();
}

function finishOnline() {
  screen = 'result';
  const { match, world } = game;
  const you = game.players[0];
  result = {
    isLinkLost: link.status === 'lost',
    cause: you.deathCause,
    killerName: you.killerId === undefined || you.killerId < 0 ? '' : nameOf(link.mirror, you.killerId),
    length: Math.round(you.mass),
    kills: you.kills,
    bestRank: match.bestRank,
    of: world.snakes.length,
    time: (performance.now() - match.bornAt) / 1000,
  };
  Track.onlineEnd(result);
}

function pause() {
  screen = 'pause';
  Touch.release(input.touch); // fingers held as the game stops must not steer when it goes on
}

function toggleSound() {
  progress.muted = !progress.muted;
  Sound.setMuted(progress.muted);
  saveProgress(TXT.saveKey, progress);
}

// a hidden tab runs no frames while messages keep coming: catch up at once when it is shown again
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && link?.status === 'playing') Connection.resume(link);
});

const KEYS = {
  title: { Enter: 'solo', KeyP: 'party', KeyO: 'online' },
  online: { Enter: 'join', Escape: 'back' },
  connecting: { Escape: 'back' },
  setup: { Enter: 'start', Escape: 'back', Digit2: 'n2', Digit3: 'n3', Digit4: 'n4' },
  play: { Escape: 'pause', KeyP: 'pause' },
  pause: { Escape: 'resume', KeyP: 'resume', Enter: 'resume' },
  result: { Enter: 'again', Escape: 'menu' },
};
addEventListener('keydown', (e) => {
  if (NameBox.isTyping(e) && e.code !== 'Enter' && e.code !== 'Escape') return; // letters are the name, not keys
  if (e.code === 'KeyM' && !e.repeat) return toggleSound();
  const id = KEYS[screen][e.code];
  if (!id || e.repeat) return;
  if (id === 'n4' && MAX_PLAYERS < 4) return;
  e.preventDefault();
  press(id);
});
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const b = buttons.find((b) => hitButton(b, e.clientX, e.clientY));
  if (!b) return;
  Touch.up(input.touch, e.pointerId); // a finger on a button does not steer
  press(b.id);
});
canvas.addEventListener('pointermove', (e) => (pointer = { x: e.clientX, y: e.clientY }));

// ---------- camera ----------
/** Solo zoom: the short side of the screen shows about 640 world px, and a bit more as the snake grows. */
const soloZoom = (snake) => (Math.min(ui.w, ui.h) / 640) * (1 / (1 + (radiusOf(snake.mass) - radiusOf(10)) * 0.04));

/** k = how far the camera moves to its target this frame (1 = jump there). */
function aimCamera(k) {
  const target = game.mode === 'party' ? partyView() : soloView();
  cam.x += (target.x - cam.x) * k;
  cam.y += (target.y - cam.y) * k;
  cam.z += (target.z - cam.z) * (k === 1 ? 1 : k * 0.3);
}

const soloView = () => ({ x: game.players[0].x, y: game.players[0].y, z: soloZoom(game.players[0]) });

/**
 * Party: frames every living player (all of them once the round is decided), zooming out as they spread, never
 * closer than solo and never further out than the whole arena.
 */
function partyView() {
  const alive = game.players.filter((p) => p.alive);
  const who = alive.length ? alive : game.players;
  const xs = who.map((p) => p.x);
  const ys = who.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const h = ui.h - HUD_TOP;
  const fit = Math.min(ui.w / (x1 - x0 + FRAME_MARGIN * 2), h / (y1 - y0 + FRAME_MARGIN * 2));
  const whole = Math.min(ui.w, h) / (game.world.radius * 2 + 40);
  const z = Math.max(whole, Math.min(Math.min(ui.w, ui.h) / 760, fit));
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - HUD_TOP / 2 / z, z };
}

// ---------- update ----------
function update(dt) {
  if (screen === 'pause') return;
  if (screen === 'connecting') watchConnecting();
  if (game.mode === 'online') return updateOnline(dt);
  const playing = screen === 'play' || screen === 'result';
  const controls = playing ? playerControls() : demoControls();
  const world = game.world;
  const wasOver = game.match.over;
  const hadRound = !!game.match.roundResult;
  updateGame(game, dt, controls);
  fxEvents(fx, world.events, game.players, playing);
  updateFx(fx, dt, game.players);
  const scareNow = HORROR && playing && scareDue(wasOver, hadRound);
  if (scareNow) Scare.begin(game.mode === 'solo' || game.match.over);
  if (playing) matchSounds(world, wasOver, hadRound, scareNow);
  if (playing && !wasOver && game.match.over) Track.matchEnd(game);
  if (HORROR) Scare.update(dt);
  // a new round is a new world: the camera jumps to it instead of gliding across
  aimCamera(game.world === world ? 1 - Math.exp(-dt / CAM_LAG) : 1);
  if (!playing) {
    if (game.match.over) showDemo();
    return;
  }
  if (!game.match.over || screen === 'result') return;
  overFor += dt;
  if (overFor >= (HORROR && Scare.isActive() ? Scare.RESULT_AT : RESULT_DELAY)) finishMatch(); // the LOST card waits for the scare
}

/** Horror: the jump scare comes when the solo player dies, and at the end of every party round (user choice B). */
function scareDue(wasOver, hadRound) {
  const { match } = game;
  if (game.mode === 'solo') return !wasOver && match.over && match.outcome === 'lost';
  return !hadRound && !!match.roundResult;
}

/** The sounds of a real match: events, the last seconds' ticks, round and match ends (none over a scare). */
function matchSounds(world, wasOver, hadRound, scareNow) {
  const { match } = game;
  Sound.soundEvents(world.events, game.players, cam, world.time);
  const second = Math.ceil(match.timeLeft);
  if (game.mode === 'solo' && !match.over && second !== lastSecond && second <= TICK_FROM && second > 0) Sound.tick(second <= 3);
  lastSecond = second;
  if (scareNow) return;
  if (!wasOver && match.over) Sound.matchEnd(game.mode === 'solo' ? match.outcome : 'party');
  else if (!hadRound && match.roundResult && !match.over) Sound.matchEnd('survived');
}

function playerControls() {
  if (screen === 'result') return []; // the match is over: the snakes keep their last heading
  return game.players.map((p, i) => {
    if (game.mode === 'party') return partyControl(input, i, game.playerCount, p.angle, ui);
    return soloControl(input, toScreen(cam, ui.w, ui.h, p.x, p.y), p.angle, ui);
  });
}

function demoControls() {
  const p = game.players[0];
  if (p.alive) thinkBot(game.world, p, demoBrain, DT);
  return [{ angle: p.want, boost: p.boost }];
}

function finishMatch() {
  screen = 'result';
  if (game.mode !== 'solo') return;
  const { match, players, world } = game;
  const p = players[0];
  const length = Math.round(p.mass);
  const isNewBest = recordSolo(progress, match, length);
  saveProgress(TXT.saveKey, progress);
  result = { outcome: match.outcome, rank: match.rank, of: world.snakes.length, length, kills: p.kills, time: SOLO_TIME - match.timeLeft, isNewBest, cause: p.deathCause };
}

// ---------- draw ----------
/**
 * 0..1: how close trouble is to a player: another snake's head nearby, or the solo clock's last seconds.
 * null outside a match (no heartbeat in the menus).
 */
function dangerOf() {
  if ((screen !== 'play' && screen !== 'pause') || game.match.over) return null;
  let danger = 0;
  for (const p of game.players) {
    if (!p.alive) continue;
    for (const s of game.world.snakes) {
      if (s === p || !s.alive) continue;
      danger = Math.max(danger, 1 - Math.hypot(s.x - p.x, s.y - p.y) / DANGER_NEAR);
    }
  }
  if (game.mode === 'solo' && game.match.timeLeft <= TICK_FROM) danger = Math.max(danger, 0.6);
  return game.players.some((p) => p.alive) ? danger : 0;
}

function draw() {
  const now = performance.now() / 1000;
  // the shake moves the camera for this frame only
  const shake = shakeOffset(fx, now);
  const view = { ...cam, x: cam.x + shake.x / cam.z, y: cam.y + shake.y / cam.z };
  drawWorld(ctx, game.world, view, ui.w, ui.h, ui.dpr, now);
  worldTransform(ctx, view, ui.w, ui.h, ui.dpr);
  drawFx(ctx, fx);
  ctx.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
  drawWords(ctx, fx, (x, y) => toScreen(view, ui.w, ui.h, x, y));
  drawMood(ctx, ui.w, ui.h, now);
  Sound.soundFrame({ boosting: screen === 'play' && game.players.some((p) => p.alive && p.boosting), paused: screen === 'pause', danger: dangerOf(), flash: lightning(now) });
  const touchOn = input.touch.on;
  if (screen !== 'online') NameBox.hide();
  if (screen === 'title') buttons = [...drawTitle(ctx, ui, progress, touchOn, hot), ...drawSoundButton(ctx, ui, progress.muted, hot)];
  else if (screen === 'setup') buttons = drawPartySetup(ctx, ui, partySize, colorOf, touchOn, hot); // player i has look i
  else if (screen === 'online') {
    const drawn = drawOnlineSetup(ctx, ui, hot);
    NameBox.place(drawn.nameRect, progress.name);
    buttons = drawn.buttons;
  } else if (screen === 'connecting') buttons = drawConnecting(ctx, ui, hot);
  else if (game.mode === 'online') buttons = drawOnlineScreen();
  else {
    if (screen === 'play' && !game.match.over) drawTouch();
    drawHud(ctx, ui, game, (x, y) => toScreen(cam, ui.w, ui.h, x, y), cam.z, touchOn);
    if (HORROR) Scare.draw(ctx, ui);
    if (screen === 'play') buttons = HORROR && Scare.isActive() ? [] : [...drawPauseButton(ctx, ui, hot), ...drawSoundButton(ctx, ui, progress.muted, hot)];
    else if (screen === 'pause') buttons = drawPause(ctx, ui, hot);
    else if (game.mode === 'solo') buttons = drawSoloResult(ctx, ui, result, hot);
    else buttons = drawPartyResult(ctx, ui, game.match, colorOf, hot);
  }
  if (notice && now < notice.until) drawNotice(ctx, ui, notice.text);
  hot = pointer ? buttons.find((b) => hitButton(b, pointer.x, pointer.y))?.id ?? null : null;
  canvas.style.cursor = hot ? 'pointer' : 'default';
}

/** Online play and its result card; returns the buttons. */
function drawOnlineScreen() {
  const { mirror } = link ?? { mirror: null };
  const you = game.players[0];
  if (screen === 'play' && !game.match.over && you.alive) Touch.drawSoloTouch(ctx, ui, input.touch, you.boosting);
  if (mirror) {
    const board = mirror.top.map(([id, mass]) => ({ name: nameOf(mirror, id), mass, isYou: id === you.id }));
    drawOnlineHud(ctx, ui, game.world, you, board, (id) => nameOf(mirror, id), (x, y) => toScreen(cam, ui.w, ui.h, x, y), cam.z);
  }
  if (HORROR) Scare.draw(ctx, ui);
  if (screen === 'result') return drawOnlineResult(ctx, ui, result, hot);
  return HORROR && Scare.isActive() ? [] : drawSoundButton(ctx, ui, progress.muted, hot);
}

/** The touch controls under the HUD while a match runs. */
function drawTouch() {
  if (game.mode === 'solo') Touch.drawSoloTouch(ctx, ui, input.touch, game.players[0].boosting);
  else Touch.drawPartyTouch(ctx, ui, input.touch, game.playerCount, colorOf);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!frozen) {
    acc += dt;
    while (acc >= DT) {
      update(DT);
      acc -= DT;
    }
  }
  draw();
  requestAnimationFrame(frame);
}
showDemo();
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  window.__ss = {
    get game() {
      return game;
    },
    get screen() {
      return screen;
    },
    get link() {
      return link;
    },
    get buttons() {
      return buttons;
    },
    progress,
    scare: HORROR ? Scare.state : null,
    press,
    freeze: (on = true) => (frozen = on),
    /** Runs the sim for t seconds at once (screenshots). */
    run: (t) => {
      for (let i = 0; i < t / DT; i++) update(DT);
    },
  };
}
