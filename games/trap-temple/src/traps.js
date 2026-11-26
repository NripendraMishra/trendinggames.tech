// Trap system: runtime state, triggers, solid cells, deadly checks and drawing.
// A fresh state is made on every (re)spawn, so dying resets every trap.
import { doorBox, overlap, spikeBox } from './level.js';

const TUNE = {
  fallDelay: 0.22, // falling floor shakes this long before dropping (the whole connected run at once)
  spikeRise: 0.07, // hidden spikes take this long to pop up
  spikeReach: 0.7, // ...and trigger when you are this close (tiles, either side)
  crusherReach: 2.3, // crusher drops when you are this close horizontally (and below it) — lands where a runner arrives
  crusherAccel: 70,
  crusherMax: 28,
  doorReach: 2.3, // runaway door jumps when you get this close
  doorMove: 0.3,
  boulderReach: 7, // boulder starts rolling when you are this close horizontally
  boulderDelay: 0.5, // rumble before it rolls (time to see it and react)
  boulderSpeed: 5, // slower than the player's run (7.5) so you can turn and flee
  gravity: 40,
};

export function createTraps(level) {
  return {
    falls: groupFalls(level.falls), // idle | shaking | falling | gone
    hidden: level.hidden.map(({ c, r }) => ({ c, r, state: 'hidden', t: 0 })), // hidden | rising | up
    crushers: level.crushers.map(({ c, r }) => ({ c, r, y: r, vy: 0, state: 'idle' })), // idle | falling | landed
    invisibles: level.invisibles.map(({ c, r }) => ({ c, r, seen: false })),
    boulders: level.boulders.map(({ c, r }) => ({ x: c + 0.5, y: r + 0.55, vx: 0, vy: 0, rad: 0.45, rot: 0, state: 'idle', t: 0 })), // idle | rumble | rolling | broken
    fakeDoors: level.fakeDoors.map(({ c, r }) => ({ c, r, state: 'idle', t: 0 })), // idle | sprung
    door: { c: level.door.c, r: level.door.r, from: { ...level.door }, to: level.doorTarget, state: 'still', t: 0 }, // still | moving | moved
    shake: 0, // asks main to shake the screen (crusher landing, boulder start)
    events: [], // [{ type, x, y }] for sounds/effects — main empties it every step
  };
}

/** Falling-floor cells side by side in a row form one group: step on any of them and the whole run goes. */
function groupFalls(cells) {
  const sorted = [...cells].sort((a, b) => a.r - b.r || a.c - b.c);
  let group = -1;
  return sorted.map((cell, i) => {
    const prev = sorted[i - 1];
    if (!prev || prev.r !== cell.r || prev.c !== cell.c - 1) group++;
    return { c: cell.c, r: cell.r, group, state: 'idle', t: 0, dy: 0, vy: 0 };
  });
}

/** Solid query including trap cells. */
export function makeSolid(level, traps) {
  return (c, r) => {
    if (level.stone(c, r)) return true;
    for (const f of traps.falls) if (f.c === c && f.r === r && (f.state === 'idle' || f.state === 'shaking')) return true;
    for (const b of traps.invisibles) if (b.c === c && b.r === r) return true;
    for (const k of traps.crushers) {
      if (k.c !== c) continue;
      if (k.state === 'idle' && k.r === r) return true;
      if (k.state === 'landed' && Math.round(k.y) === r) return true;
    }
    return false;
  };
}

/** Called by the physics when the player bumps a solid cell (reveals invisible blocks). */
export function onBump(traps, c, r) {
  for (const b of traps.invisibles) {
    if (b.c === c && b.r === r && !b.seen) {
      b.seen = true;
      traps.events.push({ type: 'reveal', x: c + 0.5, y: r + 0.5 });
    }
  }
}

const centerX = (p) => p.x + p.w / 2;

function circleHitsBox(cx, cy, rad, b) {
  const nx = Math.max(b.x, Math.min(cx, b.x + b.w));
  const ny = Math.max(b.y, Math.min(cy, b.y + b.h));
  return (cx - nx) ** 2 + (cy - ny) ** 2 < rad * rad;
}

/**
 * Advance all traps by dt. Returns what killed the player this step ('spikes' | 'crusher' | 'fake' | 'boulder'), or null.
 * solid = makeSolid(...) (used by crushers and boulders).
 */
export function updateTraps(traps, p, dt, solid) {
  let dead = null;
  const ev = (type, x, y) => traps.events.push({ type, x, y });
  const feet = p.y + p.h;

  // falling floor: standing on it starts a short shake, then it drops away
  for (const f of traps.falls) {
    if (f.state === 'idle') {
      const standing = p.onGround && Math.abs(feet - f.r) < 0.02 && p.x < f.c + 1 && p.x + p.w > f.c;
      if (standing) {
        for (const g of traps.falls) if (g.group === f.group && g.state === 'idle') g.state = 'shaking';
        ev('crumble', f.c + 0.5, f.r);
      }
    } else if (f.state === 'shaking') {
      f.t += dt;
      if (f.t >= TUNE.fallDelay) {
        f.state = 'falling';
        ev('debris', f.c + 0.5, f.r + 0.5);
      }
    } else if (f.state === 'falling') {
      f.vy += TUNE.gravity * dt;
      f.dy += f.vy * dt;
      if (f.dy > 14) f.state = 'gone';
    }
  }

  // hidden spikes: pop up when you walk close at floor level (jumping over them is the counter)
  for (const s of traps.hidden) {
    if (s.state === 'hidden') {
      const near = centerX(p) > s.c - TUNE.spikeReach && centerX(p) < s.c + 1 + TUNE.spikeReach;
      const low = feet > s.r - 0.2 && feet <= s.r + 1.05;
      if (near && low) {
        s.state = 'rising';
        ev('spikes', s.c + 0.5, s.r + 1);
      }
    } else {
      s.t += dt;
      if (s.state === 'rising' && s.t >= TUNE.spikeRise) s.state = 'up';
      if (overlap(p, spikeBox(s))) dead = 'hidden';
    }
  }

  // crushers: drop when you are below and close, deadly while falling, then stay as a block
  for (const k of traps.crushers) {
    if (k.state === 'idle') {
      const near = Math.abs(centerX(p) - (k.c + 0.5)) < TUNE.crusherReach;
      if (near && p.y > k.r) k.state = 'falling';
    } else if (k.state === 'falling') {
      k.vy = Math.min(k.vy + TUNE.crusherAccel * dt, TUNE.crusherMax);
      k.y += k.vy * dt;
      const below = Math.floor(k.y + 1);
      if (solid(k.c, below) && below !== k.r) {
        k.y = below - 1;
        k.state = 'landed';
        traps.shake = Math.max(traps.shake, 0.8);
        ev('crusherLand', k.c + 0.5, k.y + 1);
      }
      if (k.y > 14) k.state = 'landed';
      if (overlap(p, { x: k.c + 0.05, y: k.y, w: 0.9, h: 1 })) dead = 'crusher';
    }
  }

  // fake door: springs spikes the moment you walk in
  for (const d of traps.fakeDoors) {
    if (d.state === 'idle' && overlap(p, doorBox(d.c, d.r))) {
      d.state = 'sprung';
      dead = 'fake';
      ev('spikes', d.c + 0.5, d.r);
    }
    if (d.state === 'sprung') d.t += dt;
  }

  // runaway door: hops to its target when you get close
  const door = traps.door;
  if (door.to) {
    if (door.state === 'still') {
      const dist = Math.hypot(centerX(p) - (door.c + 0.5), feet - (door.r + 1));
      if (dist < TUNE.doorReach) {
        door.state = 'moving';
        ev('doorRun', door.c + 0.5, door.r);
      }
    } else if (door.state === 'moving') {
      door.t += dt;
      const k = Math.min(1, door.t / TUNE.doorMove);
      door.c = door.from.c + (door.to.c - door.from.c) * k;
      door.r = door.from.r + (door.to.r - door.from.r) * k - Math.sin(k * Math.PI) * 2; // little hop
      if (k >= 1) {
        door.state = 'moved';
        door.c = door.to.c;
        door.r = door.to.r;
      }
    }
  }

  // boulders: rumble, then roll toward where you were, fall off ledges, break on walls
  for (const b of traps.boulders) {
    if (b.state === 'idle') {
      if (Math.abs(centerX(p) - b.x) < TUNE.boulderReach && p.y + p.h > b.y - 0.5) {
        b.state = 'rumble';
        b.vx = Math.sign(centerX(p) - b.x) * TUNE.boulderSpeed || -TUNE.boulderSpeed;
        traps.shake = Math.max(traps.shake, 0.4);
        ev('boulder', b.x, b.y);
      }
    } else if (b.state === 'rumble') {
      b.t += dt;
      if (b.t >= TUNE.boulderDelay) b.state = 'rolling';
    } else if (b.state === 'rolling') {
      b.vy = Math.min(b.vy + TUNE.gravity * dt, 20);
      const dir = Math.sign(b.vx);
      b.x += b.vx * dt;
      if (solid(Math.floor(b.x + dir * b.rad), Math.floor(b.y))) {
        b.state = 'broken';
        ev('crusherLand', b.x, b.y + b.rad); // crash into the wall
      }
      b.y += b.vy * dt;
      if (solid(Math.floor(b.x), Math.floor(b.y + b.rad))) {
        b.y = Math.floor(b.y + b.rad) - b.rad;
        b.vy = 0;
      }
      b.rot += (b.vx * dt) / b.rad;
      if (b.y > 14) b.state = 'broken';
    }
    if ((b.state === 'rolling' || b.state === 'rumble') && circleHitsBox(b.x, b.y, b.rad * 0.9, p)) dead = 'boulder';
  }

  return dead;
}

/** Where the (possibly runaway) door is now — used for the win check and drawing. */
export const doorCell = (traps) => ({ c: traps.door.c, r: traps.door.r });
export const doorReady = (traps) => traps.door.state !== 'moving';

// ---------------- drawing ----------------

const STONE = '#c9a46a';
const STONE_TOP = '#e2c48c';
const LINE = 'rgba(80,50,20,0.35)';

function stoneBlock(ctx, x, y, t, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = STONE;
  ctx.fillRect(x, y, t + 0.5, t + 0.5);
  ctx.fillStyle = STONE_TOP;
  ctx.fillRect(x, y, t + 0.5, t * 0.18);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = Math.max(1, t * 0.04);
  ctx.strokeRect(x + 0.5, y + 0.5, t - 1, t - 1);
  ctx.globalAlpha = 1;
}

function spikeRow(ctx, x, baseY, t, height) {
  ctx.fillStyle = '#d8d2c4';
  ctx.strokeStyle = '#6d6658';
  ctx.lineWidth = Math.max(1, t * 0.04);
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const bx = x + (i / 3) * t;
    ctx.moveTo(bx, baseY);
    ctx.lineTo(bx + t / 6, baseY - t * 0.55 * height);
    ctx.lineTo(bx + t / 3, baseY);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** Draws trap blocks/objects. drawDoorFn(ctx, area, {c, r}, time) draws a door (real or fake). */
export function drawTraps(ctx, area, traps, time, drawDoorFn) {
  const t = area.tile;
  const X = (c) => area.x + c * t;
  const Y = (r) => area.y + r * t;

  // fake doors look exactly like the real one (that's the joke) — until sprung
  for (const d of traps.fakeDoors) {
    drawDoorFn(ctx, area, d, time);
    if (d.state === 'sprung') {
      const k = Math.min(1, d.t / 0.08);
      ctx.save();
      ctx.translate(X(d.c + 0.5), Y(d.r + 0.2));
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#d8d2c4';
        ctx.beginPath();
        ctx.moveTo(-t * 0.1, 0);
        ctx.lineTo(0, -t * 0.75 * k);
        ctx.lineTo(t * 0.1, 0);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // falling floor: looks like stone; shakes, then drops and fades
  for (const f of traps.falls) {
    if (f.state === 'gone') continue;
    const jitter = f.state === 'shaking' ? Math.sin(time * 90) * t * 0.05 : 0;
    stoneBlock(ctx, X(f.c) + jitter, Y(f.r) + f.dy * t, t, f.state === 'falling' ? Math.max(0, 1 - f.dy / 6) : 1);
  }

  // hidden spikes: tiny holes give an (honest) hint; popped ones rise out of them
  for (const s of traps.hidden) {
    const base = Y(s.r + 1);
    if (s.state === 'hidden') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(X(s.c) + (i + 0.5) * (t / 3), base - t * 0.03, t * 0.06, t * 0.025, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      spikeRow(ctx, X(s.c), base, t, Math.min(1, s.t / 0.07));
    }
  }

  // crushers: stone with a crack (the only warning you get)
  for (const k of traps.crushers) {
    const x = X(k.c);
    const y = Y(k.y);
    stoneBlock(ctx, x, y, t);
    ctx.strokeStyle = 'rgba(60,35,15,0.55)';
    ctx.lineWidth = Math.max(1, t * 0.05);
    ctx.beginPath();
    ctx.moveTo(x + t * 0.3, y + t);
    ctx.lineTo(x + t * 0.45, y + t * 0.65);
    ctx.lineTo(x + t * 0.38, y + t * 0.45);
    ctx.stroke();
  }

  // invisible blocks: nothing until bumped, then stone with a gold outline
  for (const b of traps.invisibles) {
    if (!b.seen) continue;
    stoneBlock(ctx, X(b.c), Y(b.r), t);
    ctx.strokeStyle = '#ffd36e';
    ctx.lineWidth = Math.max(2, t * 0.07);
    ctx.strokeRect(X(b.c) + 1, Y(b.r) + 1, t - 2, t - 2);
  }

  // boulders
  for (const b of traps.boulders) {
    if (b.state === 'broken') continue;
    const cx = area.x + b.x * t + (b.state === 'rumble' ? Math.sin(time * 80) * t * 0.04 : 0);
    const cy = area.y + b.y * t;
    const rad = b.rad * t;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(b.rot);
    ctx.fillStyle = '#8d8478';
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,30,20,0.45)';
    ctx.lineWidth = Math.max(1, t * 0.05);
    ctx.beginPath();
    ctx.moveTo(-rad * 0.6, -rad * 0.2);
    ctx.lineTo(rad * 0.1, rad * 0.1);
    ctx.lineTo(rad * 0.5, -rad * 0.4);
    ctx.moveTo(-rad * 0.2, rad * 0.6);
    ctx.lineTo(rad * 0.2, rad * 0.35);
    ctx.stroke();
    ctx.restore();
  }
}
