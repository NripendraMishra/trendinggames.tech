// Particles and pop-up marks, in board units (tiles). Drawn through the same view as the board.
import { SPICES } from './render.js';

export const createFx = () => ({ parts: [], pops: [] });

export function clearFx(fx) {
  fx.parts.length = 0;
  fx.pops.length = 0;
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
  for (const p of fx.parts) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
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
    if (p.kind === 'dust') {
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
    const y = oy + (p.y - 0.4 - k * 0.5) * T;
    ctx.strokeText(p.text, ox + p.x * T, y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, ox + p.x * T, y);
  }
  ctx.globalAlpha = 1;
}
