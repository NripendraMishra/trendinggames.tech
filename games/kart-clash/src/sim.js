// Kart physics and the arena. No DOM: main.js runs it, and later the bots and the check scripts run it too.
// The world steps at a fixed 60 Hz (DT). Karts are circles for collisions; the drawing shows a kart shape.
//
// Driving model (top-down): the velocity is split into a forward part (along the kart's heading) and a sideways
// part. Throttle and brake change the forward part; grip kills the sideways part quickly, so the kart goes where
// it points. While drifting the grip drops, so the kart slides sideways through the turn. A drift held long enough
// charges a boost (two levels), which fires when the drift ends.
//
// Battle rules: karts bump each other (equal mass; a shield makes a kart heavy). The kart pushing into the other
// one deals damage; boosting rams hit harder. At 0 HP the kart is wrecked (knocked out): the kart that did it gets
// a KO point, the wreck comes back after a few seconds as a see-through ghost that cannot hit or be hit.
// Item boxes give one power-up: boost, shield, oil slick (spins out whoever drives over it) or shockwave.
//
// Arena features (arena.js): mud slows karts down, ice takes the grip away, boost pads give a short boost,
// bumpers (tyre stacks with bumper: true) kick karts back hard.

export const DT = 1 / 60;
export const KART_R = 25; // collision radius
export const CONE_R = 11;
export const HP = 100;
export const ITEMS = ['boost', 'shield', 'oil', 'shock'];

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
  // battle
  kartBounce: 0.55, // how bouncy kart-to-kart hits are
  bumpMin: 120, // closing speed below this does no damage
  bumpDmg: 0.1, // damage per unit of closing speed above bumpMin
  boostRam: 1.3, // a boosting kart hits this much harder
  stunGrip: 2.4, // grip just after a hard hit: the kart slides away
  wallDmgMin: 260, // after being bumped, hitting a wall harder than this hurts (and counts for the bumper)
  wallDmg: 0.07,
  credit: 1.5, // seconds a bump still counts for walls and wrecks
  respawn: 2.6, // seconds out after a wreck
  ghost: 2.2, // seconds see-through after coming back
  boxR: 30,
  boxRespawn: 7,
  itemDelay: 0.7, // the item roulette spins this long before it can be used
  itemBoost: 1.3,
  shieldTime: 5,
  shieldMass: 3,
  shieldKick: 260,
  oilR: 46,
  oilLife: 14,
  oilSafe: 1.0, // the dropper cannot slip on its own oil this long
  oilDmg: 12,
  spinTime: 1.1,
  shockR: 280,
  shockDmg: 34,
  shockPush: 640,
  // arena features
  mudTop: 0.58, // top speed in mud (share of normal)
  mudAcc: 0.6,
  iceGrip: 1.5, // sideways damping on ice (normal grip is 11)
  iceDriftGrip: 1.1,
  iceSteer: 0.8,
  iceAcc: 0.65,
  padR: 52, // a kart this close to a pad's centre gets its boost
  padBoost: 0.75,
  padWait: 0.8, // seconds before the same kart can take a pad again
  bumperBounce: 1.1,
  bumperKick: 420, // speed a bumper throws a kart back with, at least
};

const NONE = {};

const inBlob = (z, x, y) => {
  const dx = (x - z.x) / z.rx, dy = (y - z.y) / z.ry;
  return dx * dx + dy * dy < 1;
};
/** The ground under (x, y): 'mud', 'ice' or null (normal floor). Mud and ice patches are ellipses {x, y, rx, ry}. */
export function surfaceAt(a, x, y) {
  for (const z of a.mud) if (inBlob(z, x, y)) return 'mud';
  for (const z of a.ice) if (inBlob(z, x, y)) return 'ice';
  return a.iceFloor ? 'ice' : null;
}

/** Small seeded random numbers (mulberry32), so a match can be replayed by the check scripts. */
export function rngFrom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const approach = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

export function createWorld(arena, seed = 1) {
  return {
    arena,
    karts: [],
    cones: arena.cones.map((c) => ({ x: c.x, y: c.y, vx: 0, vy: 0, a: 0, va: 0 })),
    boxes: (arena.boxes || []).map((b) => ({ x: b.x, y: b.y, t: 0 })), // t = seconds until it is back (0 = there)
    bumpT: arena.tyres.map(() => -9), // when each bumper last kicked someone (for the flash)
    oils: [],
    nextId: 1,
    rng: rngFrom(seed),
    t: 0,
    events: [], // what happened this step (wall hits, bumps, KOs, items...): drawing and sound read it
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
    hp: HP,
    out: 0, // seconds until a wrecked kart comes back (0 = in play)
    ghost: 0, // seconds left see-through after coming back
    shield: 0,
    spin: 0, // seconds left spinning out (oil)
    spinDir: 1,
    stun: 0, // seconds of low grip after a hard hit
    item: null,
    itemReady: 0, // world time when the held item can be used
    lastHitBy: -1, // who bumped this kart last, and when (walls and wrecks count for them)
    lastHitT: -99,
    ko: 0, // karts this one knocked out
    wrecks: 0,
    dealt: 0, // damage dealt (breaks ties)
    surf: null, // the ground under the kart: null, 'mud' or 'ice'
    padT: -9, // when the kart last took a boost pad
    dmgOut: 1, // damage this kart deals / takes (x normal): the bot levels set it
    dmgIn: 1,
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
  if (k.spin > 0) {
    // spinning out on oil: no control, the kart turns round and round and slows down
    k.spin = Math.max(0, k.spin - dt);
    k.drift = 0;
    k.charge = 0;
    k.steer = approach(k.steer, 0, P.steerEase * dt);
    k.a += k.spinDir * 11 * (0.35 + k.spin / P.spinTime) * dt;
    const f = Math.exp(-1.8 * dt);
    k.vx *= f;
    k.vy *= f;
    k.slip = Math.hypot(k.vx, k.vy) * 0.7;
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    return;
  }
  const throttle = input.throttle ?? (input.up ? 1 : 0) - (input.down ? 1 : 0);
  const steerIn = input.steer ?? (input.right ? 1 : 0) - (input.left ? 1 : 0);
  k.steer = approach(k.steer, steerIn, P.steerEase * dt);
  const mud = k.surf === 'mud', ice = k.surf === 'ice';
  const acc = P.acc * (mud ? P.mudAcc : ice ? P.iceAcc : 1);
  const steerK = ice ? P.iceSteer : 1;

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
    k.a += P.driftSteer * steerK * s * dt;
    k.charge += dt * (k.steer * k.drift > 0.2 ? 1.25 : 0.8);
  } else {
    // full strength from steerFullAt, then a little weaker towards top speed
    const grow = clamp(sp / P.steerFullAt, 0, 1), fade = 1 - 0.3 * clamp((sp - P.steerFullAt) / 400, 0, 1);
    k.a += P.steer * steerK * k.steer * grow * fade * (vf < -5 ? -1 : 1) * dt;
  }

  // 2. split the speed along the new heading: forward and sideways
  const fx = Math.cos(k.a), fy = Math.sin(k.a);
  vf = k.vx * fx + k.vy * fy;
  let vr = -k.vx * fy + k.vy * fx;

  // 3. throttle and brake on the forward part
  const top = (k.boost > 0 ? P.boostSpeed : P.maxSpeed) * (mud ? P.mudTop : 1);
  if (throttle > 0) {
    if (vf < top) vf = Math.min(top, vf + acc * throttle * dt);
  } else if (throttle < 0) {
    if (vf > 0) vf = Math.max(0, vf - P.brake * (ice ? 0.45 : 1) * -throttle * dt);
    else vf = Math.max(-P.revMax, vf - acc * 0.6 * -throttle * dt);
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
  const grip = ice ? (k.drift ? P.iceDriftGrip : P.iceGrip) : k.drift ? P.driftGrip : k.stun > 0 ? P.stunGrip : P.grip;
  const keep = Math.exp(-grip * dt);
  const lost = Math.abs(vr) * (1 - keep);
  vr *= keep;
  if (k.drift) vf = Math.min(top, vf * Math.exp(-P.driftDrag * dt) + lost * 0.55);
  // speed limit on the whole speed (forward + sideways): above it the kart never speeds up, it eases down
  // (after a boost ends, or when a drift swings speed round)
  const cap = k.drift ? top * 0.95 : top;
  const tot = Math.hypot(vf, vr);
  if (tot > cap) {
    const from = Math.min(tot, Math.max(sp, cap));
    const s = Math.max(cap, from - ((from - cap) * (mud ? 6 : 3) + 40) * dt) / tot;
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
  for (const c of a.islands) hit(pushOutCircle(o, r, c, bounce, slide), o.x, o.y);
  for (let i = 0; i < a.tyres.length; i++) {
    const t = a.tyres[i];
    if (!t.bumper) {
      hit(pushOutCircle(o, r, t, bounce, slide), o.x, o.y);
      continue;
    }
    // a bumper throws whatever hits it back out, faster than it came in
    const v = pushOutCircle(o, r, t, P.bumperBounce, 0.9);
    if (v > 0) {
      const dx = o.x - t.x, dy = o.y - t.y, d = Math.hypot(dx, dy) || 1;
      const out = (o.vx * dx + o.vy * dy) / d;
      if (out < P.bumperKick) {
        o.vx += (dx / d) * (P.bumperKick - out);
        o.vy += (dy / d) * (P.bumperKick - out);
      }
      if (v > 40) {
        world.bumpT[i] = world.t;
        world.events.push({ type: 'bumper', i, v, x: t.x + (dx / d) * t.r, y: t.y + (dy / d) * t.r });
      }
      hit(v, o.x, o.y);
    }
  }
  for (const b of a.crates) hit(pushOutBox(o, r, b, bounce, slide), o.x, o.y);
  return best;
}

/** Is a circle at (x, y) touching anything solid? (the bots look ahead with it) */
export function blocked(a, x, y, r) {
  const R = a.r;
  const qx = clamp(x, R, a.w - R), qy = clamp(y, R, a.h - R);
  if (Math.hypot(x - qx, y - qy) > R - r) return true;
  for (const c of a.islands) if (Math.hypot(x - c.x, y - c.y) < c.r + r) return true;
  for (const t of a.tyres) if (Math.hypot(x - t.x, y - t.y) < t.r + r) return true;
  for (const b of a.crates) {
    const bx = clamp(x, b.x - b.w / 2, b.x + b.w / 2), by = clamp(y, b.y - b.h / 2, b.y + b.h / 2);
    if (Math.hypot(x - bx, y - by) < r) return true;
  }
  return false;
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
      c.va += (world.rng() - 0.5) * vn * 0.08;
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

// ---------- battle ----------

const live = (k) => k.out <= 0;

/** Hurt a kart. by = the kart that did it (-1 = nobody). A shield blocks it. Returns the damage done. */
export function damage(world, k, amount, by, kind) {
  if (amount <= 0.5 || k.out > 0 || k.ghost > 0) return 0;
  if (k.shield > 0) {
    world.events.push({ type: 'block', kart: k.id, x: k.x, y: k.y });
    return 0;
  }
  amount *= k.dmgIn * (by >= 0 && by !== k.id ? world.karts[by].dmgOut : 1);
  k.hp -= amount;
  if (by >= 0 && by !== k.id) {
    k.lastHitBy = by;
    k.lastHitT = world.t;
    world.karts[by].dealt += amount;
  }
  world.events.push({ type: 'hit', kart: k.id, by, amount, kind, x: k.x, y: k.y });
  if (k.hp <= 0) wreck(world, k, by);
  return amount;
}

function wreck(world, k, by) {
  const credit = by >= 0 && by !== k.id ? by : k.lastHitBy >= 0 && world.t - k.lastHitT < P.credit * 2 ? k.lastHitBy : -1;
  world.events.push({ type: 'ko', kart: k.id, by: credit, x: k.x, y: k.y, a: k.a, vx: k.vx, vy: k.vy });
  k.hp = 0;
  k.out = P.respawn;
  k.wrecks++;
  k.vx = k.vy = 0;
  k.drift = k.charge = k.boost = k.shield = k.spin = k.stun = 0;
  k.item = null;
  k.lastHitBy = -1;
  if (credit >= 0) world.karts[credit].ko++;
}

/** Back in play at the start spot farthest from everyone else. */
function respawn(world, k) {
  let best = world.arena.starts[0], bd = -1;
  for (const s of world.arena.starts) {
    let d = Infinity;
    for (const o of world.karts) if (o !== k && live(o)) d = Math.min(d, Math.hypot(o.x - s.x, o.y - s.y));
    if (d > bd) {
      bd = d;
      best = s;
    }
  }
  k.x = k.px = best.x;
  k.y = k.py = best.y;
  k.a = k.pa = best.a;
  k.vx = k.vy = k.steer = 0;
  k.out = 0;
  k.hp = HP;
  k.ghost = P.ghost;
  world.events.push({ type: 'spawn', kart: k.id, x: k.x, y: k.y });
}

/** A hard hit: the kart slides for a moment and loses its drift. */
function knock(world, k) {
  k.stun = 0.35;
  if (k.drift) endDrift(world, k, false);
}

/** Kart against kart: push apart, bounce (momentum kept), and the one pushing harder deals the damage. */
function kartsCollide(world) {
  const ks = world.karts;
  const lim = KART_R * 2;
  for (let i = 0; i < ks.length; i++) {
    const A = ks[i];
    if (!live(A) || A.ghost > 0) continue;
    for (let j = i + 1; j < ks.length; j++) {
      const B = ks[j];
      if (!live(B) || B.ghost > 0 || !live(A)) continue;
      let dx = B.x - A.x, dy = B.y - A.y;
      let d = Math.hypot(dx, dy);
      if (d >= lim) continue;
      if (d < 0.001) {
        dx = 1;
        dy = 0;
        d = 1;
      }
      const nx = dx / d, ny = dy / d; // from A to B
      const mA = A.shield > 0 ? P.shieldMass : 1, mB = B.shield > 0 ? P.shieldMass : 1;
      const push = lim - d;
      A.x -= nx * push * (mB / (mA + mB));
      A.y -= ny * push * (mB / (mA + mB));
      B.x += nx * push * (mA / (mA + mB));
      B.y += ny * push * (mA / (mA + mB));
      const vAn = A.vx * nx + A.vy * ny, vBn = B.vx * nx + B.vy * ny;
      const close = vAn - vBn;
      if (close <= 0) continue;
      const imp = ((1 + P.kartBounce) * close) / (1 / mA + 1 / mB);
      A.vx -= (imp / mA) * nx;
      A.vy -= (imp / mA) * ny;
      B.vx += (imp / mB) * nx;
      B.vy += (imp / mB) * ny;
      if (A.shield > 0) {
        B.vx += nx * P.shieldKick;
        B.vy += ny * P.shieldKick;
      }
      if (B.shield > 0) {
        A.vx -= nx * P.shieldKick;
        A.vy -= ny * P.shieldKick;
      }
      // who pushed: each kart's own speed into the other one
      const a = Math.max(0, vAn), b = Math.max(0, -vBn), s = a + b || 1;
      if (close > 60) {
        // even a soft shove counts for walls and wrecks a moment later
        if (a > b) {
          B.lastHitBy = A.id;
          B.lastHitT = world.t;
        } else {
          A.lastHitBy = B.id;
          A.lastHitT = world.t;
        }
      }
      world.events.push({ type: 'bump', a: A.id, b: B.id, v: close, x: A.x + nx * KART_R, y: A.y + ny * KART_R });
      if (close > P.bumpMin) {
        const base = (close - P.bumpMin) * P.bumpDmg;
        const toB = base * (a / s) * (A.boost > 0 ? P.boostRam : 1);
        const toA = base * (b / s) * (B.boost > 0 ? P.boostRam : 1);
        if (damage(world, B, toB, A.id, 'bump') > 8 && live(B)) knock(world, B);
        if (damage(world, A, toA, B.id, 'bump') > 8 && live(A)) knock(world, A);
      }
    }
  }
}

/** Boost pads: driving over one gives a short boost (it tops up a boost that is already running). */
function takePads(world, k) {
  if (k.spin > 0 || world.t - k.padT < P.padWait) return;
  for (const p of world.arena.pads) {
    if (Math.hypot(k.x - p.x, k.y - p.y) > P.padR) continue;
    k.padT = world.t;
    if (k.boost < P.padBoost) k.boost = P.padBoost;
    k.boostMax = Math.max(k.boost, P.padBoost);
    world.events.push({ type: 'pad', kart: k.id, x: p.x, y: p.y });
    return;
  }
}

function pickItem(world) {
  const r = world.rng();
  return r < 0.3 ? 'boost' : r < 0.52 ? 'shield' : r < 0.76 ? 'oil' : 'shock';
}

function useItem(world, k) {
  const it = k.item;
  k.item = null;
  const c = Math.cos(k.a), s = Math.sin(k.a);
  if (it === 'boost') {
    k.boost = k.boostMax = P.itemBoost;
  } else if (it === 'shield') {
    k.shield = P.shieldTime;
  } else if (it === 'oil') {
    world.oils.push({ id: world.nextId++, x: k.x - c * 52, y: k.y - s * 52, r: P.oilR, life: P.oilLife, owner: k.id, safe: P.oilSafe, age: 0 });
  } else if (it === 'shock') {
    for (const o of world.karts) {
      if (o === k || !live(o) || o.ghost > 0) continue;
      const dx = o.x - k.x, dy = o.y - k.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > P.shockR) continue;
      const f = 1 - (d / P.shockR) * 0.6;
      const push = P.shockPush * f * (o.shield > 0 ? 0.5 : 1);
      o.vx += (dx / d) * push;
      o.vy += (dy / d) * push;
      if (damage(world, o, P.shockDmg * f, k.id, 'shock') > 0) {
        if (live(o)) knock(world, o);
      } else if (o.shield <= 0) {
        o.lastHitBy = k.id;
        o.lastHitT = world.t;
      }
    }
  }
  world.events.push({ type: 'item', kart: k.id, item: it, x: k.x, y: k.y });
}

function stepOils(world, dt) {
  for (const o of world.oils) {
    o.life -= dt;
    o.safe -= dt;
    o.age += dt;
    for (const k of world.karts) {
      if (!live(k) || k.ghost > 0 || k.spin > 0 || k.shield > 0) continue;
      if (k.id === o.owner && o.safe > 0) continue;
      if (Math.hypot(k.x - o.x, k.y - o.y) > o.r * 0.85 + KART_R * 0.5 || speed(k) < 60) continue;
      k.spin = P.spinTime;
      k.spinDir = world.rng() < 0.5 ? -1 : 1;
      k.boost = 0;
      if (k.drift) endDrift(world, k, false);
      world.events.push({ type: 'spin', kart: k.id, x: k.x, y: k.y });
      damage(world, k, P.oilDmg, o.owner === k.id ? -1 : o.owner, 'oil');
      o.r *= 0.85; // each skid spreads it thinner
    }
  }
  world.oils = world.oils.filter((o) => o.life > 0 && o.r > 24);
}

function stepBoxes(world, dt) {
  for (const b of world.boxes) {
    if (b.t > 0) {
      b.t = Math.max(0, b.t - dt);
      continue;
    }
    for (const k of world.karts) {
      if (!live(k) || k.item) continue;
      if (Math.hypot(k.x - b.x, k.y - b.y) > P.boxR + KART_R) continue;
      k.item = pickItem(world);
      k.itemReady = world.t + P.itemDelay;
      b.t = P.boxRespawn;
      world.events.push({ type: 'pickup', kart: k.id, item: k.item, x: b.x, y: b.y });
      break;
    }
  }
}

/**
 * Advance the world by one fixed step. inputs[i] is kart i's input (missing = no keys).
 * input.use = true for one step uses the held power-up.
 */
export function step(world, inputs) {
  world.events.length = 0;
  const dt = DT;
  for (const k of world.karts) {
    k.px = k.x; k.py = k.y; k.pa = k.a;
    if (k.out > 0) {
      k.out -= dt;
      if (k.out <= 0) respawn(world, k);
      continue;
    }
    if (k.ghost > 0) k.ghost = Math.max(0, k.ghost - dt);
    if (k.shield > 0) k.shield = Math.max(0, k.shield - dt);
    if (k.stun > 0) k.stun = Math.max(0, k.stun - dt);
    const input = inputs[k.id] || NONE;
    k.surf = surfaceAt(world.arena, k.x, k.y);
    driveKart(world, k, input, dt);
    takePads(world, k);
    if (input.use && k.item && k.spin <= 0 && world.t >= k.itemReady) useItem(world, k);
    const hit = collideSolid(world, k, KART_R, P.wallBounce, P.wallSlide);
    if (hit && hit.v > 60) {
      world.events.push({ type: 'wall', kart: k.id, v: hit.v, x: k.x, y: k.y });
      if (k.drift && hit.v > 220) endDrift(world, k, false); // a hard hit spoils the drift
      if (hit.v > P.wallDmgMin && k.lastHitBy >= 0 && world.t - k.lastHitT < P.credit)
        damage(world, k, (hit.v - P.wallDmgMin) * P.wallDmg, k.lastHitBy, 'wall');
    }
    if (live(k)) kartHitsCones(world, k);
  }
  kartsCollide(world);
  stepOils(world, dt);
  stepBoxes(world, dt);
  moveCones(world, dt);
  world.t += dt;
}
