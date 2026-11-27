// Particles and pop-up marks, in board units (tiles). Drawn through the same view as the board.
import { SPICES, screenUp, upright } from './render.js';

export const createFx = () => ({ parts: [], pops: [], shake: 0 });

export function clearFx(fx) {
  fx.parts.length = 0;
  fx.pops.length = 0;
  fx.shake = 0;
}

const rnd = (a, b) => a + Math.random() * (b - a);

/** Wrong box: the jar smashes — glass shards fly, a cloud of spice puffs out. */
export function spawnBreak(fx, x, y, color) {
  for (let i = 0; i < 18; i++) {
    const a = rnd(0, Math.PI * 2);
    const v = rnd(0.2, 1.1);
    fx.parts.push({ kind: 'dust', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(0.05, 0.12), life: rnd(0.6, 1.1), age: 0, color: SPICES[color].fill });
  }
  for (let i = 0; i < 8; i++) {
    const a = rnd(0, Math.PI * 2);
    const v = rnd(1.2, 2.4);
    fx.parts.push({ kind: 'shard', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(0.05, 0.09), life: rnd(0.4, 0.7), age: 0, rot: rnd(0, 6), spin: rnd(-12, 12) });
  }
  fx.pops.push({ text: '✘', color: '#ff5a4a', x, y, age: 0, life: 0.9 });
  fx.shake = Math.max(fx.shake, 1);
}

const CONFETTI = ['#f2b51d', '#d6362b', '#5a9e3a', '#ffffff', '#ff8fb1', '#7ec8ff'];

/**
 * Win: a burst of paper confetti from (x, y), falling down over the board.
 * `down` = the screen's down direction in the board frame (the board may be turned on a phone).
 */
export function spawnConfetti(fx, x, y, down = { x: 0, y: 1 }, n = 70) {
  const base = Math.atan2(-down.y, -down.x); // shoot up the screen
  for (let i = 0; i < n; i++) {
    const a = base + rnd(-1.1, 1.1);
    const v = rnd(3, 7);
    fx.parts.push({ kind: 'confetti', x, y, gx: down.x, gy: down.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(0.05, 0.09), life: rnd(1.6, 2.4), age: 0, rot: rnd(0, 6), spin: rnd(-10, 10), color: CONFETTI[i % CONFETTI.length] });
  }
}

/** Screen shake offset (in tiles) for a broken jar: short and small. */
export function shakeOffset(fx) {
  if (fx.shake <= 0) return { x: 0, y: 0 };
  const a = fx.shake * 0.06;
  return { x: rnd(-a, a), y: rnd(-a, a) };
}

/** Right box: a little puff of spice and a tick. */
export function spawnGood(fx, x, y, color) {
  for (let i = 0; i < 8; i++) {
    const a = rnd(0, Math.PI * 2);
    const v = rnd(0.2, 0.6);
    fx.parts.push({ kind: 'dust', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(0.04, 0.08), life: rnd(0.3, 0.6), age: 0, color: SPICES[color].fill });
  }
  fx.pops.push({ text: '✔', color: '#7dff7a', x, y, age: 0, life: 0.7 });
}

export function updateFx(fx, dt) {
  fx.shake = Math.max(0, fx.shake - dt * 4);
  for (const p of fx.parts) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'confetti') {
      p.vx += 9 * p.gx * dt; // gravity, toward the bottom of the screen
      p.vy += 9 * p.gy * dt;
      p.vx -= p.vx * 1.5 * dt;
      p.vy -= p.vy * 1.2 * dt; // air drag → flutters down slowly
      p.rot += p.spin * dt;
      continue;
    }
    const drag = p.kind === 'dust' ? 3 : 5;
    p.vx -= p.vx * drag * dt;
    p.vy -= p.vy * drag * dt;
    if (p.spin) p.rot += p.spin * dt;
  }
  fx.parts = fx.parts.filter((p) => p.age < p.life);
  for (const p of fx.pops) p.age += dt;
  fx.pops = fx.pops.filter((p) => p.age < p.life);
}

export function drawFx(ctx, view, fx) {
  const { T, ox, oy } = view;
  for (const p of fx.parts) {
    const k = p.age / p.life;
    const x = ox + p.x * T;
    const y = oy + p.y * T;
    if (p.kind === 'confetti') {
      ctx.globalAlpha = k > 0.8 ? (1 - k) / 0.2 : 1;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.abs(Math.cos(p.rot * 1.7)) + 0.15); // paper turning over
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.r * T, -p.r * T * 0.6, p.r * T * 2, p.r * T * 1.2);
      ctx.restore();
    } else if (p.kind === 'dust') {
      ctx.globalAlpha = 0.8 * (1 - k);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, p.r * T * (1 + k * 1.5), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = 1 - k;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      ctx.fillStyle = 'rgba(220,240,250,0.95)';
      ctx.beginPath();
      ctx.moveTo(-p.r * T, -p.r * T * 0.5);
      ctx.lineTo(p.r * T, -p.r * T * 0.3);
      ctx.lineTo(0, p.r * T);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of fx.pops) {
    const k = p.age / p.life;
    ctx.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
    ctx.font = `bold ${Math.round(T * 0.5)}px system-ui, sans-serif`;
    ctx.lineWidth = T * 0.06;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    // rises toward the top of the screen and stays upright, even on a turned board
    const up = screenUp(view);
    const rise = 0.4 + k * 0.5;
    upright(ctx, view, ox + (p.x + up.x * rise) * T, oy + (p.y + up.y * rise) * T, () => {
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
    });
  }
  ctx.globalAlpha = 1;
}
