// Visual effects that do not touch the physics: pumpkin splatter, "CRACK!" pop-ups, camera shake,
// dust from the wheels and exhaust smoke.
// World units (metres, y up) like the physics; pop-up text is drawn in the screen pass.

import { COL, TXT, HORROR } from './theme.js';
import * as NightUI from './horror-ui.js';

export function createFx() {
  return { bits: [], pops: [], puffs: [], shake: 0 };
}

const rand = (a, b) => a + Math.random() * (b - a);

/** A pumpkin broke at (x, y) while moving with (vx, vy): pulp and seeds burst out. */
export function spawnCrack(fx, x, y, vx = 0, vy = 0) {
  for (let i = 0; i < 18; i++) {
    const seed = i >= 13;
    const a = rand(0.15, Math.PI - 0.15); // mostly upwards
    const s = rand(1.8, 4.8);
    fx.bits.push({
      x,
      y,
      vx: vx * 0.6 + Math.cos(a) * s,
      vy: vy * 0.4 + Math.sin(a) * s,
      r: seed ? rand(0.035, 0.05) : rand(0.05, 0.11),
      color: seed ? COL.pulpSeed : COL.pulp[i % 3],
      seed,
      rot: rand(0, Math.PI),
      age: 0,
      life: rand(0.6, 1.0),
    });
  }
  // several cracks close together share one pop-up: "CRACK! ×2"
  const near = fx.pops.find((p) => p.age < 0.4 && Math.abs(p.x - x) < 3);
  if (near) {
    near.count++;
    near.age = Math.min(near.age, 0.15);
  } else fx.pops.push({ x, y, age: 0, life: 0.9, count: 1 });
  fx.shake = Math.max(fx.shake, 0.25);
}

/** Confetti burst at the finish flag. */
export function spawnConfetti(fx, x, y) {
  const colors = COL.confetti;
  for (let i = 0; i < 40; i++) {
    const a = rand(0.5, Math.PI - 0.5);
    const s = rand(4, 8);
    fx.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: rand(0.06, 0.1), color: colors[i % 5], seed: true, rot: rand(0, 3), age: 0, life: rand(1.2, 1.8) });
  }
}

/** Soft round puff (dust or smoke) that grows, drifts and fades. */
export function spawnPuff(fx, x, y, vx, vy, { r = 0.15, grow = 0.6, life = 0.8, color = '200,170,120', alpha = 0.5 } = {}) {
  if (fx.puffs.length > 160) return;
  fx.puffs.push({ x, y, vx, vy, r, grow, life, color, alpha, age: 0 });
}

export function updateFx(fx, dt) {
  for (const p of fx.puffs) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - dt * 1.5;
    p.vy *= 1 - dt * 1.5;
    p.r += p.grow * dt;
  }
  fx.puffs = fx.puffs.filter((p) => p.age < p.life);
  for (const b of fx.bits) {
    b.age += dt;
    b.vy -= 10 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.rot += dt * 6;
  }
  fx.bits = fx.bits.filter((b) => b.age < b.life);
  for (const p of fx.pops) p.age += dt;
  fx.pops = fx.pops.filter((p) => p.age < p.life);
  fx.shake = Math.max(0, fx.shake - dt);
}

export function clearFx(fx) {
  fx.bits.length = 0;
  fx.pops.length = 0;
  fx.puffs.length = 0;
  fx.shake = 0;
}

/** Camera offset in metres for the current shake. */
export function shakeOffset(fx) {
  if (fx.shake <= 0) return { x: 0, y: 0 };
  const k = (fx.shake / 0.25) * 0.12;
  return { x: rand(-k, k), y: rand(-k, k) };
}

/** Dust and smoke, inside the world transform (drawn behind the vehicle). */
export function drawPuffs(ctx, fx) {
  for (const p of fx.puffs) {
    const t = p.age / p.life;
    ctx.fillStyle = `rgba(${p.color},${p.alpha * (1 - t) * Math.min(1, t * 8)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Splatter bits, inside the world transform. */
export function drawFx(ctx, fx) {
  for (const b of fx.bits) {
    ctx.globalAlpha = Math.min(1, (1 - b.age / b.life) * 2);
    ctx.fillStyle = b.color;
    ctx.beginPath();
    if (b.seed) ctx.ellipse(b.x, b.y, b.r * 1.5, b.r, b.rot, 0, Math.PI * 2);
    else ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** "CRACK!" pop-ups, in the screen pass. toScreen(x, y) → CSS px; u = UI unit. */
export function drawPops(ctx, fx, toScreen, u) {
  if (HORROR) return NightUI.drawPops(ctx, fx, toScreen, u);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const p of fx.pops) {
    const t = p.age / p.life;
    const s = toScreen(p.x, p.y);
    const grow = t < 0.15 ? 0.6 + (t / 0.15) * 0.5 : 1.1 - Math.min(0.1, (t - 0.15) * 0.4);
    ctx.globalAlpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    ctx.font = `900 ${Math.round(u * 1.15 * grow)}px system-ui, sans-serif`;
    const y = s.y - u * 1.2 - t * u * 2.2;
    ctx.lineWidth = Math.max(3, u * 0.28);
    ctx.strokeStyle = COL.popLine;
    const text = p.count > 1 ? `${TXT.crack} ×${p.count}` : TXT.crack;
    ctx.strokeText(text, s.x, y);
    ctx.fillStyle = COL.popFill;
    ctx.fillText(text, s.x, y);
  }
  ctx.globalAlpha = 1;
}
