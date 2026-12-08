import './style.css';
import { TXT } from './theme.js';
import { createView } from './view.js';
import { drawField, drawNearStumps } from './field.js';
import { drawBatsman } from './batsman.js';
import { drawBowler } from './bowler.js';
import { drawBall, drawPitchHand } from './ball.js';
import { drawHud, callFor, updateCalls, pauseIconRect } from './hud.js';
import { drawTitle, drawPause, drawResult } from './screens.js';
import { loadProgress, saveProgress, recordMatch } from './save.js';
import { DT, swing } from './sim.js';
import { createMatch, stepMatch, FORMATS } from './match.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const screen = { width: 0, height: 0, dpr: 1 };
let time = 0;
let last = performance.now();
let acc = 0; // sim time not yet stepped
let frozenAt = null; // DEV: a fixed time for repeatable screenshots
let isHeld = false; // DEV: stop the sim (screenshots of one moment)
let state = 'title'; // title | play | paused | end
let progress = loadProgress();
let result = null; // { isNewBest } of the match just finished
let menu = []; // the buttons on screen now, with their places
let match = createMatch(FORMATS.full, Date.now() % 100000);
let calls = [];
let bowledAt = null; // the time the stumps were hit, for the falling bails
let hasSwung = false; // the hint stays until the first swing

function resize() {
  screen.dpr = Math.min(window.devicePixelRatio || 1, 2);
  screen.width = window.innerWidth;
  screen.height = window.innerHeight;
  canvas.width = Math.round(screen.width * screen.dpr);
  canvas.height = Math.round(screen.height * screen.dpr);
}

/** Soft hand-held sway (camera study: calm beat = gentle drift, never a shake), in metres. */
function sway(t) {
  return { x: Math.sin(t * 0.37) * 0.04 + Math.sin(t * 0.91) * 0.015, y: Math.sin(t * 0.53 + 1) * 0.03 };
}

function newMatch(seed = Date.now() % 100000) {
  match = createMatch(FORMATS.full, seed);
  calls = [];
  bowledAt = null;
}

const ACTIONS = {
  play: () => (state = 'play'), // the title's match is waiting, ready
  resume: () => (state = 'play'),
  newMatch: () => {
    newMatch();
    state = 'play';
  },
  toTitle: () => {
    newMatch();
    state = 'title';
  },
};

/** The buttons of the screen on show; the first is the main one (Space / Enter). */
function menuItems() {
  if (state === 'title') return [{ label: TXT.play, action: 'play' }];
  if (state === 'paused') {
    return [
      { label: TXT.resume, action: 'resume' },
      { label: TXT.newMatch, action: 'newMatch' },
      { label: TXT.toTitle, action: 'toTitle' },
    ];
  }
  if (state === 'end') {
    return [
      { label: TXT.playAgain, action: 'newMatch' },
      { label: TXT.toTitle, action: 'toTitle' },
    ];
  }
  return [];
}

function pause() {
  if (state === 'play') state = 'paused';
}

function finishMatch() {
  result = recordMatch(progress, match);
  saveProgress(progress);
  state = 'end';
}

const inside = (box, x, y) => x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;

/** A tap at (x, y): a button on a menu; during play, the pause icon or a swing. */
function onTap(x, y) {
  if (state === 'play') {
    if (inside(pauseIconRect(screen.width, screen.height), x, y)) return pause();
    swing(match.innings);
    hasSwung = true;
    return;
  }
  const button = menu.find((b) => inside(b, x, y));
  if (button) ACTIONS[button.action]();
}

function onKey(e) {
  if (e.repeat) return;
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (state === 'play') pause();
    else if (state === 'paused') ACTIONS.resume();
    return;
  }
  if (e.code !== 'Space' && e.code !== 'Enter') return;
  e.preventDefault();
  if (state === 'play') {
    swing(match.innings);
    hasSwung = true;
  } else if (menu.length > 0) {
    ACTIONS[menu[0].action]();
  }
}

/** What happened in the sim since the last frame: calls on screen, and the bails flying when bowled. */
function readEvents() {
  const { innings } = match;
  for (const event of innings.events) {
    if (event.type !== 'result') continue;
    calls = [callFor(event)]; // one call at a time: a new ball replaces the last call
    if (event.kind === 'bowled') bowledAt = time;
  }
  innings.events.length = 0;
  if (innings.phase === 'wait') bowledAt = null; // new ball, stumps back up
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  if (state === 'play' && !isHeld) {
    acc += dt;
    while (acc >= DT) {
      stepMatch(match);
      acc -= DT;
    }
  }
  if (state === 'play' && match.status !== 'play') finishMatch();
  readEvents();
  if (state !== 'paused') calls = updateCalls(calls, dt);
  draw(frozenAt ?? time);
  requestAnimationFrame(frame);
}

function draw(t) {
  const { width, height } = screen;
  const view = createView(width, height, sway(t));
  ctx.setTransform(screen.dpr, 0, 0, screen.dpr, 0, 0);
  drawField(ctx, view, t);
  const { innings } = match;
  drawBowler(ctx, view, innings, t);
  drawPitchHand(ctx, view, innings);
  // the ball is drawn before the batsman while it is in front of him, after him once it is past
  const ballIsBehindBatsman = innings.ball && innings.ball.z < 1.0;
  if (!ballIsBehindBatsman) drawBall(ctx, view, innings);
  drawBatsman(ctx, view, t, innings.swingClock);
  drawNearStumps(ctx, view, bowledAt === null ? null : time - bowledAt);
  if (ballIsBehindBatsman) drawBall(ctx, view, innings);
  if (state !== 'title') drawHud(ctx, width, height, match, calls, { hint: state === 'play' && !hasSwung, pauseIcon: state === 'play' });
  const items = menuItems();
  if (state === 'title') menu = drawTitle(ctx, width, height, progress, items);
  else if (state === 'paused') menu = drawPause(ctx, width, height, items);
  else if (state === 'end') menu = drawResult(ctx, width, height, match, result, progress, items);
  else menu = [];
}

window.addEventListener('resize', resize);
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  onTap(e.clientX, e.clientY);
});
window.addEventListener('keydown', onKey);
// switching tabs or apps pauses the match (a call, a notification...)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
resize();
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  window.__mw = {
    get match() {
      return match;
    },
    get innings() {
      return match.innings;
    },
    get state() {
      return state;
    },
    get progress() {
      return progress;
    },
    get menu() {
      return menu;
    },
    /** A new match, straight into play. */
    reset: (seed = 1) => {
      newMatch(seed);
      state = 'play';
    },
    swing: () => swing(match.innings),
    pause: (on = true) => (isHeld = on),
    /** Runs the sim forward by seconds at once (tests). */
    run: (seconds) => {
      for (let i = 0; i < Math.round(seconds / DT); i++) stepMatch(match);
    },
    freeze: (t) => (frozenAt = t),
    unfreeze: () => (frozenAt = null),
  };
}
