// Effects: skid marks that fade, tyre smoke, drift sparks (their colour shows the boost charge), boost puffs,
// wall-hit and bump sparks, cone dust, KO explosions with flying bits and a scorch mark, smoke from hurt karts and
// wrecks, shockwave rings, item sparkles. Fed once per sim step from the karts and the world's events.
import { COL } from './theme.js';
import { P, chargeLevel, speed } from './sim.js';
import { rearWheels, kartColor } from './kart.js';

const TAU = Math.PI * 2;
const SKID_LIFE = 9; // seconds a skid mark takes to fade
const SCORCH_LIFE = 16;
const MAX_SKIDS = 1400;
const MAX_PARTS = 700;

export function createFx() {
  return { skids: [], parts: [], rings: [], scorch: [], marks: new Map(), shake: 0, hurt: 0 };
}

const rnd = (a, b) => a + Math.random() * (b - a);

function add(fx, p) {
  if (fx.parts.length >= MAX_PARTS) fx.parts.shift();
  fx.parts.push(p);
}

function sparks(fx, x, y, n, color, vmin, vmax, size = 2.5) {
  for (let i = 0; i < n; i++) {
    const ang = rnd(0, TAU), v = rnd(vmin, vmax);
    add(fx, { kind: 'spark', x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 0, max: rnd(0.15, 0.35), color, size });
  }
}

/** After each sim step: skid marks, smoke and sparks from every kart, then the step's events. */
export function stepFx(fx, world, dt) {
  const me = world.karts[0];
  for (const k of world.karts) {
    if (k.out > 0) {
      // the wreck smokes and burns a little
      fx.marks.set(k.id, null);
      if (Math.random() < 0.35)
        add(fx, { kind: 'dark', x: k.x + rnd(-10, 10), y: k.y + rnd(-10, 10), vx: rnd(-15, 15), vy: rnd(-30, -10), life: 0, max: rnd(0.8, 1.3), size: rnd(9, 14), grow: 28 });
      if (Math.random() < 0.2) add(fx, { kind: 'flame', x: k.x + rnd(-12, 12), y: k.y + rnd(-10, 10), vx: rnd(-10, 10), vy: rnd(-40, -15), life: 0, max: rnd(0.25, 0.45), size: rnd(4, 7) });
      continue;
    }
    const wheels = rearWheels(k.x, k.y, k.a);
    const slip = Math.abs(k.slip);
    const sp = speed(k);
    const marking = ((k.drift && sp > 120) || slip > 130) && k.ghost <= 0 && k.surf !== 'mud';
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
    // a hurt kart smokes from the engine, more as it gets closer to a wreck
    if (k.hp < 45 && Math.random() < (45 - k.hp) / 70) {
      const c = Math.cos(k.a), s = Math.sin(k.a);
      add(fx, { kind: 'dark', x: k.x - c * 20, y: k.y - s * 20, vx: -k.vx * 0.2 + rnd(-15, 15), vy: -k.vy * 0.2 + rnd(-15, 15), life: 0, max: rnd(0.5, 0.9), size: rnd(6, 9), grow: 22 });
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
    // mud flies up from the wheels, ice sprays in a drift
    if (k.surf === 'mud' && sp > 140 && Math.random() < 0.5) {
      const wpt = wheels[Math.random() < 0.5 ? 0 : 1];
      add(fx, { kind: 'dust', col: COL.mudSplash, x: wpt.x, y: wpt.y, vx: -k.vx * 0.25 + rnd(-40, 40), vy: -k.vy * 0.25 + rnd(-40, 40), life: 0, max: rnd(0.35, 0.6), size: rnd(4, 7), grow: 10 });
    } else if (k.surf === 'ice' && (k.drift || slip > 90) && Math.random() < 0.45) {
      const wpt = wheels[Math.random() < 0.5 ? 0 : 1];
      add(fx, { kind: 'dust', col: COL.iceSpray, x: wpt.x, y: wpt.y, vx: -k.vx * 0.15 + rnd(-30, 30), vy: -k.vy * 0.15 + rnd(-30, 30), life: 0, max: rnd(0.4, 0.7), size: rnd(5, 9), grow: 20 });
    }
    k.roll = (k.roll || 0) + (k.vx * Math.cos(k.a) + k.vy * Math.sin(k.a)) * dt * 0.6;
  }

  for (const e of world.events) {
    if (e.type === 'wall') {
      const n = Math.min(14, 3 + Math.round(e.v / 60));
      sparks(fx, e.x, e.y, n, COL.hitSpark, 80, 120 + e.v * 0.6);
      for (let i = 0; i < 3; i++)
        add(fx, { kind: 'dust', x: e.x + rnd(-10, 10), y: e.y + rnd(-10, 10), vx: rnd(-40, 40), vy: rnd(-40, 40), life: 0, max: rnd(0.5, 0.8), size: rnd(10, 16), grow: 30 });
      if (e.kart === 0) fx.shake = Math.max(fx.shake, Math.min(1, e.v / 520));
    } else if (e.type === 'bump') {
      if (e.v > 80) sparks(fx, e.x, e.y, Math.min(18, 2 + Math.round(e.v / 45)), COL.hitSpark, 90, 140 + e.v * 0.7, 3);
      if (e.a === 0 || e.b === 0) fx.shake = Math.max(fx.shake, Math.min(1, e.v / 600));
    } else if (e.type === 'hit') {
      if (e.kart === 0) fx.hurt = Math.min(1, Math.max(fx.hurt, 0.35 + e.amount / 40));
    } else if (e.type === 'block') {
      sparks(fx, e.x, e.y, 10, COL.sparkBlue, 120, 260, 3);
    } else if (e.type === 'ko') {
      const k = world.karts[e.kart];
      const kc = kartColor(k);
      for (let i = 0; i < 16; i++) {
        const ang = rnd(0, TAU), v = rnd(30, 220);
        add(fx, { kind: 'flame', x: e.x, y: e.y, vx: Math.cos(ang) * v + e.vx * 0.3, vy: Math.sin(ang) * v + e.vy * 0.3, life: 0, max: rnd(0.35, 0.65), size: rnd(10, 20) });
      }
      for (let i = 0; i < 12; i++) {
        const ang = rnd(0, TAU), v = rnd(20, 90);
        add(fx, { kind: 'dark', x: e.x + rnd(-12, 12), y: e.y + rnd(-12, 12), vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 0, max: rnd(0.9, 1.6), size: rnd(14, 24), grow: 34 });
      }
      for (let i = 0; i < 12; i++) {
        const ang = rnd(0, TAU), v = rnd(160, 420);
        add(fx, {
          kind: 'bit', x: e.x, y: e.y, vx: Math.cos(ang) * v + e.vx * 0.4, vy: Math.sin(ang) * v + e.vy * 0.4,
          life: 0, max: rnd(0.8, 1.4), size: rnd(4, 8), a: rnd(0, TAU), va: rnd(-14, 14), color: i % 3 ? kc : COL.kartTyre,
        });
      }
      sparks(fx, e.x, e.y, 20, COL.sparkHot, 150, 480, 3.5);
      fx.rings.push({ x: e.x, y: e.y, R: 110, life: 0, max: 0.35, color: COL.shock });
      fx.scorch.push({ x: e.x, y: e.y, age: 0, r: rnd(34, 44) });
      if (fx.scorch.length > 30) fx.scorch.shift();
      const d = Math.hypot(e.x - me.x, e.y - me.y);
      if (e.kart === 0) fx.shake = 1;
      else if (d < 700) fx.shake = Math.max(fx.shake, 0.6 * (1 - d / 700));
    } else if (e.type === 'spin') {
      for (let i = 0; i < 8; i++)
        add(fx, { kind: 'smoke', x: e.x + rnd(-14, 14), y: e.y + rnd(-14, 14), vx: rnd(-60, 60), vy: rnd(-60, 60), life: 0, max: rnd(0.5, 0.9), size: rnd(10, 15), grow: 30 });
      if (e.kart === 0) fx.shake = Math.max(fx.shake, 0.4);
    } else if (e.type === 'item') {
      if (e.item === 'shock') {
        fx.rings.push({ x: e.x, y: e.y, R: P.shockR, life: 0, max: 0.45, color: COL.shock });
        fx.rings.push({ x: e.x, y: e.y, R: P.shockR * 0.7, life: -0.08, max: 0.4, color: COL.shock });
        if (e.kart === 0) fx.shake = Math.max(fx.shake, 0.5);
      } else if (e.item === 'shield') {
        fx.rings.push({ x: e.x, y: e.y, R: 60, life: 0, max: 0.3, color: COL.shield });
      } else if (e.item === 'boost') {
        const k = world.karts[e.kart];
        for (let i = 0; i < 16; i++) {
          const ang = k.a + Math.PI + rnd(-0.9, 0.9), v = rnd(100, 260);
          add(fx, { kind: 'spark', x: k.x - Math.cos(k.a) * 30, y: k.y - Math.sin(k.a) * 30, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 0, max: rnd(0.2, 0.4), color: COL.sparkHot, size: 3 });
        }
      }
    } else if (e.type === 'pickup') {
      sparks(fx, e.x, e.y, 8, COL.boxA, 80, 220, 3);
      sparks(fx, e.x, e.y, 8, COL.boxB, 80, 220, 3);
    } else if (e.type === 'spawn') {
      fx.rings.push({ x: e.x, y: e.y, R: 70, life: 0, max: 0.4, color: 'rgba(255,255,255,' });
    } else if (e.type === 'cone') {
      for (let i = 0; i < 3; i++)
        add(fx, { kind: 'dust', x: e.x, y: e.y, vx: rnd(-50, 50), vy: rnd(-50, 50), life: 0, max: rnd(0.35, 0.6), size: rnd(6, 10), grow: 24 });
    } else if (e.type === 'pad') {
      const k = world.karts[e.kart];
      sparks(fx, e.x, e.y, 10, COL.padGlow, 120, 280, 3);
      for (let i = 0; i < 8; i++) {
        const ang = k.a + Math.PI + rnd(-0.6, 0.6), v = rnd(120, 280);
        add(fx, { kind: 'spark', x: k.x - Math.cos(k.a) * 30, y: k.y - Math.sin(k.a) * 30, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, life: 0, max: rnd(0.2, 0.35), color: COL.sparkHot, size: 3 });
      }
    } else if (e.type === 'bumper') {
      sparks(fx, e.x, e.y, Math.min(16, 4 + Math.round(e.v / 50)), COL.padGlow, 120, 200 + e.v * 0.6, 3);
      const b = world.arena.tyres[e.i];
      fx.rings.push({ x: b.x, y: b.y, R: b.r + 50, life: 0, max: 0.25, color: COL.bumperFlash });
      const me0 = world.karts[0];
      if (Math.hypot(me0.x - e.x, me0.y - e.y) < 60) fx.shake = Math.max(fx.shake, Math.min(0.7, e.v / 700));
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
  for (const s of fx.scorch) s.age += dt;
  fx.scorch = fx.scorch.filter((s) => s.age < SCORCH_LIFE);
  for (const p of fx.parts) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const drag = p.kind === 'spark' ? 4 : p.kind === 'bit' ? 3 : 2.5;
    p.vx *= Math.exp(-drag * dt);
    p.vy *= Math.exp(-drag * dt);
    if (p.va) p.a += p.va * dt;
    if (p.grow) p.size += p.grow * dt;
  }
  fx.parts = fx.parts.filter((p) => p.life < p.max);
  for (const r of fx.rings) r.life += dt;
  fx.rings = fx.rings.filter((r) => r.life < r.max);
  fx.shake *= Math.exp(-7 * dt);
  fx.hurt *= Math.exp(-3 * dt);
}

/** Skid marks and scorch marks: on the floor, under everything else. Skids go in a few alpha buckets (cheap). */
export function drawSkids(ctx, fx) {
  for (const s of fx.scorch) {
    const a = 0.55 * Math.min(1, (SCORCH_LIFE - s.age) / 4);
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
    g.addColorStop(0, COL.scorch + a.toFixed(3) + ')');
    g.addColorStop(1, COL.scorch + '0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, TAU);
    ctx.fill();
  }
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

/** Smoke, dust and flying bits (under the karts). */
export function drawSmoke(ctx, fx) {
  for (const p of fx.parts) {
    const u = p.life / p.max;
    if (p.kind === 'bit') {
      ctx.globalAlpha = Math.min(1, (1 - u) * 3);
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      ctx.restore();
      ctx.globalAlpha = 1;
      continue;
    }
    if (p.kind !== 'smoke' && p.kind !== 'dust' && p.kind !== 'dark') continue;
    const base = p.kind === 'smoke' ? 0.3 : p.kind === 'dark' ? 0.42 : 0.45;
    const a = base * (1 - u) * (1 - u * 0.4);
    ctx.fillStyle = (p.kind === 'smoke' ? COL.smoke : p.kind === 'dark' ? COL.scorch : p.col || COL.dust) + a.toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, TAU);
    ctx.fill();
  }
}

/** Sparks, flame puffs and rings (over the karts). */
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
      ctx.fillStyle = u < 0.3 ? COL.flameCore : u < 0.6 ? COL.flame : COL.fire;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - u * 0.5), 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  for (const r of fx.rings) {
    if (r.life < 0) continue;
    const u = r.life / r.max;
    const rad = r.R * (1 - (1 - u) * (1 - u) * (1 - u) * 0.85);
    ctx.strokeStyle = r.color + (0.85 * (1 - u)).toFixed(3) + ')';
    ctx.lineWidth = 14 * (1 - u) + 2;
    ctx.beginPath();
    ctx.arc(r.x, r.y, rad, 0, TAU);
    ctx.stroke();
  }
}

/**
 * Screen-space streaks from the edges towards the middle while the player boosts (CSS px; amount 0..1).
 * They flicker: a new set every 1/30 s, from a small hash so no random state is kept.
 */
export function drawSpeedLines(ctx, w, h, amount, time) {
  if (amount <= 0.02) return;
  const frame = Math.floor(time * 30);
  const hash = (i) => {
    let x = Math.imul(frame * 31 + i * 7919, 2654435761) >>> 0;
    x ^= x >>> 15;
    return (Math.imul(x, 2246822519) >>> 0) / 4294967296;
  };
  const cx = w / 2, cy = h / 2, R = Math.hypot(w, h) / 2;
  ctx.save();
  ctx.strokeStyle = COL.speedLine;
  ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const ang = hash(i) * TAU;
    const len = R * (0.12 + 0.2 * hash(i + 100)) * amount;
    const r0 = R * (0.98 - 0.08 * hash(i + 200));
    ctx.globalAlpha = (0.12 + 0.22 * hash(i + 300)) * amount;
    ctx.lineWidth = 1.5 + 2.5 * hash(i + 400);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    ctx.lineTo(cx + Math.cos(ang) * (r0 - len), cy + Math.sin(ang) * (r0 - len));
    ctx.stroke();
  }
  ctx.restore();
}
