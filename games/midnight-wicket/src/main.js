import './style.css';
import { createView } from './view.js';
import { drawField, drawNearStumps } from './field.js';
import { drawBatsman } from './batsman.js';
import { drawBowler } from './bowler.js';
import { drawBall, drawPitchHand } from './ball.js';
import { drawHud, drawEnd, callFor, updateCalls } from './hud.js';
import { DT, swing } from './sim.js';
import { createMatch, stepMatch, FORMATS } from './match.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const screen = { width: 0, height: 0, dpr: 1 };
let time = 0;
let last = performance.now();
let acc = 0; // sim time not yet stepped
let frozenAt = null; // DEV: a fixed time for repeatable screenshots
let isPaused = false; // DEV: stop the sim (screenshots of one moment)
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

/** A tap: swing during play; after the match, start a new one. */
function onTap() {
  if (match.status !== 'play') {
    newMatch();
    return;
  }
  swing(match.innings);
  hasSwung = true;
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
  if (!isPaused) {
    acc += dt;
    while (acc >= DT) {
      stepMatch(match);
      acc -= DT;
    }
  }
  readEvents();
  calls = updateCalls(calls, dt);
  const t = frozenAt ?? time;
  const view = createView(screen.width, screen.height, sway(t));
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
  drawHud(ctx, screen.width, screen.height, match, calls, !hasSwung);
  if (match.status !== 'play') drawEnd(ctx, screen.width, screen.height, match);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  onTap();
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.repeat) {
    e.preventDefault();
    onTap();
  }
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
    reset: (seed = 1) => newMatch(seed),
    swing: onTap,
    pause: (on = true) => (isPaused = on),
    /** Runs the sim forward by seconds at once (tests). */
    run: (seconds) => {
      for (let i = 0; i < Math.round(seconds / DT); i++) stepMatch(match);
    },
    freeze: (t) => (frozenAt = t),
    unfreeze: () => (frozenAt = null),
  };
}
