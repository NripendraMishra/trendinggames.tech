// The pour animation. The rules have already moved the layers (sim.js pour); here the source bottle lifts and
// leans towards the target, grains leave its top one by one and fly in a stream (simple projectiles, CSS px)
// to the target's mouth, where they drop in as free grains (sand.js). A bottle is "busy" while it is pouring or
// still receiving grains: it can't be picked until it is calm again.
import { GW, PER_LAYER, takeGrain, dropIn, pourColumn, newShade, shadeRgb } from './sand.js';

const MAX_LIFT_T = 0.6; // s: the longest the flight over to the target may take before the sand runs
const BACK_T = 0.2; // s: settling back after the last grain
const G = 2600; // px/s² for grains in the air
export const LEAN = 0.75; // rad

export function createPours() {
  // landed: grains that dropped into a bottle since main.js last looked; events: 'tip' (sand starts to run),
  // 'down' (a bottle is back on the shelf), read and cleared by main.js for the sounds
  return { list: [], stream: [], landed: 0, events: [] };
}

export function clearPours(P) {
  P.list.length = 0;
  P.stream.length = 0;
  P.landed = 0;
  P.events.length = 0;
}

/** color = colour index; layers = how many layers move. */
export function startPour(P, from, to, color, layers) {
  P.list.push({ from, to, color, total: layers * PER_LAYER, emitted: 0, acc: 0, t: 0, phase: 'lift' });
}

const emitTime = (total) => 0.22 + (total / PER_LAYER) * 0.16; // seconds the stream runs

/** Is bottle i pouring, being poured into, or still settling grains in? */
export function busy(P, tubes, i) {
  return P.list.some((p) => p.from === i || p.to === i) || P.stream.some((s) => s.to === i) || tubes[i].free.length > 0;
}

/**
 * Where a bottle should be: dx / lift (px, from its spot) and lean (rad). A pouring bottle flies over to the
 * target and leans with its mouth just above the target's mouth; `picked` = the bottle the player selected.
 */
export function poseTarget(P, i, picked, spots) {
  const s = spots[i];
  const p = P.list.find((q) => q.from === i);
  if (p && p.phase !== 'back') {
    const t = spots[p.to];
    const side = t.x > s.x ? 1 : -1; // comes in from its own side, leaning towards the target
    const lean = side * LEAN;
    const L = s.h + s.cs * 1.3;
    // bottom just clear of the rims, mouth straight over the target's mouth: the sand falls in a long stream
    const by = t.y - t.cs * 2;
    const bx = t.x + t.w / 2 - side * t.cs * 1.2 - Math.sin(lean) * L;
    return { dx: bx - (s.x + s.w / 2), lift: s.y + s.h - by, lean };
  }
  return { dx: 0, lift: picked === i ? s.w * 0.45 : 0, lean: 0 };
}

export function updatePours(P, dt, tubes, spots, poses) {
  for (let k = P.list.length - 1; k >= 0; k--) {
    const p = P.list[k];
    p.t += dt;
    // the sand starts to run once the bottle is in place over the target
    const want = poseTarget(P, p.from, -1, spots);
    const pose = poses[p.from];
    const there = Math.hypot(want.dx - pose.dx, want.lift - pose.lift) < spots[p.from].cs * 1.5 && Math.abs(want.lean - pose.lean) < 0.06;
    if (p.phase === 'lift' && (there || p.t >= MAX_LIFT_T)) {
      p.phase = 'emit';
      p.t = 0;
      P.events.push({ type: 'tip', i: p.from });
    }
    if (p.phase === 'emit') {
      p.acc += (p.total / emitTime(p.total)) * dt;
      const from = spots[p.from];
      const side = Math.sign(poses[p.from].lean) || 1;
      while (p.acc >= 1 && p.emitted < p.total) {
        const at = takeGrain(tubes[p.from], p.color);
        if (at < 0) {
          p.acc = 0; // its grains have not landed yet: wait for them
          break;
        }
        p.acc -= 1;
        p.emitted++;
        // the grain first slides down the low side of the leaning bottle to the lip (bottle frame, px)
        const lx = ((at % GW) + 0.5) * from.cs;
        const ly = (Math.floor(at / GW) + 0.5) * from.cs;
        const ex = side > 0 ? from.w - from.cs * (0.8 + Math.random() * 1.2) : from.cs * (0.8 + Math.random() * 1.2);
        const ey = -from.cs * 1.3;
        // first across onto the low wall, then along it to the lip
        const wx = side > 0 ? from.w - from.cs * (0.5 + Math.random()) : from.cs * (0.5 + Math.random());
        const T1 = Math.abs(wx - lx) / 900;
        const T = T1 + 0.03 + Math.hypot(ex - wx, ey - ly) / 1100;
        P.stream.push({ phase: 'slide', from: p.from, to: p.to, c: p.color, s: newShade(), lx, ly, wx, ex, ey, t: 0, T1, T, x: 0, y: 0 });
      }
      if (p.emitted >= p.total) p.phase = 'drain';
    }
    if (p.phase === 'drain' && !P.stream.some((g) => g.phase === 'slide' && g.from === p.from)) {
      // the last grain has left the lip: back to the shelf
      p.phase = 'back';
      p.t = 0;
    } else if (p.phase === 'back' && p.t >= BACK_T) {
      P.list.splice(k, 1);
      P.events.push({ type: 'down', i: p.from });
    }
  }
  for (let k = P.stream.length - 1; k >= 0; k--) {
    const g = P.stream[k];
    g.t += dt;
    if (g.phase === 'slide') {
      let px;
      let py;
      if (g.t < g.T1) {
        px = g.lx + (g.wx - g.lx) * (g.t / g.T1);
        py = g.ly;
      } else {
        const f = Math.min(1, (g.t - g.T1) / (g.T - g.T1));
        px = g.wx + (g.ex - g.wx) * f;
        py = g.ly + (g.ey - g.ly) * f;
      }
      const at = toWorld(spots[g.from], poses[g.from], px, py);
      g.x = at.x;
      g.y = at.y;
      if (g.t >= g.T) launch(g, spots[g.to]);
      continue;
    }
    const t = Math.min(g.t, g.T);
    g.x = g.x0 + g.vx * t;
    g.y = g.y0 + g.vy * t + 0.5 * G * t * t;
    if (g.t < g.T) continue;
    const s = spots[g.to];
    const vy = (g.vy + G * g.T) / s.cs; // rows/s
    dropIn(tubes[g.to], pourColumn(), -2, Math.max(8, vy), g.c, g.s);
    P.landed++;
    P.stream.splice(k, 1);
  }
}

/** Bottle frame (px, inside top left = 0, 0) → screen, with the bottle's pose. */
function toWorld(s, pose, lx, ly) {
  const bx = s.x + s.w / 2 + pose.dx;
  const by = s.y + s.h - pose.lift;
  const vx = lx - s.w / 2;
  const vy = ly - s.h;
  const c = Math.cos(pose.lean);
  const n = Math.sin(pose.lean);
  return { x: bx + vx * c - vy * n, y: by + vx * n + vy * c };
}

/** A grain leaves the lip: a projectile aimed at the middle of the target's mouth. */
function launch(g, to) {
  g.phase = 'fly';
  g.x0 = g.x;
  g.y0 = g.y;
  const tx = to.x + to.w / 2 + (Math.random() - 0.5) * to.cs * 2;
  const dx = tx - g.x0;
  const dy = to.y - to.cs * 1.3 - g.y0;
  // time in the air: a free fall when the target is lower, a longer arc when it is far or higher
  g.T = Math.max(dy > 0 ? Math.sqrt((2 * dy) / G) : 0, 0.12 + Math.hypot(dx, dy) / 2200) * (0.95 + Math.random() * 0.1);
  g.vx = dx / g.T;
  g.vy = dy / g.T - 0.5 * G * g.T;
  g.t = 0;
}

/** Grains in the air, in CSS px. cs = grain size. */
export function drawStream(ctx, P, cs) {
  for (const g of P.stream) {
    const [r, gg, b] = shadeRgb(g.c, g.s);
    ctx.fillStyle = `rgb(${r},${gg},${b})`;
    ctx.fillRect(g.x - cs / 2, g.y - cs / 2, cs, cs);
  }
}

export const STREAM_G = G;
