// Horror-only drawing: the pumpkin patch at midnight in a graveyard. Every call site is a one-line `if (HORROR) ...`
// in render.js / items.js / farm.js / main.js, so the normal game never runs any of this. All sizes are CSS pixels.
// Backdrop (cached by render.js): dead grass in moonlight, a moon behind thin cloud, a bare tree, tombstones and
// crosses around the bed. Items: pumpkins get carved faces lit from inside (the prize pumpkin a wicked grin), the
// rock becomes a small gravestone. Over everything: drifting fog, will-o'-wisps, a bat now and then, a dark
// vignette that breathes. The farm gets stars, a moon with craters and the same fog.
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
/** Candle light inside a pumpkin ~0.7..1, each pumpkin (seed) on its own rhythm. */
export const flicker = (t, seed = 0) => 0.72 + 0.18 * vnoise(t * 7 + seed * 13) + 0.1 * vnoise(t * 21 + seed * 5);
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- backdrop ----------
const GRAVE = '#4b4c4e';
const GRAVE_LIGHT = '#6e7072';
const GRAVE_DARK = '#2a2b2d';
const GRAVE_LINE = '#141516';
const TREE = '#0a0d0c';

/** The graveyard around the bed (render.js paints it once into its cache). L = the bed (or far away). */
export function meadow(ctx, w, h, L) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, COL.grassTop);
  g.addColorStop(1, COL.grassBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const rnd = rng(13);
  // the moon at the top right, its light falling over the field
  const mx = w * 0.8;
  const my = h * 0.17;
  const mr = Math.min(w, h) * 0.06;
  const glow = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, Math.max(w, h) * 0.75);
  glow.addColorStop(0, 'rgba(190,205,255,0.22)');
  glow.addColorStop(0.3, 'rgba(150,170,230,0.08)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = (0.15 + rnd() * 0.25) * Math.max(w, h);
    const lg = ctx.createRadialGradient(x, y, 0, x, y, r);
    lg.addColorStop(0, COL.grassLight);
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, w, h);
  }
  moon(ctx, mx, my, mr);
  const s = Math.max(8, L.cs * 0.12);
  const inBed = (x, y, m = 1) => x > L.x - L.pad - s * m && x < L.x + L.bw + L.pad + s * m && y > L.y - L.pad - s * m * 2.5 && y < L.y + L.bh + L.pad + s * m * 1.6;
  // dead grass
  const tufts = Math.round((w * h) / (s * s * 12));
  ctx.strokeStyle = COL.grassTuft;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.2, s * 0.13);
  for (let i = 0; i < tufts; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    if (inBed(x, y)) continue;
    const k = s * (0.6 + rnd() * 0.7);
    ctx.beginPath();
    for (const a of [-0.7, 0.1, 0.6]) {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + a * k * 0.3, y - k * 0.6, x + a * k * 1.1, y - k * 0.75); // bent over
    }
    ctx.stroke();
  }
  // a bare tree on the left
  tree(ctx, w * 0.05, h * 1.0, Math.min(h * 0.62, w * 0.32), rnd);
  // tombstones and crosses, back to front, kept off the bed and the top middle (order cards)
  const stones = [];
  const n = Math.round((w * h) / (s * s * 240));
  for (let i = 0; i < n * 4 && stones.length < n; i++) {
    const x = rnd() * w;
    const y = h * 0.12 + rnd() * h * 0.88;
    const k = s * (2.2 + rnd() * 1.6) * (0.75 + (y / h) * 0.45);
    if (inBed(x, y, 3.5) || (y < h * 0.22 && Math.abs(x - w / 2) < w * 0.3)) continue;
    if (!L.cols && Math.abs(x - w / 2) < w * 0.36 && y > h * 0.1 && y < h * 0.88) continue; // menus: keep the middle clear
    if (stones.some((o) => Math.abs(o.x - x) < (o.k + k) * 0.6 && Math.abs(o.y - y) < (o.k + k) * 0.4)) continue;
    stones.push({ x, y, k, kind: rnd(), tilt: (rnd() - 0.5) * 0.25 });
  }
  stones.sort((a, b) => a.y - b.y);
  for (const o of stones) {
    if (o.kind < 0.55) tombstone(ctx, o.x, o.y, o.k, o.tilt, rnd);
    else if (o.kind < 0.85) cross(ctx, o.x, o.y, o.k, o.tilt);
    else skull(ctx, o.x, o.y, o.k * 0.35);
  }
  // dark at the edges
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

function moon(ctx, x, y, r) {
  ctx.save();
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, '#f6f3e2');
  g.addColorStop(1, '#cfcab2');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,115,95,0.28)';
  for (const [dx, dy, rr] of [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.16], [-0.05, 0.42, 0.12], [0.35, -0.35, 0.09]]) {
    ctx.beginPath();
    ctx.arc(x + dx * r, y + dy * r, rr * r, 0, TAU);
    ctx.fill();
  }
  // a thin cloud across it
  ctx.fillStyle = 'rgba(30,36,52,0.55)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.2, y + r * 0.35, r * 1.6, r * 0.16, -0.08, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A bare, crooked tree: branches split twice per level and thin out. */
function tree(ctx, x, y, size, rnd) {
  ctx.save();
  ctx.strokeStyle = TREE;
  ctx.lineCap = 'round';
  const branch = (x0, y0, len, ang, wid, depth) => {
    const x1 = x0 + Math.cos(ang) * len;
    const y1 = y0 + Math.sin(ang) * len;
    ctx.lineWidth = wid;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2 + (rnd() - 0.5) * len * 0.3, (y0 + y1) / 2, x1, y1);
    ctx.stroke();
    if (depth === 0) return;
    const n = depth > 3 ? 2 : 2 + (rnd() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) branch(x1, y1, len * (0.62 + rnd() * 0.15), ang + (rnd() - 0.5) * 1.3 + (i - (n - 1) / 2) * 0.5, wid * 0.62, depth - 1);
  };
  branch(x, y, size * 0.32, -Math.PI / 2 + 0.12, size * 0.06, 5);
  ctx.restore();
}

function tombstone(ctx, x, y, k, tilt, rnd) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const w = k * 0.55;
  const h = k * 0.75;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(w * 0.15, 0, w * 0.75, h * 0.1, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-w / 2, 0);
  ctx.lineTo(-w / 2, -h + w / 2);
  ctx.arc(0, -h + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(w / 2, 0);
  ctx.closePath();
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, GRAVE_DARK);
  g.addColorStop(0.6, GRAVE);
  g.addColorStop(1, GRAVE_LIGHT); // lit from the moon on the right
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1, k * 0.03);
  ctx.strokeStyle = GRAVE_LINE;
  ctx.stroke();
  // R.I.P. lines and a crack
  ctx.strokeStyle = GRAVE_DARK;
  ctx.lineWidth = Math.max(1, k * 0.035);
  ctx.beginPath();
  ctx.moveTo(-w * 0.25, -h * 0.62);
  ctx.lineTo(w * 0.25, -h * 0.62);
  ctx.moveTo(-w * 0.3, -h * 0.45);
  ctx.lineTo(w * 0.3, -h * 0.45);
  ctx.moveTo(-w * 0.2, -h * 0.3);
  ctx.lineTo(w * 0.2, -h * 0.3);
  if (rnd() < 0.5) {
    ctx.moveTo(w * 0.1, -h + w * 0.1);
    ctx.lineTo(w * 0.02, -h * 0.75);
    ctx.lineTo(w * 0.15, -h * 0.6);
  }
  ctx.stroke();
  // grass at its foot
  ctx.strokeStyle = COL.grassTuft;
  ctx.beginPath();
  for (const d of [-0.45, -0.2, 0.3, 0.5]) {
    ctx.moveTo(w * d, 0);
    ctx.lineTo(w * (d + 0.06), -h * 0.12);
  }
  ctx.stroke();
  ctx.restore();
}

function cross(ctx, x, y, k, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt * 1.5);
  const t = k * 0.13;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(t, 0, k * 0.3, k * 0.06, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#3a2c22';
  ctx.strokeStyle = '#120c08';
  ctx.lineWidth = Math.max(1, k * 0.025);
  ctx.beginPath();
  ctx.rect(-t / 2, -k * 0.85, t, k * 0.85);
  ctx.rect(-k * 0.27, -k * 0.65, k * 0.54, t);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function skull(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y - r * 0.8);
  ctx.fillStyle = '#cfc7b3';
  ctx.strokeStyle = '#2a241c';
  ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI * 0.85, Math.PI * 0.15);
  ctx.lineTo(r * 0.55, r * 0.75);
  ctx.lineTo(-r * 0.55, r * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1a1510';
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(d * r * 0.38, r * 0.05, r * 0.24, r * 0.28, 0, 0, TAU);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(0, r * 0.3);
  ctx.lineTo(r * 0.1, r * 0.5);
  ctx.lineTo(-r * 0.1, r * 0.5);
  ctx.fill();
  ctx.restore();
}

// ---------- items ----------
/**
 * A carved face lit from inside, on a pumpkin centred at (x, y) with radius r. prize = a wicked grin with teeth and
 * slanted eyes. The glow flickers like a candle.
 */
export function face(ctx, x, y, r, t, phase, prize) {
  const h = r * 0.8;
  const f = flicker(t, phase * 3.7);
  ctx.save();
  // light spilling out around the pumpkin
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * (prize ? 1.9 : 1.55));
  halo.addColorStop(0, `rgba(255,140,30,${(prize ? 0.32 : 0.22) * f})`);
  halo.addColorStop(1, 'rgba(255,100,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * (prize ? 1.9 : 1.55), 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // the carved holes: dark rim, then the candle light inside
  const holes = new Path2D();
  const ex = r * 0.36;
  const ey = y - h * 0.22;
  for (const d of [-1, 1]) {
    if (prize) {
      // slanted, angry eyes
      holes.moveTo(x + d * ex * 0.35, ey - h * 0.02);
      holes.lineTo(x + d * ex * 1.45, ey - h * 0.3);
      holes.lineTo(x + d * ex * 1.15, ey + h * 0.16);
      holes.closePath();
    } else {
      holes.moveTo(x + d * ex, ey - h * 0.22);
      holes.lineTo(x + d * ex + r * 0.17, ey + h * 0.12);
      holes.lineTo(x + d * ex - r * 0.17, ey + h * 0.12);
      holes.closePath();
    }
  }
  // nose
  holes.moveTo(x, y - h * 0.02);
  holes.lineTo(x + r * 0.08, y + h * 0.13);
  holes.lineTo(x - r * 0.08, y + h * 0.13);
  holes.closePath();
  // mouth: a jagged grin
  const mw = r * (prize ? 0.72 : 0.56);
  const my = y + h * 0.3;
  const teeth = prize ? 4 : 2;
  holes.moveTo(x - mw, my - h * 0.1);
  holes.quadraticCurveTo(x, my + h * (prize ? 0.12 : 0.06), x + mw, my - h * 0.1);
  holes.quadraticCurveTo(x + mw * 0.7, my + h * 0.42, x, my + h * 0.45);
  holes.quadraticCurveTo(x - mw * 0.7, my + h * 0.42, x - mw, my - h * 0.1);
  holes.closePath();
  ctx.fillStyle = COL.pumpkinLine;
  ctx.fill(holes);
  const inner = ctx.createRadialGradient(x, y + h * 0.1, r * 0.05, x, y, r * 0.9);
  inner.addColorStop(0, `rgba(255,250,190,${f})`);
  inner.addColorStop(0.5, `rgba(255,200,70,${f})`);
  inner.addColorStop(1, `rgba(240,120,20,${f})`);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(0.86, 0.86);
  ctx.translate(-x, -y);
  ctx.fillStyle = inner;
  ctx.fill(holes);
  ctx.restore();
  // teeth: pumpkin flesh left standing in the mouth
  ctx.fillStyle = prize ? COL.prize : COL.pumpkin;
  for (let i = 0; i < teeth; i++) {
    const tx = x - mw * 0.6 + ((i + 0.5) / teeth) * mw * 1.2;
    const top = (i % 2 === 0) === !prize;
    ctx.beginPath();
    if (top) {
      ctx.moveTo(tx - r * 0.07, my - h * 0.02);
      ctx.lineTo(tx + r * 0.07, my - h * 0.02);
      ctx.lineTo(tx, my + h * 0.16);
    } else {
      ctx.moveTo(tx - r * 0.07, my + h * 0.42);
      ctx.lineTo(tx + r * 0.07, my + h * 0.42);
      ctx.lineTo(tx, my + h * 0.24);
    }
    ctx.fill();
  }
  if (prize) {
    // a wisp of candle smoke from the top
    ctx.strokeStyle = 'rgba(200,200,210,0.25)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      const px = x + r * 0.15 + Math.sin(t * 2 + u * 5 + phase) * r * 0.12 * u;
      const py = y - h - r * 0.3 - u * r * 0.8;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** The rock (it never moves) as a small gravestone sunk in the soil. */
export function grave(ctx, s) {
  const w = s * 0.42;
  const h = s * 0.52;
  const y0 = s * 0.2;
  ctx.fillStyle = COL.mound;
  ctx.beginPath();
  ctx.ellipse(0, y0, s * 0.3, s * 0.07, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-w / 2, y0);
  ctx.lineTo(-w / 2, y0 - h + w / 2);
  ctx.arc(0, y0 - h + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(w / 2, y0);
  ctx.closePath();
  const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  g.addColorStop(0, COL.rockDark);
  g.addColorStop(0.55, COL.rock);
  g.addColorStop(1, COL.rockLight);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1, s * 0.022);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = COL.rockLine;
  ctx.stroke();
  // RIP and a crack, moss at the foot
  ctx.fillStyle = COL.rockDark;
  ctx.font = `900 ${Math.round(s * 0.12)}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RIP', 0, y0 - h * 0.6);
  ctx.strokeStyle = COL.rockDark;
  ctx.lineWidth = Math.max(1, s * 0.016);
  ctx.beginPath();
  ctx.moveTo(-w * 0.3, y0 - h * 0.38);
  ctx.lineTo(w * 0.3, y0 - h * 0.38);
  ctx.moveTo(-w * 0.22, y0 - h * 0.25);
  ctx.lineTo(w * 0.22, y0 - h * 0.25);
  ctx.moveTo(w * 0.18, y0 - h + w * 0.12);
  ctx.lineTo(w * 0.08, y0 - h * 0.7);
  ctx.stroke();
  ctx.fillStyle = COL.moss;
  ctx.beginPath();
  ctx.ellipse(-w * 0.3, y0 - s * 0.02, w * 0.25, s * 0.04, 0, 0, TAU);
  ctx.fill();
}

// ---------- over everything: fog, wisps, bats, a breathing vignette ----------
const WISPS = Array.from({ length: 5 }, (_, i) => ({ sx: hash(i + 1), sy: hash(i + 11), sp: 0.04 + hash(i + 21) * 0.05, ph: hash(i + 31) * 10 }));
let batT = 4; // seconds until the next bat
let bat = null;
let lastT = 0;

/** Over a screen (after the board, before the cards). */
export function overlay(ctx, ui, t) {
  const { w, h } = ui;
  const dt = Math.min(0.1, Math.max(0, t - lastT));
  lastT = t;
  // fog: big soft blobs drifting sideways, thicker low down
  for (let i = 0; i < 7; i++) {
    const span = w * 1.6;
    const x = ((hash(i + 3) * span + t * w * (0.012 + hash(i + 7) * 0.012)) % span) - w * 0.3;
    const y = h * (0.45 + hash(i + 5) * 0.6);
    const r = Math.max(w, h) * (0.25 + hash(i + 9) * 0.2);
    const a = 0.05 + 0.04 * Math.sin(t * 0.3 + i);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(170,185,205,${a})`);
    g.addColorStop(1, 'rgba(170,185,205,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // will-o'-wisps: pale green lights wandering slowly, fading in and out
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of WISPS) {
    const x = (p.sx + Math.sin(t * p.sp * 6 + p.ph) * 0.12 + t * p.sp * 0.2) % 1;
    const y = p.sy * 0.8 + 0.1 + Math.sin(t * p.sp * 9 + p.ph * 2) * 0.06;
    const a = Math.max(0, Math.sin(t * 0.4 + p.ph)) * 0.8;
    if (a < 0.02) continue;
    const px = x * w;
    const py = y * h;
    const r = Math.min(w, h) * 0.035;
    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(210,255,215,${a})`);
    g.addColorStop(0.25, `rgba(120,255,160,${a * 0.5})`);
    g.addColorStop(1, 'rgba(60,200,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }
  ctx.restore();
  // a bat flapping across now and then
  batT -= dt;
  if (!bat && batT <= 0) {
    const ltr = Math.random() < 0.5;
    bat = { x: ltr ? -0.05 : 1.05, y: 0.08 + Math.random() * 0.3, v: (ltr ? 1 : -1) * (0.18 + Math.random() * 0.1), ph: Math.random() * 6 };
  }
  if (bat) {
    bat.x += bat.v * dt;
    const bx = bat.x * w;
    const by = bat.y * h + Math.sin(t * 3 + bat.ph) * h * 0.02;
    drawBat(ctx, bx, by, Math.min(w, h) * 0.035, t * 14 + bat.ph, Math.sign(bat.v));
    if (bat.x < -0.1 || bat.x > 1.1) {
      bat = null;
      batT = 6 + Math.random() * 10;
    }
  }
  // the dark closes in a little and lets go
  const k = 0.5 + 0.08 * Math.sin(t * 0.7);
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.max(w, h) * 0.72);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, `rgba(0,0,0,${k})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

function drawBat(ctx, x, y, s, flap, dir) {
  const up = Math.sin(flap);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.fillStyle = '#050505';
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.22, s * 0.14, 0, 0, TAU);
  ctx.fill();
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(d * s * 0.1, -s * 0.05);
    ctx.quadraticCurveTo(d * s * 0.6, -s * (0.2 + up * 0.6), d * s * 1.1, -s * up * 0.3);
    ctx.quadraticCurveTo(d * s * 0.8, s * 0.05, d * s * 0.7, s * 0.12);
    ctx.quadraticCurveTo(d * s * 0.5, s * 0.02, d * s * 0.35, s * 0.15);
    ctx.quadraticCurveTo(d * s * 0.25, s * 0.02, d * s * 0.1, s * 0.08);
    ctx.closePath();
    ctx.fill();
  }
  // ears
  ctx.beginPath();
  ctx.moveTo(s * 0.12, -s * 0.1);
  ctx.lineTo(s * 0.17, -s * 0.24);
  ctx.lineTo(s * 0.2, -s * 0.08);
  ctx.fill();
  ctx.restore();
}

// ---------- the farm at night ----------
/** Stars in the sky and craters on the moon (the farm's "sun"). */
export function farmSky(ctx, r, mx, my, U, t) {
  ctx.save();
  for (let i = 0; i < 40; i++) {
    const x = r.x + hash(i + 50) * r.w;
    const y = r.y + hash(i + 90) * r.h * 0.36;
    const a = 0.35 + 0.5 * Math.max(0, Math.sin(t * (0.8 + hash(i) * 2) + i));
    ctx.fillStyle = `rgba(235,235,255,${a})`;
    ctx.fillRect(x, y, Math.max(1, U * 0.004), Math.max(1, U * 0.004));
  }
  ctx.fillStyle = 'rgba(120,115,95,0.3)';
  for (const [dx, dy, rr] of [[-0.3, -0.2, 0.25], [0.3, 0.2, 0.18], [0, 0.45, 0.13]]) {
    ctx.beginPath();
    ctx.arc(mx + dx * U * 0.07, my + dy * U * 0.07, rr * U * 0.07, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Fog and wisps over the farm scene, inside its clip. */
export function farmNight(ctx, r, U, t) {
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const span = r.w * 1.6;
    const x = r.x + ((hash(i + 3) * span + t * r.w * 0.015) % span) - r.w * 0.3;
    const y = r.y + r.h * (0.55 + hash(i + 5) * 0.4);
    const rr = r.w * (0.25 + hash(i + 9) * 0.15);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, 'rgba(170,185,205,0.1)');
    g.addColorStop(1, 'rgba(170,185,205,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const x = r.x + ((hash(i + 70) + Math.sin(t * 0.3 + i) * 0.05 + t * 0.01) % 1) * r.w;
    const y = r.y + r.h * (0.5 + hash(i + 80) * 0.45) + Math.sin(t * 0.7 + i * 2) * U * 0.02;
    const a = Math.max(0, Math.sin(t * 0.5 + i * 1.7)) * 0.7;
    if (a < 0.02) continue;
    const rr = U * 0.025;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, `rgba(220,255,200,${a})`);
    g.addColorStop(1, 'rgba(120,255,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  ctx.restore();
}
