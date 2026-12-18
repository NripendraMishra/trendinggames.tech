// Layout of the patch and drawing of everything that is not an item: meadow, wooden bed, soil cells, highlights, HUD.
import { COL, HORROR } from './theme.js';
import * as Night from './horror.js';
import { rng } from './sim.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';
const TAU = Math.PI * 2;

/** Where the patch goes inside the free area (room is kept above for orders and below for the seed bag). */
export function layout(area, cols, rows) {
  const pad = 0.3; // wooden bed around the soil, in cells
  const cs = Math.floor(Math.min(area.w / (cols + pad * 2), area.h / (rows + pad * 2), 128));
  const bw = cs * cols;
  const bh = cs * rows;
  return {
    cols,
    rows,
    cs,
    bw,
    bh,
    x: Math.round(area.x + (area.w - bw) / 2),
    y: Math.round(area.y + (area.h - bh) / 2),
    pad: cs * pad,
  };
}

export const cellCenter = (L, i) => ({ x: L.x + ((i % L.cols) + 0.5) * L.cs, y: L.y + (Math.floor(i / L.cols) + 0.5) * L.cs });

export function cellAt(L, px, py) {
  const c = Math.floor((px - L.x) / L.cs);
  const r = Math.floor((py - L.y) / L.cs);
  return c >= 0 && r >= 0 && c < L.cols && r < L.rows ? r * L.cols + c : -1;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// ---------- backdrop (drawn once into a cached canvas) ----------
let cache = null;
let cacheKey = '';

// L = null: just the meadow, no bed (title and level select)
const NO_BED = { x: -1e6, y: -1e6, cs: 60, cols: 0, rows: 0, bw: 0, bh: 0, pad: 0 };

export function drawBackdrop(ctx, ui, L) {
  const bed = !!L;
  L = L || { ...NO_BED, cs: Math.max(40, Math.min(ui.w, ui.h) * 0.11) };
  const key = `${ui.w}x${ui.h}@${ui.dpr}|${bed ? `${L.x},${L.y},${L.cs},${L.cols}x${L.rows}` : 'meadow'}`;
  if (key !== cacheKey) {
    cacheKey = key;
    if (!cache) {
      cache = document.createElement('canvas');
      // a graphics crash in the browser wipes this canvas, so paint it again once it is back
      cache.addEventListener('contextrestored', () => (cacheKey = ''));
    }
    cache.width = Math.round(ui.w * ui.dpr);
    cache.height = Math.round(ui.h * ui.dpr);
    const c = cache.getContext('2d');
    c.setTransform(ui.dpr, 0, 0, ui.dpr, 0, 0);
    paintMeadow(c, ui.w, ui.h, L);
    if (bed) paintBed(c, L);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(cache, 0, 0);
  ctx.restore();
}

function paintMeadow(ctx, w, h, L) {
  if (HORROR) return Night.meadow(ctx, w, h, L);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, COL.grassTop);
  g.addColorStop(1, COL.grassBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const rnd = rng(7);
  // soft sunny patches
  for (let i = 0; i < 7; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = (0.15 + rnd() * 0.25) * Math.max(w, h);
    const lg = ctx.createRadialGradient(x, y, 0, x, y, r);
    lg.addColorStop(0, COL.grassLight);
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, w, h);
  }
  // grass tufts and little flowers, kept off the bed
  const s = Math.max(8, L.cs * 0.12);
  const inBed = (x, y) => x > L.x - L.pad - s && x < L.x + L.bw + L.pad + s && y > L.y - L.pad - s && y < L.y + L.bh + L.pad + s * 1.6;
  const tufts = Math.round((w * h) / (s * s * 9));
  ctx.strokeStyle = COL.grassTuft;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.2, s * 0.14);
  for (let i = 0; i < tufts; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    if (inBed(x, y)) continue;
    const k = s * (0.6 + rnd() * 0.6);
    ctx.beginPath();
    for (const a of [-0.5, 0, 0.45]) {
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + a * k * 0.5, y - k * 0.5, x + a * k, y - k);
    }
    ctx.stroke();
  }
  const flowers = Math.round(tufts / 9);
  for (let i = 0; i < flowers; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    if (inBed(x, y)) continue;
    const r = s * (0.22 + rnd() * 0.12);
    ctx.fillStyle = COL.meadowFlowers[Math.floor(rnd() * COL.meadowFlowers.length)];
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * TAU;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = COL.flowerCore;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.6, 0, TAU);
    ctx.fill();
  }
}

function paintBed(ctx, L) {
  const p = L.pad;
  const x = L.x - p;
  const y = L.y - p;
  const w = L.bw + p * 2;
  const h = L.bh + p * 2;
  const r = p * 0.7;
  // shadow on the grass
  ctx.fillStyle = COL.bedShadow;
  roundRect(ctx, x + p * 0.25, y + p * 0.45, w, h, r);
  ctx.fill();
  // planks
  ctx.fillStyle = COL.wood;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  const wg = ctx.createLinearGradient(0, y, 0, y + h);
  wg.addColorStop(0, COL.woodLight);
  wg.addColorStop(0.08, COL.wood);
  wg.addColorStop(0.92, COL.wood);
  wg.addColorStop(1, COL.woodDark);
  ctx.fillStyle = wg;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, p * 0.09);
  ctx.strokeStyle = COL.woodLine;
  ctx.stroke();
  // grain lines along each side, and seams where planks meet
  const rnd = rng(3);
  ctx.lineWidth = Math.max(1, p * 0.05);
  ctx.strokeStyle = COL.woodDark;
  ctx.beginPath();
  for (const yy of [y + p * 0.33, y + p * 0.66, y + h - p * 0.33, y + h - p * 0.66]) {
    const a = x + p * (0.6 + rnd());
    const b = x + w - p * (0.6 + rnd());
    ctx.moveTo(a, yy);
    ctx.lineTo(a + (b - a) * (0.3 + rnd() * 0.2), yy);
    ctx.moveTo(a + (b - a) * 0.6, yy);
    ctx.lineTo(b, yy);
  }
  for (const xx of [x + p * 0.4, x + w - p * 0.4]) {
    const a = y + p * (0.9 + rnd());
    const b = y + h - p * (0.9 + rnd());
    ctx.moveTo(xx, a);
    ctx.lineTo(xx, a + (b - a) * 0.45);
    ctx.moveTo(xx, a + (b - a) * 0.6);
    ctx.lineTo(xx, b);
  }
  ctx.stroke();
  ctx.lineWidth = Math.max(1.5, p * 0.08);
  ctx.strokeStyle = COL.woodLine;
  ctx.beginPath();
  const midX = x + w * (0.45 + rnd() * 0.1);
  const midY = y + h * (0.45 + rnd() * 0.1);
  ctx.moveTo(midX, y);
  ctx.lineTo(midX, y + p);
  ctx.moveTo(midX + w * 0.07, y + h - p);
  ctx.lineTo(midX + w * 0.07, y + h);
  ctx.moveTo(x, midY);
  ctx.lineTo(x + p, midY);
  ctx.moveTo(x + w - p, midY - h * 0.06);
  ctx.lineTo(x + w, midY - h * 0.06);
  ctx.stroke();
  // nails in the corners
  ctx.fillStyle = COL.nail;
  for (const [nx, ny] of [
    [x + p * 0.5, y + p * 0.5],
    [x + w - p * 0.5, y + p * 0.5],
    [x + p * 0.5, y + h - p * 0.5],
    [x + w - p * 0.5, y + h - p * 0.5],
  ]) {
    ctx.beginPath();
    ctx.arc(nx, ny, Math.max(1.5, p * 0.11), 0, TAU);
    ctx.fill();
  }
  // soil inside the bed
  ctx.fillStyle = COL.woodDark;
  ctx.fillRect(L.x - 2, L.y - 2, L.bw + 4, L.bh + 4);
  for (let i = 0; i < L.cols * L.rows; i++) paintCell(ctx, L, i, rnd);
}

function paintCell(ctx, L, i, rnd) {
  const cs = L.cs;
  const c = i % L.cols;
  const r = Math.floor(i / L.cols);
  const g = Math.max(1, cs * 0.03);
  const x = L.x + c * cs + g;
  const y = L.y + r * cs + g;
  const s = cs - g * 2;
  ctx.fillStyle = (c + r) % 2 ? COL.soilAlt : COL.soil;
  roundRect(ctx, x, y, s, s, cs * 0.12);
  ctx.fill();
  const lg = ctx.createLinearGradient(0, y, 0, y + s);
  lg.addColorStop(0, COL.soilLight);
  lg.addColorStop(0.5, 'rgba(0,0,0,0)');
  ctx.fillStyle = lg;
  ctx.fill();
  // furrows
  ctx.strokeStyle = COL.soilFurrow;
  ctx.lineWidth = Math.max(1, cs * 0.025);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let k = 0; k < 3; k++) {
    const fy = y + s * (0.25 + k * 0.25) + (rnd() - 0.5) * s * 0.05;
    const fx = x + s * (0.12 + rnd() * 0.1);
    const fw = s * (0.5 + rnd() * 0.2);
    ctx.moveTo(fx, fy);
    ctx.quadraticCurveTo(fx + fw / 2, fy + s * 0.04, fx + fw, fy);
  }
  ctx.stroke();
  ctx.fillStyle = COL.soilPebble;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.ellipse(x + s * (0.1 + rnd() * 0.8), y + s * (0.1 + rnd() * 0.8), s * 0.025, s * 0.018, rnd() * 3, 0, TAU);
    ctx.fill();
  }
}

// ---------- highlights ----------
/** kind: 'hint' (same plant as the one being dragged), 'merge' (drop here merges), 'target' (drop here moves/swaps). */
export function drawCellMark(ctx, L, i, kind, t) {
  const cs = L.cs;
  const x = L.x + (i % L.cols) * cs;
  const y = L.y + Math.floor(i / L.cols) * cs;
  const g = cs * 0.06;
  roundRect(ctx, x + g, y + g, cs - g * 2, cs - g * 2, cs * 0.12);
  if (kind === 'target') {
    ctx.fillStyle = COL.target;
    ctx.fill();
    return;
  }
  const pulse = kind === 'merge' ? 1 : 0.55 + 0.45 * Math.sin(t * 6);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = COL.hint;
  ctx.fill();
  ctx.lineWidth = Math.max(2, cs * (kind === 'merge' ? 0.05 : 0.03));
  ctx.strokeStyle = COL.hintLine;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// ---------- HUD (step 1: plain text, real screens come in step 4) ----------
export function drawText(ctx, text, x, y, size, align = 'left', soft = false) {
  ctx.font = `800 ${Math.round(size)}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size * 0.25);
  ctx.strokeStyle = COL.textGlow;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = soft ? COL.textSoft : COL.text;
  ctx.fillText(text, x, y);
}
