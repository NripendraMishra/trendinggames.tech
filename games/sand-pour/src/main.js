import './style.css';
import { COL, SAND, TXT } from './theme.js';
import { LEVELS } from './levels.js';
import { COLORS, createGame, pour, undo, canPour, corked, status, limits, starsFor } from './sim.js';
import { setPalette, createTube, fillTube, stepTube, updateFree, paintTube } from './sand.js';
import { createPours, clearPours, startPour, updatePours, busy, poseTarget, drawStream, STREAM_G } from './pour.js';
import { layout, hitSpot, drawBackdrop, drawBottleShadow, drawBottle } from './render.js';
import { drawTopBar, drawResult, hitButton, createFx, burst, updateFx, drawFx } from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

setPalette([...COLORS].map((k) => SAND[k]));
const colorIndex = (letter) => COLORS.indexOf(letter) + 1;

// ---------- state ----------
const ui = { w: 0, h: 0, dpr: 1 };
const P = createPours();
const fx = createFx();
let levelIndex = 0;
let game;
let tubes = [];
let poses = [];
let corks = []; // 0..1 per bottle: how far its cork has popped in
let picked = -1; // bottle the player has picked up
let hover = -1;
let lay = { spots: [], shelves: [], cs: 4 };
// 'play' → 'ending' (sand settles, corks pop / bottles shake) → 'result' (the card)
let phase = 'play';
let endKind = null; // 'won' | 'out' | 'stuck'
let endT = 0;
let result = null;
let shake = 0;
let buttons = []; // what can be clicked right now (top bar or result card)
let hotButton = null;
let time = 0;

function loadLevel(i) {
  levelIndex = (i + LEVELS.length) % LEVELS.length;
  game = createGame(LEVELS[levelIndex]);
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
loadLevel(0);

const calm = () => !P.list.length && !P.stream.length && tubes.every((t) => !t.free.length);

/** The player tapped / clicked bottle i (or pressed its number). */
function tapBottle(i) {
  if (phase !== 'play' || i < 0 || i >= tubes.length || busy(P, tubes, i)) return;
  const pickable = (k) => game.bottles[k].length > 0 && !corked(game.bottles[k]);
  if (picked < 0) {
    if (pickable(i)) picked = i;
    return;
  }
  if (picked === i) {
    picked = -1;
    return;
  }
  if (canPour(game, picked, i)) {
    const m = pour(game, picked, i);
    startPour(P, m.from, m.to, colorIndex(m.color), m.n);
    picked = -1;
    return;
  }
  // can't pour there: pick that bottle instead
  picked = pickable(i) ? i : -1;
}

/** Takes the last pour back (the sand pours back); the move stays spent. Only while nothing is pouring. */
function undoMove() {
  if (phase !== 'play' || P.list.length || P.stream.length || !game.history.length) return;
  const m = undo(game);
  startPour(P, m.to, m.from, colorIndex(m.color), m.n);
  picked = -1;
}

function press(id) {
  if (id === 'undo') undoMove();
  else if (id === 'retry') loadLevel(levelIndex);
  else if (id === 'next') loadLevel(levelIndex + 1);
}

// ---------- input ----------
const spotAt = (x, y) => lay.spots.findIndex((s) => hitSpot(s, x, y));
const buttonAt = (x, y) => buttons.find((b) => hitButton(b, x, y));
canvas.addEventListener('pointerdown', (e) => {
  const b = buttonAt(e.clientX, e.clientY);
  if (b) return press(b.id);
  if (phase !== 'play') return;
  const i = spotAt(e.clientX, e.clientY);
  if (i >= 0) tapBottle(i);
  else picked = -1;
});
canvas.addEventListener('pointermove', (e) => {
  const b = buttonAt(e.clientX, e.clientY);
  hotButton = b ? b.id : null;
  hover = phase === 'play' && !b ? spotAt(e.clientX, e.clientY) : -1;
  canvas.style.cursor = b || (hover >= 0 && !busy(P, tubes, hover)) ? 'pointer' : 'default';
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (phase === 'result') {
    if (k === 'enter' || k === ' ') press(result.won ? 'next' : 'retry');
    else if (k === 'r') press('retry');
    return;
  }
  if (/^[0-9]$/.test(k)) tapBottle((Number(k) + 9) % 10); // 1 = first bottle … 0 = tenth
  else if (k === 'escape') picked = -1;
  else if (k === 'z' || k === 'u' || k === 'backspace') undoMove();
  else if (k === 'r') loadLevel(levelIndex);
  else if (k === 'n') loadLevel(levelIndex + 1); // test levels only (until the level select in step 4)
  else if (k === 'p') loadLevel(levelIndex - 1);
});

function resize() {
  ui.dpr = Math.min(2, window.devicePixelRatio || 1);
  ui.w = window.innerWidth;
  ui.h = window.innerHeight;
  canvas.width = Math.round(ui.w * ui.dpr);
  canvas.height = Math.round(ui.h * ui.dpr);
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
  endT = 0;
  picked = -1;
  if (s !== 'won') shake = 1;
  // horror: the jump scare will start here (step 7)
}

function updateEnding(dt) {
  endT += dt;
  const won = endKind === 'won';
  // sand bursts out of the corked bottles once the last cork is in
  if (won && endT - dt < 0.45 && endT >= 0.45) {
    for (const s of lay.spots) burst(fx, s.x + s.w / 2, s.y - s.cs * 3, 14, s.cs * 0.9);
  }
  if (endT >= (won ? 1.25 : 0.9)) {
    phase = 'result';
    const L = limits(game.level);
    result = won
      ? { won, title: TXT.sorted, stars: starsFor(game.level, game.moves), info: `${TXT.moves}: ${game.moves}  (${TXT.best} ${L.par})`, t: 0 }
      : { won, title: endKind === 'out' ? TXT.outOfMoves : TXT.stuck, stars: 0, info: endKind === 'out' ? TXT.outInfo : TXT.stuckInfo, t: 0 };
  }
}

// ---------- loop ----------
const STEP = 1 / 60;
let acc = 0;
let last = performance.now();

function update(dt) {
  time += dt;
  const top = Math.min(ui.h * 0.16, 110);
  lay = layout({ x: ui.w * 0.04, y: top, w: ui.w * 0.92, h: ui.h - top - ui.h * 0.04 }, tubes.length);
  // bottles ease towards where they should be (picked up, pouring, back down)
  const k = 1 - Math.exp(-dt * 16);
  for (let i = 0; i < tubes.length; i++) {
    const want = poseTarget(P, i, picked, lay.spots);
    poses[i].dx += (want.dx - poses[i].dx) * k;
    poses[i].lift += (want.lift - poses[i].lift) * k;
    poses[i].lean += (want.lean - poses[i].lean) * k;
    // a finished bottle gets its cork once its sand is in
    if (corked(game.bottles[i]) && !busy(P, tubes, i)) corks[i] = Math.min(1, corks[i] + dt / 0.4);
    else corks[i] = 0;
  }
  updatePours(P, dt, tubes, lay.spots, poses);
  acc += dt;
  while (acc >= STEP) {
    for (const t of tubes) {
      updateFree(t, STEP, STREAM_G / lay.cs);
      stepTube(t);
    }
    acc -= STEP;
  }
  updateFx(fx, dt);
  shake = Math.max(0, shake - dt * 1.8);
  checkEnd();
  if (phase === 'ending') updateEnding(dt);
  if (phase === 'result') result.t += dt;
}

function draw() {
  ctx.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
  drawBackdrop(ctx, ui.w, ui.h, lay.shelves);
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
  const L = limits(game.level);
  const bar = drawTopBar(
    ctx,
    ui,
    {
      title: `${TXT.level} ${levelIndex + 1}: ${game.level.name}`,
      movesLabel: TXT.movesLeft,
      left: Math.max(0, L.max - game.moves),
      stars: starsFor(game.level, game.moves),
      undoLabel: TXT.undo,
      canUndo: phase === 'play' && game.history.length > 0 && !P.list.length && !P.stream.length,
    },
    phase === 'play' ? hotButton : null,
  );
  buttons = phase === 'play' ? bar : [];
  if (phase === 'result') buttons = drawResult(ctx, ui, result, TXT, hotButton);
}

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
  window.__sp = {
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
    tapBottle,
    undoMove,
    press,
    loadLevel,
    loadCustom(level) {
      LEVELS.push(level);
      loadLevel(LEVELS.length - 1);
    },
    calm,
    COL,
  };
}
