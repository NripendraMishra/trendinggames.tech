// Horror-only drawing: the same arena, abandoned at midnight. Every call site is a one-line `if (HORROR) ...` in
// render.js / main.js, so the normal game never runs any of this. Gameplay is untouched: only the look changes.
// - Night: the whole arena sits in darkness; what shows is what is lit. Floodlights on poles round the tyre wall
//   (two of them broken and flickering), each kart's headlights and a small glow round it (the player's is bigger),
//   burning wrecks, item boxes, boost pads and boost flames. Drawn as a half-size darkness layer with the lights cut
//   out of it, then a little coloured light added back on top (fire orange, sick green boxes, cold lamps).
// - Outside: gravestones and crosses in the grass, dead bare trees, the floodlight poles.
// - The stands: the crowd are skeletons (skull faces, dark eye sockets).
// - The floor: old blood stains and scattered bones; the painted lines are dull red (theme.js).
// - Over everything: fog drifting across the arena, a flock of bats now and then, lightning that lights the whole
//   arena for a moment (main.js asks takeThunder() so the sound can follow), a dark vignette that breathes.
import { COL } from './theme.js';

const TAU = Math.PI * 2;
const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Smooth noise 0..1. */
const vnoise = (t) => {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
};
function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const H = {
  dark: 'rgba(3,5,12,', // the night
  grave: '#4a4c50',
  graveTop: '#62656a',
  graveDark: '#26272a',
  graveLine: '#101113',
  moss: 'rgba(60,80,50,0.5)',
  branch: '#17130f',
  branchLight: '#2a231b',
  pole: '#1a1b1e',
  lampHead: '#2a2b2f',
  lampGlass: '#e8ecd8',
  lampOff: '#3a3c38',
  blood: 'rgba(52,3,5,',
  bone: '#b8b09a',
  boneDark: '#7a7264',
  socket: '#0a0806',
  fog: '200,210,225',
  bat: '#050507',
  fire: 'rgba(255,120,30,',
  boxGlow: 'rgba(110,255,120,',
  padGlow: 'rgba(120,150,255,',
  lampTint: 'rgba(180,200,255,',
  flash: 'rgba(200,215,255,',
  head: '#fff6d0',
};

// ---------- per arena: lamps, graves, stains, bones (worked out once) ----------
const cache = new Map();
function dress(a) {
  if (cache.has(a.id)) return cache.get(a.id);
  const r = rng(a.w * 3 + a.h * 7 + a.id.length * 31);
  const rr = Math.min(a.r, a.w / 2, a.h / 2);
  // floodlights: one outside each rounded corner, one at the middle of the left and right sides
  const lamps = [];
  const corners = [
    [rr, rr, -1, -1],
    [a.w - rr, rr, 1, -1],
    [rr, a.h - rr, -1, 1],
    [a.w - rr, a.h - rr, 1, 1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    const d = Math.SQRT1_2;
    lamps.push({ x: cx + sx * d * (rr + 95), y: cy + sy * d * (rr + 95), lx: cx + sx * d * Math.max(40, rr - 230), ly: cy + sy * d * Math.max(40, rr - 230) });
  }
  lamps.push({ x: -95, y: a.h / 2, lx: 230, ly: a.h / 2 });
  lamps.push({ x: a.w + 95, y: a.h / 2, lx: a.w - 230, ly: a.h / 2 });
  const broken = Math.floor(r() * 6);
  lamps.forEach((l, i) => {
    l.ph = r() * 100;
    l.broken = i === broken || i === (broken + 3) % 6;
    l.a = Math.atan2(l.ly - l.y, l.lx - l.x);
  });
  // graves in the grass beside the arena (left and right, clear of the stands)
  const graves = [];
  for (let i = 0; i < 34; i++) {
    const side = i % 2 ? 1 : -1;
    graves.push({
      x: side < 0 ? -170 - r() * 430 : a.w + 170 + r() * 430,
      y: -260 + r() * (a.h + 520),
      kind: r() < 0.35 ? 'cross' : 'stone',
      s: 0.8 + r() * 0.5,
      rot: (r() - 0.5) * 0.5,
      lean: (r() - 0.5) * 0.3,
    });
  }
  // old blood stains on the floor, bones along the curb
  const stains = [];
  for (let i = 0; i < 14; i++) {
    stains.push({
      x: 160 + r() * (a.w - 320),
      y: 160 + r() * (a.h - 320),
      rx: 30 + r() * 55,
      ry: 20 + r() * 35,
      rot: r() * TAU,
      drops: Array.from({ length: 5 }, () => ({ u: (r() - 0.5) * 3, v: (r() - 0.5) * 3, s: 4 + r() * 9 })),
      lumps: Array.from({ length: 14 }, () => 0.65 + r() * 0.6),
    });
  }
  const bones = [];
  for (let i = 0; i < 40; i++) {
    // a spot just inside the curb
    const t = r();
    const edge = Math.floor(r() * 4);
    const inset = 70 + r() * 40;
    let x, y;
    if (edge === 0) [x, y] = [rr + t * (a.w - 2 * rr), inset];
    else if (edge === 1) [x, y] = [rr + t * (a.w - 2 * rr), a.h - inset];
    else if (edge === 2) [x, y] = [inset, rr + t * (a.h - 2 * rr)];
    else [x, y] = [a.w - inset, rr + t * (a.h - 2 * rr)];
    bones.push({ x, y, rot: r() * TAU, len: 16 + r() * 16, skull: r() < 0.15 });
  }
  const d = { lamps, graves, stains, bones };
  cache.set(a.id, d);
  return d;
}

/** Is lamp l lit right now (0..1)? Broken lamps stutter on and off. */
function lampOn(l, t) {
  if (!l.broken) return 0.92 + 0.08 * vnoise(t * 9 + l.ph);
  const n = vnoise(t * 3.1 + l.ph);
  if (n < 0.45) return 0.08;
  return vnoise(t * 40 + l.ph) > 0.35 ? 0.85 : 0.2;
}

// ---------- outside the arena ----------
/** Graves and floodlight poles (render.js, after the trees). */
export function drawOutside(ctx, a, view, t) {
  const D = dress(a);
  for (const g of D.graves) {
    if (g.x < view.x0 - 60 || g.x > view.x1 + 60 || g.y < view.y0 - 60 || g.y > view.y1 + 60) continue;
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.rot);
    ctx.scale(g.s, g.s);
    ctx.fillStyle = COL.shadow;
    ctx.beginPath();
    ctx.ellipse(10, 14, 26, 14, 0, 0, TAU);
    ctx.fill();
    if (g.kind === 'stone') {
      // a headstone seen from above and a little in front: slab with a rounded top, its face lighter
      ctx.fillStyle = H.graveDark;
      ctx.beginPath();
      ctx.roundRect(-20, -26, 40, 44, [18, 18, 4, 4]);
      ctx.fill();
      ctx.fillStyle = H.grave;
      ctx.beginPath();
      ctx.roundRect(-18, -24, 36, 34, [16, 16, 3, 3]);
      ctx.fill();
      ctx.fillStyle = H.graveTop;
      ctx.beginPath();
      ctx.roundRect(-18, -24, 36, 8, [16, 16, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = H.graveLine;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, -8);
      ctx.lineTo(8, -8);
      ctx.moveTo(-6, -1);
      ctx.lineTo(6, -1);
      ctx.stroke();
      ctx.fillStyle = H.moss;
      ctx.beginPath();
      ctx.ellipse(-8, 8, 9, 4, 0, 0, TAU);
      ctx.fill();
    } else {
      ctx.rotate(g.lean);
      ctx.fillStyle = H.graveDark;
      ctx.fillRect(-5, -30, 10, 50);
      ctx.fillRect(-17, -18, 34, 9);
      ctx.fillStyle = H.grave;
      ctx.fillRect(-3.5, -29, 7, 47);
      ctx.fillRect(-16, -17, 32, 6);
    }
    ctx.restore();
  }
  // floodlight poles: a pole foot and the lamp head leaning over the arena
  for (const l of D.lamps) {
    if (l.x < view.x0 - 140 || l.x > view.x1 + 140 || l.y < view.y0 - 140 || l.y > view.y1 + 140) continue;
    const hx = l.x + Math.cos(l.a) * 46, hy = l.y + Math.sin(l.a) * 46;
    ctx.fillStyle = COL.shadow;
    ctx.beginPath();
    ctx.arc(l.x + 12, l.y + 16, 22, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = H.pole;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = H.pole;
    ctx.beginPath();
    ctx.arc(l.x, l.y, 14, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(l.a);
    ctx.fillStyle = H.lampHead;
    ctx.beginPath();
    ctx.roundRect(-16, -26, 32, 52, 6);
    ctx.fill();
    const on = lampOn(l, t);
    ctx.fillStyle = on > 0.5 ? H.lampGlass : H.lampOff;
    for (const yy of [-17, -3, 11]) {
      ctx.beginPath();
      ctx.roundRect(4, yy, 10, 10, 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** A dead tree from above: a trunk with bare, crooked branches (render.js, instead of a leafy tree). */
export function drawDeadTree(ctx, tr, t) {
  const sway = Math.sin(t * 0.7 + tr.x * 0.01) * 0.04;
  ctx.save();
  ctx.translate(tr.x, tr.y);
  ctx.fillStyle = COL.shadow;
  ctx.beginPath();
  ctx.arc(14, 18, tr.r * 0.35, 0, TAU);
  ctx.fill();
  ctx.lineCap = 'round';
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = tr.rot + (i / n) * TAU + sway;
    const len = tr.r * tr.lumps[i];
    const bend = (tr.lumps[i + 1] - 0.95) * 1.2;
    const mx = Math.cos(a) * len * 0.5, my = Math.sin(a) * len * 0.5;
    const ex = Math.cos(a + bend * 0.4) * len, ey = Math.sin(a + bend * 0.4) * len;
    ctx.strokeStyle = H.branch;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(mx, my);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    // two twigs off each branch
    ctx.lineWidth = 4;
    for (const s of [-1, 1]) {
      const ta = a + s * 0.7;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + Math.cos(ta) * len * 0.4, my + Math.sin(ta) * len * 0.4);
      ctx.stroke();
    }
  }
  ctx.fillStyle = H.branchLight;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A skull on a crowd member (render.js, over the head). */
export function drawSkull(ctx, x, y) {
  ctx.fillStyle = H.socket;
  ctx.beginPath();
  ctx.ellipse(x - 2.6, y - 0.5, 1.9, 2.3, 0, 0, TAU);
  ctx.ellipse(x + 2.6, y - 0.5, 1.9, 2.3, 0, 0, TAU);
  ctx.fill();
  ctx.fillRect(x - 0.6, y + 2.2, 1.2, 1.6);
  ctx.fillRect(x - 3, y + 4.4, 6, 1);
}

// ---------- the floor ----------
/** Blood stains and bones (render.js, after the painted lines, before mud / ice / pads). */
export function drawFloor(ctx, a, view) {
  const D = dress(a);
  for (const s of D.stains) {
    if (s.x + 150 < view.x0 || s.x - 150 > view.x1 || s.y + 150 < view.y0 || s.y - 150 > view.y1) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    // a smooth blob: a curve through the midpoints of a lumpy ring
    ctx.fillStyle = H.blood + '0.6)';
    ctx.beginPath();
    const n = s.lumps.length;
    const pt = (i) => {
      const ang = (i / n) * TAU, k = s.lumps[((i % n) + n) % n];
      return [Math.cos(ang) * s.rx * k, Math.sin(ang) * s.ry * k];
    };
    for (let i = 0; i <= n; i++) {
      const [ax, ay] = pt(i), [bx, by] = pt(i + 1);
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      if (i) ctx.quadraticCurveTo(ax, ay, mx, my);
      else ctx.moveTo(mx, my);
    }
    ctx.fill();
    ctx.fillStyle = H.blood + '0.35)';
    ctx.beginPath();
    ctx.ellipse(s.rx * 0.1, -s.ry * 0.1, s.rx * 0.5, s.ry * 0.45, 0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = H.blood + '0.4)';
    for (const d of s.drops) {
      ctx.beginPath();
      ctx.arc(d.u * s.rx * 0.6, d.v * s.ry * 0.6, d.s, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.lineCap = 'round';
  for (const b of D.bones) {
    if (b.x < view.x0 - 40 || b.x > view.x1 + 40 || b.y < view.y0 - 40 || b.y > view.y1 + 40) continue;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    if (b.skull) {
      ctx.fillStyle = H.boneDark;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, TAU);
      ctx.fill();
      ctx.fillStyle = H.bone;
      ctx.beginPath();
      ctx.arc(-1, -1, 9, 0, TAU);
      ctx.fill();
      drawSkull(ctx, -1, 0);
    } else {
      ctx.strokeStyle = H.bone;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-b.len / 2, 0);
      ctx.lineTo(b.len / 2, 0);
      ctx.stroke();
      ctx.fillStyle = H.bone;
      for (const e of [-1, 1])
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.arc((e * b.len) / 2, s * 2.5, 3, 0, TAU);
          ctx.fill();
        }
    }
    ctx.restore();
  }
}

// ---------- the night: darkness with the lights cut out ----------
const SCALE = 0.5; // the darkness layer is drawn at half size (it is all soft gradients)
let dark = null, dctx = null;
let flash = 0; // lightning, 0..1
let nextFlash = 9;
let flashT = -1;
let thunder = false;

/** A soft round light at (x, y): strength 0..1 of darkness taken away in the middle. */
function hole(c, x, y, r, s) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(0,0,0,${s})`);
  g.addColorStop(0.5, `rgba(0,0,0,${s * 0.55})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}
/** A headlight beam from (x, y) along angle a. */
function beam(c, x, y, a, len, spread, s) {
  const g = c.createRadialGradient(x, y, 0, x, y, len);
  g.addColorStop(0, `rgba(0,0,0,${s})`);
  g.addColorStop(0.6, `rgba(0,0,0,${s * 0.45})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x, y);
  c.arc(x, y, len, a - spread, a + spread);
  c.closePath();
  c.fill();
}
/** A coloured glow added on top (lighter blend). */
function glow(c, x, y, r, col, s) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col + s + ')');
  g.addColorStop(1, col + '0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

/**
 * The darkness over the arena, with every light cut out of it. Called by main.js after the karts and sparks, before
 * the name tags, while ctx holds the world transform. s = { ui, cam: { x, y, z } (the camera this frame, shake
 * included), world, poses (karts drawn this frame), time, me (the player's kart or null in the demo) }.
 */
export function drawNight(ctx, s) {
  const { ui, cam, world, poses, time } = s;
  const W = Math.ceil(ui.w * SCALE), Hh = Math.ceil(ui.h * SCALE);
  if (!dark) {
    dark = document.createElement('canvas');
    dctx = dark.getContext('2d');
  }
  if (dark.width !== W || dark.height !== Hh) {
    dark.width = W;
    dark.height = Hh;
  }
  // lightning: a double flash every 14-30 s
  if (time >= nextFlash && flashT < 0) {
    flashT = time;
    thunder = true;
  }
  flash = 0;
  if (flashT >= 0) {
    const f = time - flashT;
    flash = f < 0.08 ? 1 : f < 0.16 ? 0.25 : f < 0.24 ? 0.85 : Math.max(0, 0.85 - (f - 0.24) * 1.6);
    if (f > 1) {
      flashT = -1;
      nextFlash = time + 14 + Math.random() * 16;
    }
  }

  const c = dctx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, W, Hh);
  c.fillStyle = H.dark + (0.9 * (1 - 0.8 * flash)).toFixed(3) + ')';
  c.fillRect(0, 0, W, Hh);
  c.globalCompositeOperation = 'destination-out';
  const z = cam.z * SCALE;
  c.setTransform(z, 0, 0, z, W / 2 - cam.x * z, Hh / 2 - cam.y * z);
  const a = world.arena;
  const D = dress(a);
  for (const l of D.lamps) {
    const on = lampOn(l, time);
    hole(c, l.lx, l.ly, 640, 0.9 * on);
    hole(c, l.x, l.y, 90, 0.6 * on);
  }
  for (const p of a.pads) hole(c, p.x, p.y, 110, 0.45);
  for (const b of world.boxes) if (b.t <= 0.6) hole(c, b.x, b.y, 95, 0.55);
  for (const k of poses) {
    if (k.out > 0) {
      // the wreck burns
      hole(c, k.x, k.y, 170, 0.55 + 0.3 * vnoise(time * 12 + k.id * 7));
      continue;
    }
    const mine = s.me && k.id === s.me.id;
    const ghost = k.ghost > 0 ? 0.45 : 1;
    const fx = Math.cos(k.a), fy = Math.sin(k.a);
    hole(c, k.x, k.y, mine ? 230 : 120, (mine ? 0.75 : 0.55) * ghost);
    // a soft beam: a wide faint cone and a narrow bright one
    const bl = mine ? 580 : 420, bs = (mine ? 0.9 : 0.75) * ghost;
    beam(c, k.x + fx * 26, k.y + fy * 26, k.a, bl, 0.55, bs * 0.45);
    beam(c, k.x + fx * 26, k.y + fy * 26, k.a, bl * 0.9, 0.3, bs * 0.7);
    if (k.boost > 0) hole(c, k.x - fx * 36, k.y - fy * 36, 90, 0.6);
  }
  // put the darkness over the frame
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(dark, 0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();

  // a little colour back on top: fire, the boxes, cold lamp light, headlight lamps
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const l of D.lamps) glow(ctx, l.lx, l.ly, 520, H.lampTint, (0.05 * lampOn(l, time)).toFixed(3));
  for (const b of world.boxes) if (b.t <= 0.6) glow(ctx, b.x, b.y, 80, H.boxGlow, 0.16);
  for (const p of a.pads) glow(ctx, p.x, p.y, 90, H.padGlow, 0.12);
  for (const k of poses) {
    if (k.out > 0) {
      glow(ctx, k.x, k.y, 150, H.fire, (0.22 + 0.15 * vnoise(time * 10 + k.id)).toFixed(3));
      continue;
    }
    if (k.ghost > 0) continue;
    const fx = Math.cos(k.a), fy = Math.sin(k.a), sx = -fy, sy = fx;
    ctx.fillStyle = H.head;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(k.x + fx * 30 + sx * side * 11, k.y + fy * 30 + sy * side * 11, 3.2, 0, TAU);
      ctx.fill();
    }
    if (k.boost > 0) glow(ctx, k.x - fx * 38, k.y - fy * 38, 70, H.fire, 0.3);
  }
  ctx.restore();
}

/** True once each time lightning strikes (main.js plays the thunder). */
export function takeThunder() {
  if (!thunder) return false;
  thunder = false;
  return true;
}

// ---------- fog: soft drifting blobs in the world ----------
let fogSprite = null;
function fogBlob() {
  if (fogSprite) return fogSprite;
  fogSprite = document.createElement('canvas');
  fogSprite.width = fogSprite.height = 128;
  const c = fogSprite.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `rgba(${H.fog},0.55)`);
  g.addColorStop(0.5, `rgba(${H.fog},0.22)`);
  g.addColorStop(1, `rgba(${H.fog},0)`);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return fogSprite;
}
/** Fog banks drifting slowly across (world space, after the night layer). */
export function drawFog(ctx, view, time) {
  const img = fogBlob();
  const CELL = 520;
  const drift = time * 22;
  const x0 = Math.floor((view.x0 - drift) / CELL) - 1, x1 = Math.ceil((view.x1 - drift) / CELL) + 1;
  const y0 = Math.floor(view.y0 / CELL) - 1, y1 = Math.ceil(view.y1 / CELL) + 1;
  for (let i = x0; i <= x1; i++)
    for (let j = y0; j <= y1; j++) {
      const h1 = hash(i * 17.3 + j * 91.7), h2 = hash(i * 5.1 - j * 33.3);
      const x = i * CELL + drift + h1 * CELL, y = j * CELL + h2 * CELL + Math.sin(time * 0.2 + h1 * 9) * 30;
      const r = 300 + h2 * 260;
      ctx.globalAlpha = 0.05 + 0.05 * vnoise(time * 0.15 + h1 * 20);
      ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
    }
  ctx.globalAlpha = 1;
}

// ---------- screen overlay: bats, the lightning flash, a breathing vignette ----------
let bats = [];
let nextBats = 5;
function batShape(ctx, x, y, s, flap) {
  const w = Math.sin(flap) * 0.8;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - s * 0.6, y - s * (0.5 + w), x - s * 1.4, y - s * w * 0.6);
  ctx.quadraticCurveTo(x - s * 0.9, y + s * 0.05, x - s * 0.55, y + s * 0.15);
  ctx.quadraticCurveTo(x - s * 0.25, y + s * 0.02, x, y + s * 0.3);
  ctx.quadraticCurveTo(x + s * 0.25, y + s * 0.02, x + s * 0.55, y + s * 0.15);
  ctx.quadraticCurveTo(x + s * 0.9, y + s * 0.05, x + s * 1.4, y - s * w * 0.6);
  ctx.quadraticCurveTo(x + s * 0.6, y - s * (0.5 + w), x, y);
  ctx.fill();
}
/** Screen space (CSS px), after the world and before the HUD. dt = frame seconds (0 in a pause). */
export function drawOverlay(ctx, w, h, time, dt) {
  // bats: a small flock crosses every 8-18 s
  if (time >= nextBats) {
    nextBats = time + 8 + Math.random() * 10;
    const fromLeft = Math.random() < 0.5;
    const y = h * (0.15 + Math.random() * 0.6);
    const n = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++)
      bats.push({
        x: fromLeft ? -40 - i * 50 - Math.random() * 40 : w + 40 + i * 50 + Math.random() * 40,
        y: y + (Math.random() - 0.5) * 90,
        vx: (fromLeft ? 1 : -1) * (260 + Math.random() * 120),
        vy: (Math.random() - 0.5) * 60,
        s: 9 + Math.random() * 7,
        ph: Math.random() * TAU,
      });
  }
  ctx.fillStyle = H.bat;
  for (const b of bats) {
    b.x += b.vx * dt;
    b.y += b.vy * dt + Math.sin(time * 5 + b.ph) * 0.6;
    batShape(ctx, b.x, b.y, b.s, time * 22 + b.ph);
  }
  bats = bats.filter((b) => b.x > -300 && b.x < w + 300);
  // the vignette breathes slowly
  const v = 0.55 + 0.1 * Math.sin(time * 0.8);
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${v.toFixed(3)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // lightning lights the sky for a moment
  if (flash > 0.01) {
    ctx.fillStyle = H.flash + (0.28 * flash).toFixed(3) + ')';
    ctx.fillRect(0, 0, w, h);
  }
}
