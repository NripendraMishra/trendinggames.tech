// Bot drivers. No DOM. A brain picks a goal a few times a second (a kart to ram, an item box, or a lap round the
// middle), looks ahead along a fan of headings to steer round walls and oil, drifts through big turns for the
// boost, backs out when stuck and uses its power-up when it makes sense. The skill sets how sharp it is.
import { P, HP, KART_R, speed, forwardSpeed, blocked, rngFrom } from './sim.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const NONE = {};

/**
 * think: seconds between decisions; aimErr: how far off it aims; lead: how much it leads a moving target;
 * drift: how often it drifts through turns; itemSmart: chance per decision to use an item when it should;
 * avoid: how hard it steers round walls and oil.
 * dmgOut / dmgIn: damage this bot deals / takes (x normal). Smarter driving alone barely changes the standings
 * (measured: KOs come from bumping, which every bot does), so the levels also differ in punch and toughness.
 * careless: drives about at random and ignores the others (used by the check scripts as a careless player).
 */
export const SKILLS = {
  easy: { think: 0.28, aimErr: 0.35, lead: 0.3, drift: 0.25, itemSmart: 0.35, avoid: 0.85, dmgOut: 0.8, dmgIn: 1.15 },
  normal: { think: 0.16, aimErr: 0.18, lead: 0.6, drift: 0.55, itemSmart: 0.7, avoid: 1, dmgOut: 1, dmgIn: 1 },
  hard: { think: 0.09, aimErr: 0.08, lead: 0.9, drift: 0.85, itemSmart: 1, avoid: 1, dmgOut: 1.2, dmgIn: 0.9 },
  careless: { think: 0.4, aimErr: 1, lead: 0, drift: 0.9, itemSmart: 1, avoid: 0.25, careless: true, dmgOut: 1, dmgIn: 1 },
};

export function createBrain(k, skill = 'normal', seed = 1) {
  return {
    k,
    s: SKILLS[skill],
    skillName: skill,
    rng: rngFrom(seed),
    target: -1,
    retarget: 0,
    think: 0,
    heading: k.a,
    stuck: 0,
    reverse: 0,
    revSteer: 1,
    drifting: false,
    held: 0, // seconds holding the current item
    wander: 0,
    use: false,
  };
}

/** Free distance along a ray before a kart-sized circle hits something solid. */
function rayClear(a, x, y, ang, len) {
  const c = Math.cos(ang), s = Math.sin(ang);
  for (let d = 24; d <= len; d += 24) if (blocked(a, x + c * d, y + s * d, KART_R * 0.9)) return d - 24;
  return len;
}

/** Does a ray of this length cross a mud patch? (checked at a few points) */
function mudOnRay(a, x, y, ang, len) {
  if (!a.mud.length) return false;
  const c = Math.cos(ang), s = Math.sin(ang);
  for (let d = len * 0.35; d <= len; d += len * 0.32)
    for (const z of a.mud) {
      const dx = (x + c * d - z.x) / (z.rx + KART_R), dy = (y + s * d - z.y) / (z.ry + KART_R);
      if (dx * dx + dy * dy < 1) return true;
    }
  return false;
}

/** Does a ray of this length pass over someone else's oil? */
function oilOnRay(world, k, ang, len) {
  const c = Math.cos(ang), s = Math.sin(ang);
  for (const o of world.oils) {
    if (o.owner === k.id && o.safe > 0) continue;
    const dx = o.x - k.x, dy = o.y - k.y;
    const along = dx * c + dy * s;
    if (along < 0 || along > len) continue;
    if (Math.abs(-dx * s + dy * c) < o.r + KART_R * 0.6) return true;
  }
  return false;
}

const OFFS = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.25, -1.25, 1.6, -1.6, 2.0, -2.0];

/** The heading closest to the wanted one that does not run into a wall soon. */
function avoid(world, k, want, s) {
  const look = 120 + speed(k) * 0.6;
  let best = want, bs = -Infinity;
  for (const off of OFFS) {
    const ang = want + off;
    const clear = rayClear(world.arena, k.x, k.y, ang, look);
    let sc = Math.cos(off) + 0.15 * Math.cos(wrap(ang - k.a));
    if (clear < look) sc -= (1 - clear / look) * 3 * s.avoid;
    if (s.avoid > 0.5 && oilOnRay(world, k, ang, look)) sc -= 1.2 * s.avoid;
    if (s.avoid > 0.5 && k.surf !== 'mud' && mudOnRay(world.arena, k.x, k.y, ang, look)) sc -= 0.5 * s.avoid;
    if (sc > bs) {
      bs = sc;
      best = ang;
    }
  }
  return best;
}

/** Should the bot use its item now? */
function wantItem(world, b) {
  const k = b.k;
  const fx = Math.cos(k.a), fy = Math.sin(k.a);
  let near = 0, behind = false, ahead = false, threat = false;
  for (const o of world.karts) {
    if (o === k || o.out > 0 || o.ghost > 0) continue;
    const dx = o.x - k.x, dy = o.y - k.y;
    const d = Math.hypot(dx, dy) || 1;
    const dot = (dx * fx + dy * fy) / d;
    if (d < 230) near++;
    if (d < 360 && dot < -0.6) behind = true;
    if (d < 520 && dot > 0.96 && o.shield <= 0 && rayClear(world.arena, k.x, k.y, k.a, d) >= d - 50) ahead = true;
    const closing = ((o.vx - k.vx) * -dx + (o.vy - k.vy) * -dy) / d; // o coming at k
    if (d < 260 && closing > 260) threat = true;
  }
  switch (k.item) {
    case 'boost':
      return ahead || b.held > 7;
    case 'shield':
      return threat || (k.hp < 45 && near > 0) || b.held > 10;
    case 'oil':
      return behind || b.held > 9;
    case 'shock':
      return near >= 2 || (near >= 1 && b.rng() < 0.5) || b.held > 10;
  }
  return false;
}

function decide(world, b) {
  const k = b.k, s = b.s, r = b.rng, a = world.arena;
  if (s.careless) {
    // a careless driver: a new random direction now and then, barely looks where it goes, fires items at once
    b.wander -= s.think;
    if (b.wander <= 0) {
      b.wander = 0.8 + r() * 1.6;
      b.heading = r() * TAU;
    }
    b.heading = avoid(world, k, b.heading, s);
    if (k.item && world.t >= k.itemReady) b.use = true;
    return;
  }

  // pick a kart to go after: near ones, hurt ones; not ghosts or shields
  let tgt = world.karts[b.target];
  if (!tgt || tgt.out > 0 || b.retarget <= 0) {
    let best = null, bs = Infinity;
    for (const o of world.karts) {
      if (o === k || o.out > 0) continue;
      const d = Math.hypot(o.x - k.x, o.y - k.y);
      const sc = d * (0.75 + r() * 0.5) - (HP - o.hp) * 3 + (o.ghost > 0 ? 600 : 0) + (o.shield > 0 ? 400 : 0);
      if (sc < bs) {
        bs = sc;
        best = o;
      }
    }
    tgt = best;
    b.target = best ? best.id : -1;
    b.retarget = 2 + r() * 2.5;
  }
  const tgtD = tgt ? Math.hypot(tgt.x - k.x, tgt.y - k.y) : Infinity;

  // empty-handed: grab an item box when one is about as close as the target
  let box = null, boxD = 650;
  if (!k.item)
    for (const bx of world.boxes) {
      if (bx.t > 0.6) continue;
      const d = Math.hypot(bx.x - k.x, bx.y - k.y);
      if (d < boxD && (d < tgtD * 1.3 || !tgt || tgt.ghost > 0)) {
        boxD = d;
        box = bx;
      }
    }

  let gx, gy;
  if (box) {
    gx = box.x;
    gy = box.y;
  } else if (tgt && tgt.ghost <= 0 && tgt.shield <= 0) {
    const t = Math.min(0.8, tgtD / 600) * s.lead;
    gx = tgt.x + tgt.vx * t;
    gy = tgt.y + tgt.vy * t;
    // aim a little off, more when far away
    const e = (r() - 0.5) * 2 * s.aimErr * Math.min(tgtD, 400);
    const ang = Math.atan2(gy - k.y, gx - k.x);
    gx += -Math.sin(ang) * e;
    gy += Math.cos(ang) * e;
  } else {
    // nobody to hit right now: lap round the middle
    let cx = a.w / 2, cy = a.h / 2, cd = Infinity;
    for (const c of a.islands) {
      const d = Math.hypot(c.x - k.x, c.y - k.y);
      if (d < cd) {
        cd = d;
        cx = c.x;
        cy = c.y;
      }
    }
    const ang = Math.atan2(k.y - cy, k.x - cx) + 0.8;
    const rad = Math.min(a.w, a.h) * 0.3;
    gx = cx + Math.cos(ang) * rad;
    gy = cy + Math.sin(ang) * rad;
  }
  b.heading = avoid(world, k, Math.atan2(gy - k.y, gx - k.x), s);

  if (k.item && world.t >= k.itemReady && r() < s.itemSmart && wantItem(world, b)) b.use = true;
}

/** The bot's input for this step: { throttle, steer, drift, use }. */
export function botInput(world, b, dt) {
  const k = b.k, s = b.s, r = b.rng;
  if (k.out > 0) {
    b.drifting = false;
    b.target = -1;
    b.stuck = b.reverse = 0;
    return NONE;
  }
  if (k.item) b.held += dt;
  else b.held = 0;

  // backing out after getting stuck against something
  if (b.reverse > 0) {
    b.reverse -= dt;
    return { throttle: -1, steer: b.revSteer };
  }
  const fwd = forwardSpeed(k);
  if (k.spin <= 0 && fwd < 40) b.stuck += dt;
  else b.stuck = Math.max(0, b.stuck - dt * 2);
  if (b.stuck > 0.8) {
    b.stuck = 0;
    b.reverse = 0.55 + r() * 0.3;
    b.revSteer = r() < 0.5 ? -1 : 1;
    b.drifting = false;
    return { throttle: -1, steer: b.revSteer };
  }

  b.think -= dt;
  b.retarget -= dt;
  if (b.think <= 0) {
    b.think = s.think * (0.7 + r() * 0.6);
    decide(world, b);
  }

  const d = wrap(b.heading - k.a);
  let steer = clamp(d * 2.4, -1, 1);
  // drift through big turns at speed, let go once lined up (with a charge) for the boost
  if (b.drifting) {
    if (!k.drift && fwd < P.driftMin) b.drifting = false;
    else if (k.drift && (Math.abs(d) < 0.22 || d * k.drift < -0.1) && (k.charge >= P.charge1 || Math.abs(d) < 0.08)) b.drifting = false;
    else if (k.drift && k.charge > P.charge2 + 0.35) b.drifting = false;
    else if (!k.drift) steer = Math.sign(d) || 1;
  } else if (!k.drift && Math.abs(d) > 0.75 && fwd > 330 && r() < s.drift * dt * 6) {
    b.drifting = true;
    steer = Math.sign(d) || 1;
  }
  const use = b.use;
  b.use = false;
  return { throttle: 1, steer, drift: b.drifting, use };
}
