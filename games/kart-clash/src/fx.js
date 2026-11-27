// Effects: skid marks that fade, tyre smoke, drift sparks (their colour shows the boost charge), boost puffs,
// wall-hit sparks and cone dust. Fed once per sim step from the karts and the world's events.
import { COL } from './theme.js';
import { chargeLevel, speed } from './sim.js';
import { rearWheels } from './kart.js';

const TAU = Math.PI * 2;
const SKID_LIFE = 9; // seconds a skid mark takes to fade
const MAX_SKIDS = 1400;
const MAX_PARTS = 500;

export function createFx() {
  return { skids: [], parts: [], marks: new Map(), shake: 0 };
}

const rnd = (a, b) => a + Math.random() * (b - a);

function add(fx, p) {
  if (fx.parts.length >= MAX_PARTS) fx.parts.shift();
  fx.parts.push(p);
}

/** After each sim step: skid marks, smoke and sparks from every kart, then the step's events. */
export function stepFx(fx, world, dt) {
  for (const k of world.karts) {
    const wheels = rearWheels(k.x, k.y, k.a);
    const slip = Math.abs(k.slip);
    const sp = speed(k);
    const marking = (k.drift && sp > 120) || slip > 130;
    const prev = fx.marks.get(k.id);
    if (marking && prev) {
      const w = Math.min(1, 0.45 + slip / 260);
      for (let i = 0; i < 2; i++) {
        fx.skids.push({ x1: prev[i].x, y1: prev[i].y, x2: wheels[i].x, y2: wheels[i].y, age: 0, w });
      }
      if (fx.skids.length > MAX_SKIDS) fx.skids.splice(0, fx.skids.length - MAX_SKIDS);
    }
    fx.marks.set(k.id, marking ? wheels : null);

    // tyre smoke while sliding
    if (marking && Math.random() < 0.55) {
      const wpt = wheels[Math.random() < 0.5 ? 0 : 1];
      add(fx, {
        kind: 'smoke', x: wpt.x, y: wpt.y,
        vx: -k.vx * 0.12 + rnd(-20, 20), vy: -k.vy * 0.12 + rnd(-20, 20),
        life: 0, max: rnd(0.5, 0.9), size: rnd(9, 14), grow: rnd(26, 40),
      });
    }
    // drift sparks: white while charging, blue for a small boost, orange for a big one
    if (k.drift) {
      const lvl = chargeLevel(k);
      const color = lvl === 2 ? COL.sparkHot : lvl === 1 ? COL.sparkBlue : COL.spark;
      const n = lvl === 0 ? 1 : 2;
      for (let i = 0; i < n; i++) {
        if (Math.random() > (lvl === 0 ? 0.35 : 0.8)) continue;
        const wpt = wheels[k.drift > 0 ? 0 : 1]; // the outside wheel
        const ang = k.a + Math.PI + rnd(-0.7, 0.7);
        const v = rnd(120, 260);
        add(fx, { kind: 'spark', x: wpt.x, y: wpt.y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 0, max: rnd(0.15, 0.3), color, size: lvl ? 3 : 2 });
      }
    }
    // boost: puffs behind the exhaust
    if (k.boost > 0 && Math.random() < 0.7) {
      const c = Math.cos(k.a), s = Math.sin(k.a);
      add(fx, {
        kind: 'flame', x: k.x - c * 34 + rnd(-4, 4), y: k.y - s * 34 + rnd(-4, 4),
        vx: -c * 160 + rnd(-30, 30), vy: -s * 160 + rnd(-30, 30), life: 0, max: rnd(0.18, 0.32), size: rnd(5, 8),
      });
    }
    k.roll = (k.roll || 0) + (k.vx * Math.cos(k.a) + k.vy * Math.sin(k.a)) * dt * 0.6;
  }

  for (const e of world.events) {
    if (e.type === 'wall') {
      const n = Math.min(14, 3 + Math.round(e.v / 60));
      for (let i = 0; i < n; i++) {
        const ang = rnd(0, TAU), v = rnd(80, 120 + e.v * 0.6);
        add(fx, { kind: 'spark', x: e.x, y: e.y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 0, max: rnd(0.15, 0.35), color: COL.hitSpark, size: 2.5 });
      }
      for (let i = 0; i < 3; i++)
        add(fx, { kind: 'dust', x: e.x + rnd(-10, 10), y: e.y + rnd(-10, 10), vx: rnd(-40, 40), vy: rnd(-40, 40), life: 0, max: rnd(0.5, 0.8), size: rnd(10, 16), grow: 30 });
      if (e.kart === 0) fx.shake = Math.max(fx.shake, Math.min(1, e.v / 520));
    } else if (e.type === 'cone') {
      for (let i = 0; i < 3; i++)
        add(fx, { kind: 'dust', x: e.x, y: e.y, vx: rnd(-50, 50), vy: rnd(-50, 50), life: 0, max: rnd(0.35, 0.6), size: rnd(6, 10), grow: 24 });
    } else if (e.type === 'boost') {
      const k = world.karts[e.kart];
      for (let i = 0; i < (e.level === 2 ? 16 : 9); i++) {
        const ang = k.a + Math.PI + rnd(-0.9, 0.9), v = rnd(100, 260);
        add(fx, { kind: 'spark', x: k.x - Math.cos(k.a) * 30, y: k.y - Math.sin(k.a) * 30, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 0, max: rnd(0.2, 0.4), color: e.level === 2 ? COL.sparkHot : COL.sparkBlue, size: 3 });
      }
    }
  }
}

/** Every frame: age the particles and skid marks. */
export function updateFx(fx, dt) {
  for (const s of fx.skids) s.age += dt;
  let n = 0;
  while (n < fx.skids.length && fx.skids[n].age > SKID_LIFE) n++;
  if (n) fx.skids.splice(0, n);
  for (const p of fx.parts) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const drag = p.kind === 'spark' ? 4 : 2.5;
    p.vx *= Math.exp(-drag * dt);
    p.vy *= Math.exp(-drag * dt);
    if (p.grow) p.size += p.grow * dt;
  }
  fx.parts = fx.parts.filter((p) => p.life < p.max);
  fx.shake *= Math.exp(-7 * dt);
}

/** Skid marks: on the floor, under everything else. Drawn in a few alpha buckets to keep it cheap. */
export function drawSkids(ctx, fx) {
  ctx.lineCap = 'round';
  const buckets = 6;
  for (let b = 0; b < buckets; b++) {
    const lo = (b / buckets) * SKID_LIFE, hi = ((b + 1) / buckets) * SKID_LIFE;
    const alpha = 0.34 * (1 - (b + 0.5) / buckets);
    ctx.strokeStyle = COL.skid + alpha.toFixed(3) + ')';
    ctx.lineWidth = 8;
    ctx.beginPath();
    let any = false;
    for (const s of fx.skids) {
      if (s.age < lo || s.age >= hi) continue;
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      any = true;
    }
    if (any) ctx.stroke();
  }
}

/** Smoke and dust (under the karts). */
export function drawSmoke(ctx, fx) {
  for (const p of fx.parts) {
    if (p.kind !== 'smoke' && p.kind !== 'dust') continue;
    const u = p.life / p.max;
    const a = (p.kind === 'smoke' ? 0.3 : 0.45) * (1 - u) * (1 - u * 0.4);
    ctx.fillStyle = (p.kind === 'smoke' ? COL.smoke : COL.dust) + a.toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, TAU);
    ctx.fill();
  }
}

/** Sparks and flame puffs (over the karts). */
export function drawSparks(ctx, fx) {
  ctx.lineCap = 'round';
  for (const p of fx.parts) {
    const u = p.life / p.max;
    if (p.kind === 'spark') {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = 1 - u * 0.6;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
      ctx.stroke();
    } else if (p.kind === 'flame') {
      ctx.globalAlpha = 1 - u;
      ctx.fillStyle = u < 0.4 ? COL.flameCore : COL.flame;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - u * 0.5), 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
