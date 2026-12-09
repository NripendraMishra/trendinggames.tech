// Snake Mela .io's scenery: a village fair ground. Rangoli on the sand, a rope fence with bunting and twinkling
// bulbs, striped stalls on the grass outside. Same interface as graveyard.js; render.js picks one by theme.
import { COL } from './theme.js';
import { cached, shade } from './sprites.js';
import { inView, eachCell } from './space.js';

const RANGOLI = 256; // px of a rangoli picture
const RANGOLI_KINDS = 6;
const RANGOLI_CELL = 520; // world px: at most one rangoli per cell
const RANGOLI_SHARE = 0.55; // share of cells that have one
const FLAG_GAP = 34; // world px between bunting flags
const POST_GAP = 8; // flags between two fence posts
const STALL_GAP = 430; // world px between stalls, along a ring outside the fence
const STALL_W = 220;
const STALL_H = 170;

/** Same cell, same rangoli: the cell's hash picks whether, which, where and how big. */
export function drawGroundDecor(ctx, R, view) {
  ctx.globalAlpha = 0.5;
  eachCell(view, RANGOLI_CELL, (cx, cy, hash) => {
    if (hash % 1000 > RANGOLI_SHARE * 1000) return;
    const size = 170 + (hash % 97);
    const x = (cx + 0.5) * RANGOLI_CELL + ((hash >> 4) % 120) - 60;
    const y = (cy + 0.5) * RANGOLI_CELL + ((hash >> 8) % 120) - 60;
    if (Math.hypot(x, y) > R - size * 0.7 || !inView(view, x, y, size)) return;
    ctx.drawImage(rangoli(hash % RANGOLI_KINDS), x - size / 2, y - size / 2, size, size);
  });
  ctx.globalAlpha = 1;
}

/** Fence posts, a string of bunting with lights between them, and stalls on the grass beyond. */
export function drawEdge(ctx, R, view, now) {
  const d = COL.decor;
  const ring = R + 26;
  const flags = Math.round((Math.PI * 2 * ring) / FLAG_GAP);
  for (let i = 0; i < flags; i++) {
    const a = (i / flags) * Math.PI * 2;
    const x = Math.cos(a) * ring;
    const y = Math.sin(a) * ring;
    if (!inView(view, x, y, 40)) continue;
    const out = [Math.cos(a), Math.sin(a)];
    const side = [-Math.sin(a), Math.cos(a)];
    if (i % POST_GAP === 0) {
      ctx.fillStyle = d.post;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // a triangle flag hanging outwards from the string
    ctx.fillStyle = d.bunting[i % d.bunting.length];
    ctx.beginPath();
    ctx.moveTo(x - side[0] * 11, y - side[1] * 11);
    ctx.lineTo(x + side[0] * 11, y + side[1] * 11);
    ctx.lineTo(x + out[0] * 22, y + out[1] * 22);
    ctx.fill();
    // a bulb between flags, twinkling slowly
    const bx = Math.cos(a + Math.PI / flags) * ring;
    const by = Math.sin(a + Math.PI / flags) * ring;
    const glow = 0.55 + 0.45 * Math.sin(now * 2.2 + i * 1.7);
    ctx.fillStyle = `rgba(255,236,140,${0.22 * glow})`;
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.bulb;
    ctx.beginPath();
    ctx.arc(bx, by, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = d.post;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, ring, 0, Math.PI * 2);
  ctx.stroke();
  // stalls, their counters facing the ground
  const stallRing = R + 190;
  const stalls = Math.round((Math.PI * 2 * stallRing) / STALL_GAP);
  for (let i = 0; i < stalls; i++) {
    const a = (i / stalls) * Math.PI * 2;
    const x = Math.cos(a) * stallRing;
    const y = Math.sin(a) * stallRing;
    if (!inView(view, x, y, STALL_W)) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a - Math.PI / 2); // picture's "down" (the counter) points at the middle
    ctx.drawImage(stall(i), -STALL_W / 2, -STALL_H / 2);
    ctx.restore();
  }
}

/** The fair has no fog, no darkness and no storm. */
export function drawAir() {}
export function drawOverlay() {}
export const lightning = () => 0;

// ---------- pictures ----------
/** A rangoli: rings of petals and dots around a flower, colours picked by kind. */
function rangoli(kind) {
  const cols = COL.decor.rangoli;
  const pick = (i) => cols[(kind * 3 + i) % cols.length];
  return cached(`rangoli ${kind}`, RANGOLI, RANGOLI, (g) => {
    const c = RANGOLI / 2;
    const R = RANGOLI / 2 - 4;
    const petals = (n, dist, len, wide, color, turn = 0) => {
      g.fillStyle = color;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + turn;
        g.beginPath();
        g.ellipse(c + Math.cos(a) * dist, c + Math.sin(a) * dist, len, wide, a, 0, Math.PI * 2);
        g.fill();
      }
    };
    const dots = (n, dist, size, color) => {
      g.fillStyle = color;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        g.beginPath();
        g.arc(c + Math.cos(a) * dist, c + Math.sin(a) * dist, size, 0, Math.PI * 2);
        g.fill();
      }
    };
    g.fillStyle = pick(0);
    g.beginPath();
    g.arc(c, c, R * 0.98, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = pick(1);
    g.beginPath();
    g.arc(c, c, R * 0.86, 0, Math.PI * 2);
    g.fill();
    petals(kind % 2 ? 12 : 16, R * 0.62, R * 0.2, R * 0.09, pick(2), Math.PI / 16);
    petals(8, R * 0.36, R * 0.2, R * 0.1, pick(3));
    dots(24, R * 0.9, R * 0.035, '#ffffff');
    dots(8, R * 0.18, R * 0.05, pick(4));
    g.fillStyle = pick(5);
    g.beginPath();
    g.arc(c, c, R * 0.1, 0, Math.PI * 2);
    g.fill();
  });
}

/** A fair stall seen from above: a striped roof and a counter; the counter side faces down. */
function stall(kind) {
  const [a, b] = COL.decor.stalls[kind % COL.decor.stalls.length];
  return cached(`stall ${kind}`, STALL_W, STALL_H, (g) => {
    const w = STALL_W;
    const h = STALL_H;
    g.fillStyle = 'rgba(40,30,10,0.25)'; // shadow
    g.fillRect(16, 22, w - 24, h - 30);
    g.fillStyle = COL.decor.wood;
    g.fillRect(14, h - 46, w - 28, 34); // counter
    g.fillStyle = shade(COL.decor.wood, 0.25);
    g.fillRect(14, h - 46, w - 28, 8);
    const stripes = 8;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? b : a;
      g.fillRect(10 + ((w - 20) / stripes) * i, 10, (w - 20) / stripes + 1, h - 62);
    }
    // scalloped front edge of the roof
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? b : a;
      g.beginPath();
      g.arc(10 + ((w - 20) / stripes) * (i + 0.5), h - 52, (w - 20) / stripes / 2, 0, Math.PI);
      g.fill();
    }
    g.strokeStyle = shade(a, -0.4);
    g.lineWidth = 3;
    g.strokeRect(10, 10, w - 20, h - 62);
  });
}
