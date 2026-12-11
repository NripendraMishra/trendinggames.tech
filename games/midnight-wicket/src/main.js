import './style.css';
import { TXT } from './theme.js';
import { createView } from './view.js';
import { drawField, drawNearStumps } from './field.js';
import { drawForeground, drawGrade } from './scenery.js';
import { drawBatsman } from './batsman.js';
import { drawBowler } from './bowler.js';
import { drawBall, drawPitchHand } from './ball.js';
import { drawHud, drawCalls, pauseIconRect } from './hud.js';
import { drawTitle, drawPause, drawResult } from './screens.js';
import { loadProgress, saveProgress, recordMatch } from './save.js';
import { initAudio, setMuted, sfx } from './sound.js';
import { startAmbience, updateAmbience } from './ambience.js';
import { onResult, startFinale, updateScares, isFinaleDone, isHolding, fireOf, fateOf, hidesBowler } from './scares.js';
import { drawScareBehind, drawScareFront, drawScareScreen } from './scare-draw.js';
import { playScareCue } from './scare-sound.js';
import { simRate, kickOffset, drawFeel } from './feel.js';
import { createStage, readBallEvents, updateStage } from './stage.js';
import { createTwoPlayer, updateTwoPlayer, isDuelTense, runDuelAction, duelTap, duelKey, joinWithCode, closeDuel } from './two-player.js';
import { drawDuel } from './duel-screens.js';
import { DT, swing } from './sim.js';
import { createMatch, stepMatch, ballsLeft, runsNeeded, BALLS_PER_OVER } from './match.js';
import { IS_ITCH, FORMAT, openFullGame, openTwoPlayer } from './itch.js';
import * as Track from './track.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const screen = { width: 0, height: 0, dpr: 1, safe: { top: 0, right: 0, bottom: 0, left: 0 } };
let time = 0;
let last = performance.now();
let acc = 0; // sim time not yet stepped
let frozenAt = null; // DEV: a fixed time for repeatable screenshots
let isHeld = false; // DEV: stop the sim (screenshots of one moment)
let state = 'title'; // title | play | paused | finale (the losing scare) | end | duel (2 Player, see two-player.js)
let progress = loadProgress();
let result = null; // { isNewBest } of the match just finished
let menu = []; // the buttons on screen now, with their places
let match = createMatch(FORMAT, Date.now() % 100000);
let stage = createStage(); // the solo match's sounds, calls, feel and scares
let hasSwung = false; // the hint stays until the first swing
let duel = null; // the 2 Player mode, while it is open
let isTouch = window.matchMedia('(pointer: coarse)').matches; // phones show tap words instead of keys
setMuted(progress.muted);

function resize() {
  screen.dpr = Math.min(window.devicePixelRatio || 1, 2);
  screen.width = window.innerWidth;
  screen.height = window.innerHeight;
  canvas.width = Math.round(screen.width * screen.dpr);
  canvas.height = Math.round(screen.height * screen.dpr);
  screen.safe = safeInsets();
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
  const style = getComputedStyle(probe);
  const px = (side) => parseFloat(style[`padding${side}`]) || 0;
  return { top: px('Top'), right: px('Right'), bottom: px('Bottom'), left: px('Left') };
}

/** The screen inside the safe-area insets: the score, buttons and menus stay in here. */
function safeArea() {
  const { width, height, safe } = screen;
  return { x: safe.left, y: safe.top, width: width - safe.left - safe.right, height: height - safe.top - safe.bottom };
}

/** Soft hand-held sway (camera study: calm beat = gentle drift, never a shake), in metres. */
function sway(t) {
  return { x: Math.sin(t * 0.37) * 0.04 + Math.sin(t * 0.91) * 0.015, y: Math.sin(t * 0.53 + 1) * 0.03 };
}

function newMatch(seed = Date.now() % 100000) {
  match = createMatch(FORMAT, seed);
  stage = createStage();
}

const ACTIONS = {
  play: () => startPlay(), // the title's match is waiting, ready
  resume: () => (state = 'play'),
  newMatch: () => {
    newMatch();
    startPlay();
  },
  toTitle: () => {
    newMatch();
    state = 'title';
  },
  fullGame: () => openFullGame(),
  twoPlayerSite: () => openTwoPlayer(),
  twoPlayer: () => {
    duel = createTwoPlayer(progress);
    state = 'duel';
  },
  toggleSound: () => {
    progress.muted = !progress.muted;
    setMuted(progress.muted);
    saveProgress(progress);
  },
};

function startPlay() {
  state = 'play';
  Track.matchStart();
}

function runAction(name) {
  if (name.startsWith('duel:')) runDuelAction(duel, name.slice('duel:'.length));
  else ACTIONS[name]();
  sfx.click(); // after the action, so turning the sound on is heard
}

const fullGameItem = IS_ITCH ? [{ label: TXT.fullGame, action: 'fullGame' }] : []; // itch.io build only
// 2 Player is online on our site only (design); the itch build's button opens it there
const twoPlayerItem = IS_ITCH ? [{ label: TXT.twoPlayerSite, action: 'twoPlayerSite' }] : [{ label: TXT.twoPlayer, action: 'twoPlayer' }];
const soundItem = () => ({ label: progress.muted ? TXT.soundOff : TXT.soundOn, action: 'toggleSound' });

/** The buttons of the screen on show; the first is the main one (Space / Enter). */
function menuItems() {
  if (state === 'title') return [{ label: TXT.play, action: 'play' }, ...twoPlayerItem, ...fullGameItem, soundItem()];
  if (state === 'paused') {
    return [
      { label: TXT.resume, action: 'resume' },
      { label: TXT.newMatch, action: 'newMatch' },
      { label: TXT.toTitle, action: 'toTitle' },
      soundItem(),
    ];
  }
  if (state === 'end') {
    return [
      { label: TXT.playAgain, action: 'newMatch' },
      ...fullGameItem,
      ...(IS_ITCH ? twoPlayerItem : []),
      { label: TXT.toTitle, action: 'toTitle' },
    ];
  }
  return [];
}

/** The chase on a knife edge: the last wicket in hand, or the last two overs with runs still needed. */
function isTense() {
  if (state === 'duel') return isDuelTense(duel);
  const isLastWicket = match.innings.wickets === match.format.wickets - 1;
  return isLastWicket || (ballsLeft(match) <= 2 * BALLS_PER_OVER && runsNeeded(match) > 0);
}

function pause() {
  if (state === 'play') state = 'paused';
}

function finishMatch() {
  result = recordMatch(progress, match);
  saveProgress(progress);
  Track.matchEnd(match);
  state = 'end';
  if (match.status === 'won') sfx.survived();
  else sfx.lost();
}

const inside = (box, x, y) => x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;

/** A tap at (x, y): a button on a menu; during play, the pause icon or a swing. */
function onTap(screenX, screenY) {
  initAudio();
  // the score and the menus are drawn inside the safe area, so taps are read in its coordinates
  const area = safeArea();
  const x = screenX - area.x;
  const y = screenY - area.y;
  if (state === 'play') {
    if (inside(pauseIconRect(area.width, area.height), x, y)) return pause();
    swing(match.innings);
    hasSwung = true;
    return;
  }
  const button = menu.find((b) => inside(b, x, y));
  if (button) runAction(button.action);
  else if (state === 'duel') duelTap(duel);
}

function onKey(e) {
  if (e.repeat) return;
  initAudio();
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (state === 'play') pause();
    else if (state === 'paused') runAction('resume');
    return;
  }
  if (state === 'duel' && duelKey(duel, e.code, e.key)) return e.preventDefault();
  if (e.code === 'KeyM') return runAction('toggleSound');
  if (e.code !== 'Space' && e.code !== 'Enter') return;
  e.preventDefault();
  if (state === 'play') {
    swing(match.innings);
    hasSwung = true;
  } else if (menu.length > 0) {
    runAction(menu[0].action);
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  // after a wicket or an angry ghost, the next ball waits until the scare is over
  const { scares } = stage;
  const isWaitingForScare = isHolding(scares) && match.innings.phase === 'wait';
  if (state === 'play' && !isHeld && !isWaitingForScare) {
    acc += dt * simRate(stage.feel);
    while (acc >= DT) {
      stepMatch(match);
      acc -= DT;
    }
  }
  if (state === 'play' && match.status === 'won') finishMatch();
  if (state === 'play' && match.status === 'lost') {
    state = 'finale';
    startFinale(scares);
  }
  if (state === 'play' || state === 'finale') {
    for (const cue of updateScares(scares, dt)) playScareCue(cue);
  }
  if (state === 'finale' && isFinaleDone(scares)) finishMatch();
  readBallEvents(stage, match.innings, time, (event) => onResult(scares, event, match));
  if (state !== 'paused') updateStage(stage, dt);
  if (state === 'duel') updateDuel(dt);
  startAmbience();
  updateAmbience(dt, (state === 'play' || state === 'duel') && isTense());
  draw(frozenAt ?? time);
  requestAnimationFrame(frame);
}

/** The 2 Player mode's frame; its Back button returns to the title. */
function updateDuel(dt) {
  updateTwoPlayer(duel, dt, time);
  if (duel.screen !== 'exit') return;
  closeDuel(duel);
  duel = null;
  state = 'title';
}

function draw(t) {
  const { width, height } = screen;
  // the ball on screen and its show: the solo match, or the 2 Player duel
  const shown = state === 'duel' ? { innings: duel.shown, stage: duel.stage } : { innings: match.innings, stage };
  const { feel, scares, calls, bowledAt } = shown.stage;
  const scene = { innings: shown.innings }; // what the scare drawings read
  const drift = sway(t);
  const kick = kickOffset(feel);
  const view = createView(width, height, { x: drift.x + kick.x, y: drift.y + kick.y });
  ctx.setTransform(screen.dpr, 0, 0, screen.dpr, 0, 0);
  const fire = fireOf(scares);
  drawField(ctx, view, t, fire);
  const { innings } = shown;
  if (!hidesBowler(scares)) drawBowler(ctx, view, innings, t);
  drawPitchHand(ctx, view, innings);
  // the ball is drawn before the batsman while it is in front of him, after him once it is past
  const ballIsBehindBatsman = innings.ball && innings.ball.z < 1.0;
  if (!ballIsBehindBatsman) drawBall(ctx, view, innings);
  drawScareBehind(ctx, view, scares, scene, t);
  drawBatsman(ctx, view, t, innings.swingClock, fateOf(scares));
  drawNearStumps(ctx, view, bowledAt === null ? null : time - bowledAt);
  drawScareFront(ctx, view, scares, scene, t);
  if (ballIsBehindBatsman) drawBall(ctx, view, innings);
  drawForeground(ctx, view, t, fire);
  drawGrade(ctx, view);
  drawFeel(ctx, width, height, feel);
  const area = safeArea();
  ctx.translate(area.x, area.y);
  if (state !== 'title' && state !== 'finale' && state !== 'duel') {
    const hint = state === 'play' && !hasSwung ? (isTouch ? TXT.touchHint : TXT.tapHint) : null;
    const shownCalls = state === 'paused' ? [] : calls; // a call would show through the pause menu
    drawHud(ctx, area.width, area.height, match, shownCalls, { hint, pauseIcon: state === 'play' });
  }
  // the duel's score and pick screen sit under a scare, like the solo score; its menus and result sit over it
  const isDuelPlay = state === 'duel' && duel.screen === 'play';
  if (isDuelPlay) {
    drawCalls(ctx, area.width, area.height, calls);
    menu = drawDuel(ctx, area.width, area.height, duel, { isTouch });
  }
  ctx.translate(-area.x, -area.y);
  drawScareScreen(ctx, view, scares, scene, t); // over the score too: a scare fills the screen
  ctx.translate(area.x, area.y);
  const items = menuItems();
  const keys = isTouch ? TXT.touchKeys : TXT.keys;
  if (state === 'title') menu = drawTitle(ctx, area.width, area.height, progress, items, keys);
  else if (state === 'paused') menu = drawPause(ctx, area.width, area.height, items);
  else if (state === 'end') menu = drawResult(ctx, area.width, area.height, match, result, progress, items);
  else if (state === 'duel' && !isDuelPlay) menu = drawDuel(ctx, area.width, area.height, duel, { isTouch });
  else if (!isDuelPlay) menu = [];
}

window.addEventListener('resize', resize);
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  isTouch = e.pointerType === 'touch';
  onTap(e.clientX, e.clientY);
});
window.addEventListener('keydown', onKey);
// switching tabs or apps pauses the match (a call, a notification...)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
// a friend's link (?room=CODE) opens the 2 Player duel straight away, and the itch build's button (?play=2p) the
// 2 Player menu; both leave the address bar, so a reload does not join again (any utm_ words stay for GA)
const query = new URLSearchParams(location.search);
const roomCode = query.get('room');
if (!IS_ITCH && (roomCode || query.get('play') === '2p')) {
  ACTIONS.twoPlayer();
  if (roomCode) joinWithCode(duel, roomCode);
  query.delete('room');
  query.delete('play');
  history.replaceState(null, '', query.size ? `${location.pathname}?${query}` : location.pathname);
}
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
    get feel() {
      return stage.feel;
    },
    get scares() {
      return stage.scares;
    },
    get duel() {
      return duel;
    },
    /** Starts any scare at once (screenshots): hands | swoop | dark | lift | angry | finale. */
    scare: (kind) => {
      if (kind === 'finale') {
        state = 'finale';
        startFinale(stage.scares);
      } else {
        stage.scares.active = { kind, age: 0, cue: 0 };
      }
    },
    /** A new match, straight into play. */
    reset: (seed = 1) => {
      newMatch(seed);
      startPlay();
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
