// Trap Temple — step 1: layout (16:9-ish play area + touch controls), player movement, test room.
import { createInput } from './input.js';
import { createPlayer, stepPlayer } from './player.js';
import { drawBackdrop, drawButtons, drawPage, drawPlayer, drawTiles } from './render.js';

const COLS = 20;
const ROWS = 11;
const STEP = 1 / 120; // fixed physics step → same jump on every device

// Step-1 test room: '#' = stone, 'P' = player start.
const TEST_ROOM = [
  '####################',
  '#..................#',
  '#..................#',
  '#..................#',
  '#...........###....#',
  '#..................#',
  '#.......###........#',
  '#..................#',
  '#...##.........##..#',
  '#P.................#',
  '####################',
];

function parseMap(rows) {
  let start = { x: 1, y: 1 };
  const solid = rows.map((line, r) =>
    [...line].map((ch, c) => {
      if (ch === 'P') start = { x: c, y: r };
      return ch === '#';
    }),
  );
  return {
    cols: COLS,
    rows: ROWS,
    start,
    // outside the map counts as solid for now (step 2 adds pits / falling out)
    solid: (c, r) => (c < 0 || r < 0 || c >= COLS || r >= ROWS ? true : solid[r][c]),
  };
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { w: 0, h: 0, dpr: 1 };
const area = { x: 0, y: 0, w: 0, h: 0, tile: 0 }; // play area in CSS px
let buttons = []; // [{ name, x, y, r }]

const input = createInput(canvas, () => buttons);
const map = parseMap(TEST_ROOM);
const player = createPlayer(map.start.x + 0.15, map.start.y + 0.1);

/**
 * Layout option A: the play area keeps its 20:11 shape.
 * Portrait phone → play area on top, controls in the free space below.
 * Landscape phone → side strips for the buttons (left: ← →, right: jump), so nothing covers the level.
 * Desktop (no touch) → play area as large as fits.
 */
function resize() {
  view.dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * view.dpr);
  canvas.height = Math.round(view.h * view.dpr);

  const aspect = COLS / ROWS;
  const portraitControls = input.touchMode && view.h > view.w * 1.1;
  const sideControls = input.touchMode && !portraitControls;

  // free region the play area must fit in
  let left = 0;
  let right = view.w;
  let maxH = view.h;
  let r = 0; // landscape button radius
  if (portraitControls) maxH = view.h * 0.62; // leave room for the controls below
  if (sideControls) {
    r = Math.min(view.h * 0.1, 52);
    left = r * 4.4; // two buttons side by side + margins
    right = view.w - r * 2.6; // one bigger jump button + margin
  }

  area.w = Math.min(right - left, maxH * aspect);
  area.tile = Math.floor(area.w / COLS);
  area.w = area.tile * COLS;
  area.h = area.tile * ROWS;
  area.x = Math.round(left + (right - left - area.w) / 2);
  // portrait: play area near the top (a slim band above it is kept for the HUD), controls below
  area.y = portraitControls ? Math.round(view.h * 0.08) : Math.round((view.h - area.h) / 2);

  buttons = [];
  if (portraitControls) {
    const top = area.y + area.h;
    const zoneH = view.h - top;
    const br = Math.min(zoneH * 0.28, view.w * 0.13);
    const cy = top + zoneH * 0.5;
    buttons = [
      { name: 'left', x: view.w * 0.17, y: cy, r: br },
      { name: 'right', x: view.w * 0.17 + br * 2.4, y: cy, r: br },
      { name: 'jump', x: view.w * 0.82, y: cy, r: br * 1.1 },
    ];
  } else if (sideControls) {
    const cy = view.h - r * 1.6;
    buttons = [
      { name: 'left', x: r * 1.1, y: cy, r },
      { name: 'right', x: r * 3.25, y: cy, r },
      { name: 'jump', x: view.w - r * 1.3, y: cy, r: r * 1.1 },
    ];
  }
}

let acc = 0;
let pendingJump = false; // kept until a physics step uses it (a frame can run zero steps on 120 Hz+ screens)
function update(dt) {
  acc += dt;
  if (input.consumeJump()) pendingJump = true;
  while (acc >= STEP) {
    stepPlayer(player, { left: input.left, right: input.right, jump: input.jump, jumpPressed: pendingJump }, STEP, map.solid);
    pendingJump = false; // a press counts once
    acc -= STEP;
  }
}

function draw() {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  drawPage(ctx, view);
  drawBackdrop(ctx, area);
  drawTiles(ctx, area, map);
  drawPlayer(ctx, area, player);
  drawButtons(ctx, buttons, { left: input.left, right: input.right, jump: input.jump });
}

let lastT = performance.now();
let lastTouchMode = input.touchMode;
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (input.touchMode !== lastTouchMode) {
    lastTouchMode = input.touchMode;
    resize(); // first touch on a laptop with a touchscreen → show the buttons
  }
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);

if (import.meta.env.DEV) window.__tt = { player, input, area, map, resize };
