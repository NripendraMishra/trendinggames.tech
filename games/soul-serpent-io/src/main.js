// The page: turns input into controls, moves the camera and draws the game and a plain HUD.
// Players for now from the address (?players=2 to 4 = party on one device, else solo); Enter starts again after a
// match. Real screens: step 4.
import './style.css';
import { COL, TXT } from './theme.js';
import { DT, radiusOf } from './sim.js';
import { TOP_WIN, rankOf } from './match.js';
import { createGame, updateGame, MAX_PLAYERS } from './game.js';
import { drawWorld, toScreen } from './render.js';
import { createInput, soloControl, partyControl, PARTY_KEYS } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const ui = { w: 0, h: 0, dpr: 1 };
const input = createInput(canvas);
const PLAYERS = Math.max(1, Math.min(MAX_PLAYERS, Number(new URLSearchParams(location.search).get('players')) || 1));
const HUD_TOP = 60; // screen px the party HUD lines take at the top
const FRAME_MARGIN = 260; // world px kept around the players in the party camera

let game = createGame(PLAYERS, Date.now() % 100000);
const cam = { x: 0, y: 0, z: 1 };
const CAM_LAG = 0.12; // seconds: the camera trails the head a little
let acc = 0;
let frozen = false; // DEV: stop the sim for screenshots

function resize() {
  ui.dpr = Math.min(devicePixelRatio || 1, 2);
  ui.w = innerWidth;
  ui.h = innerHeight;
  canvas.width = Math.round(ui.w * ui.dpr);
  canvas.height = Math.round(ui.h * ui.dpr);
}
addEventListener('resize', resize);
resize();

addEventListener('keydown', (e) => {
  if (e.code === 'Enter' && game.match.over) restart();
});

function restart() {
  game = createGame(PLAYERS, Date.now() % 100000);
  aimCamera(1);
}

/** Solo zoom: the short side of the screen shows about 760 world px, and a bit more as the snake grows. */
const soloZoom = (snake) => (Math.min(ui.w, ui.h) / 760) * (1 / (1 + (radiusOf(snake.mass) - radiusOf(10)) * 0.04));
/** k = how far the camera moves to its target this frame (1 = jump there). */
function aimCamera(k) {
  const target = game.mode === 'solo' ? soloView() : partyView();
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

function update(dt) {
  const controls = game.players.map((p, i) => {
    if (game.mode === 'party') return partyControl(input, i, p.angle);
    return soloControl(input, toScreen(cam, ui.w, ui.h, p.x, p.y), p.angle);
  });
  const world = game.world;
  updateGame(game, dt, controls);
  // a new round is a new world: the camera jumps to it instead of gliding across
  aimCamera(game.world === world ? 1 - Math.exp(-dt / CAM_LAG) : 1);
}

const clock = (t) => `${Math.floor(Math.ceil(t) / 60)}:${String(Math.ceil(t) % 60).padStart(2, '0')}`;

function text(str, x, y, size, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

function drawHud() {
  ctx.fillStyle = COL.hud;
  ctx.textBaseline = 'top';
  if (game.mode === 'solo') drawSoloHud();
  else drawPartyHud();
  ctx.textAlign = 'left';
}

function drawSoloHud() {
  const { match, players, world } = game;
  const p = players[0];
  text(`${TXT.length}: ${Math.round(p.mass)}   Kills: ${p.kills}`, 14, 12, 16);
  text(clock(match.timeLeft), ui.w / 2, 10, 22, 'center', 700);
  if (p.alive) text(`Rank ${rankOf(world, p)} / ${world.snakes.length}`, ui.w - 14, 12, 16, 'right');
  if (!match.over) return;
  const title = match.outcome === 'lost' ? 'LOST' : match.outcome === 'won' ? `TOP ${TOP_WIN}! YOU WIN` : 'SURVIVED';
  const line = match.outcome === 'lost' ? `Length ${Math.round(p.mass)}` : `Rank ${match.rank} of ${world.snakes.length}, length ${Math.round(p.mass)}`;
  drawCard(title, line);
}

function drawPartyHud() {
  const { match, players } = game;
  const n = players.length;
  text(`Round ${match.round}   ${clock(match.timeLeft)}`, ui.w / 2, 8, 20, 'center', 700);
  players.forEach((p, i) => {
    ctx.fillStyle = colorOf(p);
    const length = p.alive ? Math.round(p.mass) : 'out';
    text(`P${p.player} (${PARTY_KEYS[i].label})  ${length}   wins ${match.wins[i]}`, (ui.w * (i + 0.5)) / n, 36, 15, 'center', 700);
    if (!p.alive) return;
    const s = toScreen(cam, ui.w, ui.h, p.x, p.y);
    text(`P${p.player}`, s.x, s.y - radiusOf(p.mass) * cam.z - 24, 15, 'center', 800);
  });
  ctx.fillStyle = COL.hud;
  if (match.over) return drawCard(`PLAYER ${match.winner + 1} WINS!`, match.wins.map((w, i) => `P${i + 1} ${w}`).join('   '));
  const r = match.roundResult;
  if (!r) return;
  const who = r.winner === null ? 'Draw: nobody scores' : `Player ${r.winner + 1} takes round ${match.round}`;
  drawCard(who, r.why === 'time' ? 'Time up: the longest snake wins' : '', false);
}

/** A player's own colour (its snake's head colour), so the HUD line and the label match the snake. */
const colorOf = (p) => COL.snakes[p.look % COL.snakes.length][2];

function drawCard(title, line, again = true) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, ui.h / 2 - 70, ui.w, 140);
  ctx.fillStyle = '#fff'; // on the dark band in both themes
  text(title, ui.w / 2, ui.h / 2 - 52, 38, 'center', 800);
  text(line, ui.w / 2, ui.h / 2 - 4, 18, 'center');
  if (again) text('Press Enter to play again', ui.w / 2, ui.h / 2 + 30, 15, 'center', 500);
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
  drawWorld(ctx, game.world, cam, ui.w, ui.h, ui.dpr);
  drawHud();
  requestAnimationFrame(frame);
}
aimCamera(1);
requestAnimationFrame(frame);

if (import.meta.env.DEV) {
  window.__ss = {
    get game() {
      return game;
    },
    freeze: (on = true) => (frozen = on),
    /** Runs the sim for t seconds at once (screenshots). */
    run: (t) => {
      for (let i = 0; i < t / DT; i++) update(DT);
    },
  };
}
