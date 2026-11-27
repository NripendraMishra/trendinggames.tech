// Kart physics and the arena. No DOM: main.js runs it, and later the bots and the check scripts run it too.
// The world steps at a fixed 60 Hz (DT). Karts are circles for collisions; the drawing shows a kart shape.
//
// Driving model (top-down): the velocity is split into a forward part (along the kart's heading) and a sideways
// part. Throttle and brake change the forward part; grip kills the sideways part quickly, so the kart goes where
// it points. While drifting the grip drops, so the kart slides sideways through the turn. A drift held long enough
// charges a boost (two levels), which fires when the drift ends.

export const DT = 1 / 60;
export const KART_R = 25; // collision radius
export const CONE_R = 11;

export const P = {
  acc: 640, // forward acceleration with throttle (units/s²)
  maxSpeed: 520,
  revMax: 200,
  brake: 1300,
  roll: 190, // slowing down with no throttle
  steer: 3.0, // turn rate at full lock (rad/s)
  steerFullAt: 240, // speed at which steering reaches full strength
  steerEase: 10, // how fast the wheel follows the keys (1/s)
  grip: 11, // sideways damping (1/s)
  driftGrip: 3.2, // sideways damping in a drift: the kart slides about 30-45 degrees
  driftSteer: 2.6,
  driftMin: 230, // speed needed to start a drift
  driftDrag: 0.16, // a drift bleeds a little speed (1/s)
  charge1: 0.55, // seconds of drift for a small boost
  charge2: 1.3, // seconds of drift for a big boost
  boost1: 0.55, // small boost length (s)
  boost2: 1.1,
  boostSpeed: 790,
  boostAcc: 1500,
  wallBounce: 0.45,
  wallSlide: 0.88, // speed kept along the wall when hitting it
  coneDrag: 2.4,
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const approach = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

export function createWorld(arena) {
  return {
    arena,
    karts: [],
    cones: arena.cones.map((c) => ({ x: c.x, y: c.y, vx: 0, vy: 0, a: 0, va: 0 })),
    t: 0,
    events: [], // what happened this step (wall hits, drift start, boosts): drawing and sound read it
  };
}

export function addKart(world, { x, y, a, color = 0, num = 1, name = '' }) {
  const k = {
    id: world.karts.length,
    x, y, a,
    px: x, py: y, pa: a, // last step's pose, for smooth drawing between steps
    vx: 0, vy: 0,
    steer: 0, // the wheel, -1..1, eased towards the keys
    drift: 0, // 0 = gripping, -1 / 1 = drifting left / right
    charge: 0, // seconds of drift so far
    boost: 0, // boost seconds left
    boostMax: 0,
    slip: 0, // sideways speed (for skid marks and smoke)
    color, num, name,
  };
  world.karts.push(k);
  return k;
}

export const forwardSpeed = (k) => k.vx * Math.cos(k.a) + k.vy * Math.sin(k.a);
export const speed = (k) => Math.hypot(k.vx, k.vy);
/** 0, 1 or 2: how far the current drift has charged. */
export const chargeLevel = (k) => (!k.drift ? 0 : k.charge >= P.charge2 ? 2 : k.charge >= P.charge1 ? 1 : 0);

/** One kart, one step. input = { up, down, left, right, drift } (booleans) or { throttle, steer, drift } (numbers). */
function driveKart(world, k, input, dt) {
  const throttle = input.throttle ?? (input.up ? 1 : 0) - (input.down ? 1 : 0);
  const steerIn = input.steer ?? (input.right ? 1 : 0) - (input.left ? 1 : 0);
  k.steer = approach(k.steer, steerIn, P.steerEase * dt);

  // 1. turn the nose (weak at a crawl, full at speed, mirrored when reversing)
  let vf = forwardSpeed(k);
  const sp = Math.hypot(k.vx, k.vy);
  if (!k.drift && input.drift && Math.abs(steerIn) > 0.3 && vf > P.driftMin) {
    k.drift = Math.sign(steerIn);
    k.charge = 0;
    world.events.push({ type: 'drift', kart: k.id });
  } else if (k.drift && (!input.drift || vf < P.driftMin * 0.55)) {
    endDrift(world, k, vf >= P.driftMin * 0.55);
  }
  if (k.drift) {
    // the kart keeps turning into the drift; counter-steering opens the line, steering in tightens it
    const s = k.drift * 0.7 + k.steer * 0.45;
    k.a += P.driftSteer * s * dt;
    k.charge += dt * (k.steer * k.drift > 0.2 ? 1.25 : 0.8);
  } else {
    // full strength from steerFullAt, then a little weaker towards top speed
    const grow = clamp(sp / P.steerFullAt, 0, 1), fade = 1 - 0.3 * clamp((sp - P.steerFullAt) / 400, 0, 1);
    k.a += P.steer * k.steer * grow * fade * (vf < -5 ? -1 : 1) * dt;
  }

  // 2. split the speed along the new heading: forward and sideways
  const fx = Math.cos(k.a), fy = Math.sin(k.a);
  vf = k.vx * fx + k.vy * fy;
  let vr = -k.vx * fy + k.vy * fx;

  // 3. throttle and brake on the forward part
  const top = k.boost > 0 ? P.boostSpeed : P.maxSpeed;
  if (throttle > 0) {
    if (vf < top) vf = Math.min(top, vf + P.acc * throttle * dt);
  } else if (throttle < 0) {
    if (vf > 0) vf = Math.max(0, vf - P.brake * -throttle * dt);
    else vf = Math.max(-P.revMax, vf - P.acc * 0.6 * -throttle * dt);
  } else {
    vf = approach(vf, 0, P.roll * dt);
  }
  if (k.boost > 0 && throttle < 0) k.boost = 0; // braking cancels a boost
  if (k.boost > 0) {
    vf = Math.min(P.boostSpeed, vf + P.boostAcc * dt);
    k.boost = Math.max(0, k.boost - dt);
  }

  // 4. grip kills the sideways part: fast when gripping, slowly while drifting. In a drift part of the lost
  // sideways speed goes forward again, so a good drift does not stall the kart.
  const keep = Math.exp(-(k.drift ? P.driftGrip : P.grip) * dt);
  const lost = Math.abs(vr) * (1 - keep);
  vr *= keep;
  if (k.drift) vf = Math.min(top, vf * Math.exp(-P.driftDrag * dt) + lost * 0.55);
  // speed limit on the whole speed (forward + sideways): above it the kart never speeds up, it eases down
  // (after a boost ends, or when a drift swings speed round)
  const cap = k.drift ? top * 0.95 : top;
  const tot = Math.hypot(vf, vr);
  if (tot > cap) {
    const from = Math.min(tot, Math.max(sp, cap));
    const s = Math.max(cap, from - ((from - cap) * 3 + 40) * dt) / tot;
    vf *= s;
    vr *= s;
  }
  k.slip = vr;

  k.vx = fx * vf - fy * vr;
  k.vy = fy * vf + fx * vr;
  k.x += k.vx * dt;
  k.y += k.vy * dt;
}

function endDrift(world, k, fire) {
  const lvl = chargeLevel(k);
  k.drift = 0;
  if (fire && lvl > 0) {
    k.boost = k.boostMax = lvl === 2 ? P.boost2 : P.boost1;
    world.events.push({ type: 'boost', kart: k.id, level: lvl });
  }
  k.charge = 0;
}

// ---------- collisions ----------

/** Keep a circle inside the rounded-rectangle floor. Returns the speed into the wall (0 if no hit). */
function containArena(a, o, r, bounce, slide) {
  const R = a.r;
  const qx = clamp(o.x, R, a.w - R), qy = clamp(o.y, R, a.h - R);
  const dx = o.x - qx, dy = o.y - qy;
  const d = Math.hypot(dx, dy);
  const lim = R - r;
  if (d <= lim) return 0;
  const nx = dx / d, ny = dy / d; // outward
  o.x = qx + nx * lim;
  o.y = qy + ny * lim;
  return reflect(o, nx, ny, bounce, slide);
}

/** Velocity bounce off a surface with outward normal (nx, ny) pointing INTO the surface. */
function reflect(o, nx, ny, bounce, slide) {
  const vn = o.vx * nx + o.vy * ny;
  if (vn <= 0) return 0;
  const tx = o.vx - vn * nx, ty = o.vy - vn * ny;
  o.vx = tx * slide - vn * bounce * nx;
  o.vy = ty * slide - vn * bounce * ny;
  return vn;
}

/** Push a circle out of a solid circle. Returns the impact speed. */
function pushOutCircle(o, r, c, bounce, slide) {
  const dx = o.x - c.x, dy = o.y - c.y;
  const d = Math.hypot(dx, dy) || 0.001;
  const lim = r + c.r;
  if (d >= lim) return 0;
  const nx = dx / d, ny = dy / d; // from the obstacle to the circle
  o.x = c.x + nx * lim;
  o.y = c.y + ny * lim;
  return reflect(o, -nx, -ny, bounce, slide);
}

/** Push a circle out of an axis-aligned box. Returns the impact speed. */
function pushOutBox(o, r, b, bounce, slide) {
  const hw = b.w / 2, hh = b.h / 2;
  const qx = clamp(o.x, b.x - hw, b.x + hw), qy = clamp(o.y, b.y - hh, b.y + hh);
  let dx = o.x - qx, dy = o.y - qy;
  let d = Math.hypot(dx, dy);
  if (d >= r) return 0;
  if (d < 0.001) {
    // centre inside the box: push out along the nearest side
    const ex = hw - Math.abs(o.x - b.x), ey = hh - Math.abs(o.y - b.y);
    if (ex < ey) { dx = Math.sign(o.x - b.x) || 1; dy = 0; o.x = b.x + dx * (hw + r); }
    else { dx = 0; dy = Math.sign(o.y - b.y) || 1; o.y = b.y + dy * (hh + r); }
    return reflect(o, -dx, -dy, bounce, slide);
  }
  const nx = dx / d, ny = dy / d;
  o.x = qx + nx * r;
  o.y = qy + ny * r;
  return reflect(o, -nx, -ny, bounce, slide);
}

/** Everything solid a circle can hit. Returns the strongest impact { v, x, y } or null. */
function collideSolid(world, o, r, bounce, slide) {
  const a = world.arena;
  let best = null;
  const hit = (v, x, y) => {
    if (v > 0 && (!best || v > best.v)) best = { v, x, y };
  };
  hit(containArena(a, o, r, bounce, slide), o.x, o.y);
  hit(pushOutCircle(o, r, a.island, bounce, slide), o.x, o.y);
  for (const t of a.tyres) hit(pushOutCircle(o, r, t, bounce, slide), o.x, o.y);
  for (const b of a.crates) hit(pushOutBox(o, r, b, bounce, slide), o.x, o.y);
  return best;
}

function kartHitsCones(world, k) {
  for (const c of world.cones) {
    const dx = c.x - k.x, dy = c.y - k.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const lim = KART_R + CONE_R;
    if (d >= lim) continue;
    const nx = dx / d, ny = dy / d;
    c.x = k.x + nx * lim;
    c.y = k.y + ny * lim;
    const vn = k.vx * nx + k.vy * ny; // kart speed towards the cone
    if (vn > 0) {
      c.vx += nx * vn * 1.35 + k.vx * 0.25;
      c.vy += ny * vn * 1.35 + k.vy * 0.25;
      c.va += (Math.random() - 0.5) * vn * 0.08;
      k.vx -= nx * vn * 0.08;
      k.vy -= ny * vn * 0.08;
      if (vn > 120) world.events.push({ type: 'cone', kart: k.id, x: c.x, y: c.y, v: vn });
    }
  }
}

function moveCones(world, dt) {
  const cs = world.cones;
  for (const c of cs) {
    if (c.vx === 0 && c.vy === 0 && c.va === 0) continue;
    const f = Math.exp(-P.coneDrag * dt);
    c.vx *= f;
    c.vy *= f;
    c.va *= Math.exp(-3 * dt);
    if (Math.hypot(c.vx, c.vy) < 4) c.vx = c.vy = 0;
    if (Math.abs(c.va) < 0.05) c.va = 0;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.a += c.va * dt;
    collideSolid(world, c, CONE_R, 0.55, 0.8);
  }
  // cones push each other apart (no bounce, just no overlap)
  for (let i = 0; i < cs.length; i++)
    for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= CONE_R * 2 || d < 0.001) continue;
      const push = (CONE_R * 2 - d) / 2, nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv < 0) {
        a.vx += nx * rv * 0.5; a.vy += ny * rv * 0.5;
        b.vx -= nx * rv * 0.5; b.vy -= ny * rv * 0.5;
      }
    }
}

/** Advance the world by one fixed step. inputs[i] is kart i's input (missing = no keys). */
export function step(world, inputs) {
  world.events.length = 0;
  for (const k of world.karts) {
    k.px = k.x; k.py = k.y; k.pa = k.a;
    driveKart(world, k, inputs[k.id] || {}, DT);
    const hit = collideSolid(world, k, KART_R, P.wallBounce, P.wallSlide);
    if (hit && hit.v > 60) {
      world.events.push({ type: 'wall', kart: k.id, v: hit.v, x: k.x, y: k.y });
      if (k.drift && hit.v > 220) endDrift(world, k, false); // a hard hit spoils the drift
    }
    kartHitsCones(world, k);
  }
  moveCones(world, DT);
  world.t += DT;
}
