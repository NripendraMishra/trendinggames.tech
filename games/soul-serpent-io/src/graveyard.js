// Soul Serpent .io's scenery: a graveyard at night. Graves, crosses, bones, dead grass and flickering candles on the
// earth; an iron fence with a red glow inside it; dead trees and tombs outside; drifting fog; darkness around the
// edges of the screen and now and then a flash of lightning. Same interface as fair.js; render.js picks one by theme.
import { COL } from './theme.js';
import { cached, shade } from './sprites.js';
import { inView, eachCell, hashOf } from './space.js';

const DECOR_CELL = 280; // world px: at most one thing on the earth per cell
const DECOR_SHARE = 0.62; // share of cells that have one
const DECOR_ALPHA = 0.9; // things on the earth stay a little faded: snakes pass over them
const SPIKE_GAP = 26; // world px between fence bars
const PILLAR_GAP = 12; // bars between two stone pillars
const TREE_GAP = 240; // world px between dead trees, along a ring outside the fence
const TOMB_GAP = 640;
const FOG_CELL = 620;
const FOG_DRIFT = [14, 6]; // world px per second
const STORM = 26; // seconds: at most one lightning strike in each stretch this long
const DARK = 0.8; // darkness in the screen corners

/** Earth, weighted by how often each kind shows: graves most, candles least. */
const KINDS = ['grave', 'grave', 'grave', 'grave', 'cross', 'cross', 'bones', 'bones', 'grass', 'grass', 'grass', 'candles'];

export function drawGroundDecor(ctx, R, view, now) {
  ctx.globalAlpha = DECOR_ALPHA;
  const candles = [];
  eachCell(view, DECOR_CELL, (cx, cy, hash) => {
    if (hash % 1000 > DECOR_SHARE * 1000) return;
    const kind = KINDS[(hash >> 3) % KINDS.length];
    const x = (cx + 0.5) * DECOR_CELL + ((hash >> 6) % 140) - 70;
    const y = (cy + 0.5) * DECOR_CELL + ((hash >> 10) % 140) - 70;
    const pic = picture(kind, hash % 4);
    const size = Math.max(pic.width, pic.height);
    if (Math.hypot(x, y) > R - size * 0.6 || !inView(view, x, y, size)) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((((hash >> 14) % 100) / 100 - 0.5) * 0.6);
    ctx.drawImage(pic, -pic.width / 2, -pic.height / 2);
    ctx.restore();
    if (kind === 'candles') candles.push([x, y, hash]);
  });
  ctx.globalAlpha = 1;
  for (const [x, y, hash] of candles) drawFlames(ctx, x, y, hash, now);
}

/** A glow on the earth and a flame on each of the three candles, flickering. */
function drawFlames(ctx, x, y, hash, now) {
  const flicker = 0.75 + 0.25 * Math.sin(now * 11 + hash) * Math.sin(now * 7.3 + hash * 0.7);
  ctx.fillStyle = `rgba(255,170,70,${0.12 * flicker})`;
  ctx.beginPath();
  ctx.arc(x, y, 70, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy] of CANDLE_SPOTS) {
    ctx.fillStyle = `rgba(255,190,90,${0.35 * flicker})`;
    ctx.beginPath();
    ctx.arc(x + dx, y + dy - 4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COL.decor.flame;
    ctx.beginPath();
    ctx.ellipse(x + dx, y + dy - 4, 2.6, 4.5 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
const CANDLE_SPOTS = [[-12, 4], [8, -6], [12, 12]];

/** The red warning glow inside the edge, the iron fence on it, dead trees and tombs beyond. */
export function drawEdge(ctx, R, view, now) {
  const d = COL.decor;
  const pulse = 0.75 + 0.25 * Math.sin(now * 1.6);
  for (const [r, width, a] of [[R - 45, 90, 0.08], [R - 14, 28, 0.18]]) {
    ctx.strokeStyle = `${d.warn}${a * pulse})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const ring = R + 12;
  ctx.strokeStyle = d.iron;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, ring, 0, Math.PI * 2);
  ctx.stroke();
  const bars = Math.round((Math.PI * 2 * ring) / SPIKE_GAP);
  for (let i = 0; i < bars; i++) {
    const a = (i / bars) * Math.PI * 2;
    const x = Math.cos(a) * ring;
    const y = Math.sin(a) * ring;
    if (!inView(view, x, y, 30)) continue;
    if (i % PILLAR_GAP === 0) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.fillStyle = d.stone[1];
      ctx.fillRect(-11, -11, 22, 22);
      ctx.fillStyle = d.stone[2];
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
      continue;
    }
    // a spear-headed bar, seen from above: a dark diamond with a lit tip
    ctx.fillStyle = d.iron;
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.ironTop;
    ctx.beginPath();
    ctx.arc(x - 1, y - 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  drawRing(ctx, view, R + 150, TREE_GAP, 90, (i, hash) => tree(hash % 4), 0.9);
  drawRing(ctx, view, R + 390, TOMB_GAP, 60, (i) => tomb(i % 2), 1);
}

/** Pictures spread along a ring outside the fence, a little jittered, their bottoms facing the middle. */
function drawRing(ctx, view, ring, gap, jitter, pictureOf, alpha) {
  const n = Math.round((Math.PI * 2 * ring) / gap);
  ctx.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    const hash = hashOf(i, Math.round(ring));
    const a = (i / n) * Math.PI * 2;
    const r = ring + ((hash % 100) / 100 - 0.5) * jitter;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    const pic = pictureOf(i, hash);
    if (!inView(view, x, y, Math.max(pic.width, pic.height))) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a - Math.PI / 2);
    ctx.drawImage(pic, -pic.width / 2, -pic.height / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** Fog banks drifting slowly over everything, in world units. */
export function drawAir(ctx, view, now) {
  const [dx, dy] = [FOG_DRIFT[0] * now, FOG_DRIFT[1] * now];
  const moved = { x0: view.x0 - dx, y0: view.y0 - dy, x1: view.x1 - dx, y1: view.y1 - dy };
  const pic = fogPuff();
  eachCell(moved, FOG_CELL, (cx, cy, hash) => {
    if (hash % 3 === 0) return;
    const size = 700 + (hash % 500);
    const x = (cx + 0.5) * FOG_CELL + ((hash >> 5) % 300) - 150 + dx;
    const y = (cy + 0.5) * FOG_CELL + ((hash >> 9) % 300) - 150 + dy;
    if (!inView(view, x, y, size / 2)) return;
    ctx.globalAlpha = 0.07 + 0.05 * Math.sin(now * 0.4 + (hash % 50));
    ctx.drawImage(pic, x - size / 2, y - size / 2, size, size);
  });
  ctx.globalAlpha = 1;
}

/** Screen px: darkness closing in from the corners, and the lightning's flash. */
export function drawOverlay(ctx, w, h, now) {
  const dark = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) / 2);
  dark.addColorStop(0, 'rgba(0,0,0,0)');
  dark.addColorStop(1, `rgba(0,0,0,${DARK})`);
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, w, h);
  const flash = lightning(now);
  if (flash > 0.01) {
    ctx.fillStyle = `rgba(200,215,255,${flash * 0.33})`;
    ctx.fillRect(0, 0, w, h);
  }
}

/** 0..1: how bright the lightning is now. Two flashes in quick succession, in about two of three stretches. */
export function lightning(now) {
  const stretch = Math.floor(now / STORM);
  const hash = hashOf(stretch, 77);
  if (hash % 3 === 0) return 0;
  const t = now - stretch * STORM - (4 + (hash % 1700) / 100);
  if (t < 0 || t > 0.9) return 0;
  const first = Math.exp(-t * 14);
  const second = t > 0.2 ? 0.75 * Math.exp(-(t - 0.2) * 7) : 0;
  return Math.max(first, second);
}

// ---------- pictures ----------
function picture(kind, variant) {
  if (kind === 'grave') return grave(variant);
  if (kind === 'cross') return cross(variant);
  if (kind === 'bones') return bones(variant);
  if (kind === 'grass') return grass(variant);
  return candles();
}

/** A headstone at the top, its grave's dirt mound below, seen from above at a slant. */
function grave(variant) {
  const d = COL.decor;
  const stone = d.stone[variant];
  return cached(`grave ${variant}`, 90, 140, (g) => {
    roundRect(g, 14, 50, 62, 82, 14, d.dirt);
    g.fillStyle = shade(d.dirt, 0.15);
    for (let i = 0; i < 9; i++) g.fillRect(22 + ((i * 23) % 44), 60 + ((i * 37) % 62), 4, 3);
    // the stone: a slab with a round top, a darker front edge, moss and a carved cross
    roundRect(g, 18, 8, 54, 48, 24, shade(stone, -0.35));
    roundRect(g, 18, 4, 54, 44, 24, stone);
    g.fillStyle = d.moss;
    g.beginPath();
    g.ellipse(28 + variant * 8, 40, 10, 5, 0.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = shade(stone, -0.45);
    g.fillRect(43, 14, 4, 22);
    g.fillRect(36, 20, 18, 4);
  });
}

function cross(variant) {
  const d = COL.decor;
  const stone = d.stone[(variant + 1) % d.stone.length];
  return cached(`cross ${variant}`, 80, 130, (g) => {
    roundRect(g, 12, 52, 56, 72, 12, d.dirt);
    g.fillStyle = shade(stone, -0.35);
    g.fillRect(35, 8, 12, 58);
    g.fillRect(18, 24, 46, 12);
    g.fillStyle = stone;
    g.fillRect(33, 4, 12, 56);
    g.fillRect(16, 20, 46, 12);
    g.fillStyle = d.moss;
    g.fillRect(33, 44, 12, 8);
  });
}

/** A few bones and a small skull, scattered. */
function bones(variant) {
  const d = COL.decor;
  return cached(`bones ${variant}`, 110, 90, (g) => {
    const bone = (x, y, len, a) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = d.bone;
      g.fillRect(-len / 2, -2.5, len, 5);
      for (const s of [-1, 1]) {
        g.beginPath();
        g.arc((s * len) / 2, -3, 4, 0, Math.PI * 2);
        g.arc((s * len) / 2, 3, 4, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    };
    bone(40, 30, 40, 0.4 + variant);
    bone(70, 55, 32, -0.8 + variant * 0.5);
    bone(35, 62, 26, 1.9);
    g.fillStyle = d.bone;
    g.beginPath();
    g.arc(78, 26, 12, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#111';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(78 + s * 5, 25, 3.2, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** A tuft of dead grass. */
function grass(variant) {
  return cached(`grass ${variant}`, 70, 70, (g) => {
    g.strokeStyle = ['#4b4a2e', '#3d4228', '#55502f', '#3a3a26'][variant];
    g.lineWidth = 2;
    g.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + variant;
      const len = 14 + ((i * 7 + variant * 3) % 16);
      g.beginPath();
      g.moveTo(35, 35);
      g.quadraticCurveTo(35 + Math.cos(a + 0.4) * len * 0.6, 35 + Math.sin(a + 0.4) * len * 0.6, 35 + Math.cos(a) * len, 35 + Math.sin(a) * len);
      g.stroke();
    }
  });
}

/** Three candle stubs and a puddle of wax; the flames are drawn live. */
function candles() {
  const d = COL.decor;
  return cached('candles', 60, 60, (g) => {
    g.fillStyle = shade(d.candle, -0.3);
    g.beginPath();
    g.ellipse(32, 34, 22, 15, 0, 0, Math.PI * 2);
    g.fill();
    for (const [dx, dy] of CANDLE_SPOTS) {
      g.fillStyle = d.candle;
      g.beginPath();
      g.arc(30 + dx, 30 + dy, 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#222';
      g.fillRect(29 + dx, 26 + dy, 2, 3);
    }
  });
}

/** A dead tree from above: a trunk and crooked bare branches. */
function tree(variant) {
  return cached(`tree ${variant}`, 260, 260, (g) => {
    let s = 11 + variant * 97;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    g.strokeStyle = COL.decor.tree;
    g.lineCap = 'round';
    const branch = (x, y, a, len, width, depth) => {
      const x2 = x + Math.cos(a) * len;
      const y2 = y + Math.sin(a) * len;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a + 0.4) * len * 0.5, y + Math.sin(a + 0.4) * len * 0.5, x2, y2);
      g.stroke();
      if (depth === 0) return;
      for (const turn of [-0.55, 0.5]) branch(x2, y2, a + turn + (rnd() - 0.5) * 0.4, len * (0.55 + rnd() * 0.2), width * 0.62, depth - 1);
    };
    const limbs = 5 + variant;
    for (let i = 0; i < limbs; i++) branch(130, 130, (i / limbs) * Math.PI * 2 + rnd(), 45 + rnd() * 20, 9, 3);
    g.fillStyle = COL.decor.tree;
    g.beginPath();
    g.arc(130, 130, 15, 0, Math.PI * 2);
    g.fill();
  });
}

/** A small tomb from above: a pitched stone roof, a cross on the ridge, a black doorway facing down. */
function tomb(variant) {
  const [dark, light] = COL.decor.tomb;
  return cached(`tomb ${variant}`, 200, 170, (g) => {
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(24, 26, 164, 130);
    g.fillStyle = variant ? light : dark;
    g.fillRect(16, 14, 168, 63);
    g.fillStyle = variant ? dark : light;
    g.fillRect(16, 77, 168, 63);
    g.fillStyle = shade(light, 0.25);
    g.fillRect(16, 74, 168, 6);
    g.fillStyle = '#050505';
    g.fillRect(80, 140, 40, 16);
    g.fillStyle = shade(light, 0.3);
    g.fillRect(96, 54, 8, 46);
    g.fillRect(84, 70, 32, 8);
  });
}

function fogPuff() {
  return cached('fog', 128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, `${COL.decor.fog}1)`);
    grad.addColorStop(0.5, `${COL.decor.fog}0.5)`);
    grad.addColorStop(1, `${COL.decor.fog}0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
}

function roundRect(g, x, y, w, h, r, fill) {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}
