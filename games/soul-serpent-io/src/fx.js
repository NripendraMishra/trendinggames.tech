// Feel: particles and words that react to the sim's events, and the screen shake. Nothing here changes the game.
// Players' eats sparkle; every death on screen bursts into beads of the snake's colours with a ring; a kill by a
// player pops "+1 KILL"; a player's death shakes the screen; boosting players leave puffs behind.
import { COL, looksOf } from './theme.js';
import { radiusOf } from './sim.js';

const MAX_PARTS = 700;
const PUFF_GAP = 0.05; // seconds between boost puffs
const DEATH_BITS = 34;

export const createFx = () => ({ parts: [], words: [], shake: 0, puffWait: 0 });

/** After each sim step. players = the snakes people control (their eats, kills and deaths are shown big). */
export function fxEvents(fx, events, players, shakeOn) {
  for (const e of events) {
    const mine = players.includes(e.snake);
    if (e.type === 'eat' && mine) sparkle(fx, e);
    if (e.type !== 'death') continue;
    burst(fx, e.snake, looksOf(e.snake, players.length));
    if (e.killer && players.includes(e.killer)) {
      fx.words.push({ text: '+1 KILL', x: e.x, y: e.y, age: 0, life: 1.3, color: looksOf(e.killer, players.length)[2] });
      if (shakeOn) fx.shake = Math.max(fx.shake, 5);
    }
    if (mine && shakeOn) fx.shake = Math.max(fx.shake, 14);
  }
}

/** Moves everything on, and adds boost puffs behind the players. */
export function updateFx(fx, dt, players) {
  fx.shake *= Math.exp(-dt * 7);
  if (fx.shake < 0.2) fx.shake = 0;
  fx.puffWait -= dt;
  if (fx.puffWait <= 0) {
    fx.puffWait = PUFF_GAP;
    for (const p of players) if (p.alive && p.boosting) puff(fx, p);
  }
  for (const q of fx.parts) {
    q.age += dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.vx *= Math.exp(-dt * q.drag);
    q.vy *= Math.exp(-dt * q.drag);
  }
  fx.parts = fx.parts.filter((q) => q.age < q.life);
  for (const w of fx.words) w.age += dt;
  fx.words = fx.words.filter((w) => w.age < w.life);
}

/** The camera offset for the shake, in screen px. time = any running clock. */
export const shakeOffset = (fx, time) => ({ x: Math.sin(time * 61) * fx.shake, y: Math.cos(time * 47) * fx.shake });

/** Particles, in world units (the world transform must be set). */
export function drawFx(ctx, fx) {
  for (const q of fx.parts) {
    const k = 1 - q.age / q.life;
    ctx.globalAlpha = Math.min(1, k * 1.5) * q.alpha;
    ctx.fillStyle = q.color;
    if (q.kind === 'ring') {
      ctx.strokeStyle = q.color;
      ctx.lineWidth = 4 * k + 1;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.size * (1 - k * 0.8) * 3, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    ctx.beginPath();
    ctx.arc(q.x, q.y, q.size * (q.grow ? 1 + (1 - k) * q.grow : k * 0.6 + 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Floating words, in screen px. toScreen(x, y) = a world point on screen. */
export function drawWords(ctx, fx, toScreen) {
  for (const w of fx.words) {
    const s = toScreen(w.x, w.y);
    const k = w.age / w.life;
    const size = 26 * (k < 0.15 ? 0.6 + k * 2.7 : 1);
    ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
    ctx.font = `900 ${Math.round(size)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(20,10,5,0.8)';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.strokeText(w.text, s.x, s.y - 40 - k * 50);
    ctx.fillStyle = w.color;
    ctx.fillText(w.text, s.x, s.y - 40 - k * 50);
  }
  ctx.globalAlpha = 1;
}

// ---------- makers ----------
function add(fx, q) {
  if (fx.parts.length >= MAX_PARTS) fx.parts.shift();
  fx.parts.push({ age: 0, drag: 3, alpha: 1, kind: 'dot', grow: 0, ...q });
}

const foodColor = (hue) => (COL.petals ? COL.petals[hue % COL.petals.length][0] : COL.food[hue % COL.food.length]);

function sparkle(fx, e) {
  const n = e.value > 1 ? 9 : 4;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 60 + Math.random() * 120;
    add(fx, { x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + Math.random() * 0.2, size: 2 + Math.random() * 2, color: i % 2 ? '#ffffff' : foodColor(e.hue) });
  }
  if (e.value > 1) add(fx, { kind: 'ring', x: e.x, y: e.y, vx: 0, vy: 0, life: 0.35, size: 8, color: foodColor(e.hue), alpha: 0.8 });
}

/** A dead snake bursts: beads fly off along its body, a ring spreads from its head. look = its colours. */
function burst(fx, snake, look) {
  const pts = snake.points;
  const r = radiusOf(snake.mass);
  const n = Math.min(DEATH_BITS + pts.length / 10, 90);
  for (let i = 0; i < n; i++) {
    const p = pts[Math.floor(Math.random() * pts.length)];
    const a = Math.random() * Math.PI * 2;
    const v = 80 + Math.random() * 220;
    add(fx, { x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + Math.random() * 0.5, size: r * (0.25 + Math.random() * 0.3), color: look[i % 3], drag: 4 });
  }
  add(fx, { kind: 'ring', x: snake.x, y: snake.y, vx: 0, vy: 0, life: 0.5, size: r * 2.2, color: look[2], alpha: 0.9 });
}

/** A puff of dust (or mist) behind a boosting snake's tail. */
function puff(fx, snake) {
  const tail = snake.points[snake.points.length - 1];
  const r = radiusOf(snake.mass);
  add(fx, {
    x: tail.x + (Math.random() - 0.5) * r,
    y: tail.y + (Math.random() - 0.5) * r,
    vx: (Math.random() - 0.5) * 30,
    vy: (Math.random() - 0.5) * 30,
    life: 0.6,
    size: r * 0.5,
    grow: 1.4,
    color: COL.puff,
    alpha: 0.5,
  });
}
