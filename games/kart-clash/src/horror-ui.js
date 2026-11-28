// Horror-only screens: the name in cracked bone letters on a torn, blood-stained chequered flag with "HORROR" scrawled
// in dripping blood after it; card titles that burst in in blood ("LOST") or glow pale like a ghost ("YOU SURVIVED",
// "Paused"); cobwebs and a dangling spider in the corners of the menus; arena tiles with webs, scratches and, when
// locked, chains. Called from ui.js through one-line `if (HORROR) ...` hooks, so the normal game never runs any of
// this. Sizes are CSS pixels.

import { COL } from './theme.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';
const TAU = Math.PI * 2;
const now = () => performance.now() / 1000;
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeOut = (k) => 1 - (1 - k) ** 3;

// ---------- blood ----------
/** One drip hanging from (x, y): a thin run with a round drop at its end. */
function drip(ctx, x, y, wd, len) {
  if (len <= 0) return;
  ctx.beginPath();
  ctx.moveTo(x - wd * 1.4, y);
  ctx.quadraticCurveTo(x - wd * 0.5, y + wd, x - wd * 0.5, y + Math.min(len, wd * 2));
  ctx.lineTo(x - wd * 0.5, y + len);
  ctx.arc(x, y + len, wd * 0.9, Math.PI, 0, true);
  ctx.lineTo(x + wd * 0.5, y + Math.min(len, wd * 2));
  ctx.quadraticCurveTo(x + wd * 0.5, y + wd, x + wd * 1.4, y);
  ctx.closePath();
  ctx.fill();
}

/** Drips under the letters of `text` (centred at 0). grow 0..1; `since` seconds for drops falling off the ends. */
function textDrips(ctx, text, ts, seed, grow, maxLen, since) {
  const W = ctx.measureText(text).width;
  let x = -W / 2;
  for (let i = 0; i < text.length; i++) {
    const cw = ctx.measureText(text[i]).width;
    if (text[i] !== ' ' && hash(i * 7.3 + seed) > 0.35) {
      const dx = x + cw * (0.3 + hash(i + seed * 3) * 0.4);
      const wd = ts * (0.035 + hash(i + 9 + seed) * 0.03);
      const full = ts * maxLen * (0.35 + hash(i + 17 + seed) * 0.65);
      const delay = hash(i + 23 + seed) * 0.5;
      const len = full * easeOut(clamp01((grow - delay) / (1 - delay + 1e-6)));
      const y0 = ts * 0.3;
      drip(ctx, dx, y0, wd, len);
      if (since != null && grow >= 1) {
        const period = 1.8 + hash(i + 31 + seed) * 2.2;
        const k = (since + hash(i + 41) * period) % period;
        const fall = 0.5 * 900 * k * k * (ts / 100);
        if (k < 0.7) {
          ctx.save();
          ctx.globalAlpha *= 1 - k / 0.7;
          ctx.beginPath();
          ctx.arc(dx, y0 + len + wd * 1.6 + fall, wd * 0.8, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }
    }
    x += cw;
  }
}

/** Blood-red text with a dark edge and a red glow, centred at (0, 0). */
function bloodText(ctx, text, ts) {
  const g = ctx.createLinearGradient(0, -ts * 0.4, 0, ts * 0.4);
  g.addColorStop(0, '#ff3a24');
  g.addColorStop(1, '#7a0000');
  ctx.save();
  ctx.shadowColor = 'rgba(255,0,0,0.55)';
  ctx.shadowBlur = ts * 0.35;
  ctx.fillStyle = g;
  ctx.fillText(text, 0, 0);
  ctx.restore();
  ctx.lineWidth = Math.max(3, ts * 0.08);
  ctx.strokeStyle = '#140000';
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = g;
  ctx.fillText(text, 0, 0);
}

// ---------- title ----------
/** The torn chequered flag behind the name, stained with blood, centred at (0, 0). */
function tornFlag(ctx, bw, bh) {
  const q = bh / 2;
  ctx.save();
  ctx.transform(1, 0, -0.18, 1, 0, 0);
  // ragged ends and a bite out of the bottom edge
  ctx.beginPath();
  ctx.moveTo(-bw / 2, -bh / 2);
  for (let i = 0; i <= 12; i++) ctx.lineTo(-bw / 2 + (bw * i) / 12, -bh / 2 + (hash(i + 3) - 0.5) * bh * 0.12);
  for (let j = 0; j <= 4; j++) ctx.lineTo(bw / 2 + (hash(j + 9) - 0.2) * bh * 0.35, -bh / 2 + (bh * j) / 4);
  for (let i = 12; i >= 0; i--) {
    const bite = i === 8 || i === 9 ? bh * 0.3 : 0;
    ctx.lineTo(-bw / 2 + (bw * i) / 12, bh / 2 - bite + (hash(i + 21) - 0.5) * bh * 0.12);
  }
  for (let j = 4; j >= 0; j--) ctx.lineTo(-bw / 2 - (hash(j + 15) - 0.2) * bh * 0.35, -bh / 2 + (bh * j) / 4);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i * q < bw + q; i++)
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? COL.checkA : COL.checkB;
      ctx.fillRect(-bw / 2 - q * 0.5 + i * q, -bh / 2 + j * q, q + 0.5, q + 0.5);
    }
  // dried blood soaked into it
  for (let k = 0; k < 5; k++) {
    const x = (hash(k + 40) - 0.5) * bw;
    const r = bh * (0.4 + hash(k + 41) * 0.6);
    const g = ctx.createRadialGradient(x, 0, 0, x, 0, r);
    g.addColorStop(0, 'rgba(110,8,4,0.75)');
    g.addColorStop(1, 'rgba(110,8,4,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, -bh, r * 2, bh * 2);
  }
  ctx.restore();
}

/**
 * The game's name: the words before the last one in cracked bone letters on a torn flag, the last word ("Horror")
 * scrawled in blood after them, dripping. Replaces the normal title (same place, same size).
 */
export function title(ctx, text, x, y, size, maxW) {
  const T = now();
  const cut = text.lastIndexOf(' ');
  const name = cut > 0 ? text.slice(0, cut) : text;
  const tag = (cut > 0 ? text.slice(cut + 1) : '').toUpperCase();
  ctx.save();
  ctx.font = `italic 900 ${Math.round(size)}px ${FONT}`;
  const wn = ctx.measureText(name).width;
  const ts = size * 0.55;
  ctx.font = `900 ${Math.round(ts)}px ${FONT}`;
  const wt = tag ? ctx.measureText(tag).width : 0;
  const gap = tag ? size * 0.3 : 0;
  const k = Math.min(1, maxW / (wn + gap + wt));
  ctx.translate(x, y);
  ctx.scale(k, k);
  const x0 = -(wn + gap + wt) / 2;
  const nx = x0 + wn / 2;
  // the flag, the name in bone, cracks across the letters
  ctx.save();
  ctx.translate(nx, size * 0.05);
  tornFlag(ctx, wn + size * 1.2, size * 0.5);
  ctx.restore();
  ctx.font = `italic 900 ${Math.round(size)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.save();
  const glow = 0.5 + 0.5 * Math.sin(T * 1.7) * Math.sin(T * 0.6);
  ctx.shadowColor = `rgba(180,10,0,${0.35 + 0.3 * glow})`;
  ctx.shadowBlur = size * 0.4;
  ctx.fillStyle = COL.titleShadow;
  ctx.fillText(name, nx + size * 0.04, size * 0.1);
  ctx.restore();
  ctx.strokeStyle = COL.titleLine;
  ctx.lineWidth = size * 0.16;
  ctx.strokeText(name, nx, 0);
  const g = ctx.createLinearGradient(0, -size * 0.42, 0, size * 0.42);
  g.addColorStop(0, COL.titleLight);
  g.addColorStop(0.45, COL.titleFill);
  g.addColorStop(1, COL.titleDark);
  ctx.fillStyle = g;
  ctx.fillText(name, nx, 0);
  ctx.save();
  ctx.beginPath();
  ctx.rect(nx - wn / 2 - size, -size * 0.45, wn + size * 2, size * 0.9);
  ctx.clip();
  ctx.strokeStyle = 'rgba(30,20,10,0.8)';
  ctx.lineWidth = Math.max(1, size * 0.025);
  for (let c = 0; c < 7; c++) {
    let cx = nx - wn / 2 + (c + 0.5) * (wn / 7);
    let cy = -size * 0.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 4; s++) {
      cx += (hash(c * 7 + s) - 0.5) * size * 0.16;
      cy += size * 0.14;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  ctx.restore();
  if (tag) {
    ctx.translate(x0 + wn + gap + wt / 2, size * 0.12);
    ctx.rotate(-0.1);
    ctx.font = `900 ${Math.round(ts)}px ${FONT}`;
    ctx.fillStyle = '#7a0202';
    textDrips(ctx, tag, ts, 5, 1, 0.7, T);
    bloodText(ctx, tag, ts);
  }
  ctx.restore();
}

// ---------- card titles ----------
let lostStart = 0;
let lastLost = -1;

/**
 * A card's title, centred at (x, y), size px. kind 'lost' bursts in in blood and drips; 'won' and 'pause' glow pale
 * like a ghost (green-white for a win). Replaces the normal label.
 */
export function cardTitle(ctx, kind, text, x, y, size) {
  const T = now();
  ctx.save();
  ctx.translate(x, y);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  if (kind === 'lost') {
    if (T - lastLost > 0.15) lostStart = T;
    lastLost = T;
    const t = T - lostStart;
    const ts = size * 1.25;
    ctx.font = `900 ${Math.round(ts)}px ${FONT}`;
    const pop = t < 0.18 ? 1.35 - 0.35 * easeOut(t / 0.18) : 1;
    const j = t < 0.3 ? ts * 0.03 : ts * 0.004;
    ctx.translate((Math.random() * 2 - 1) * j, (Math.random() * 2 - 1) * j);
    ctx.scale(pop, pop);
    ctx.fillStyle = '#b00c08';
    textDrips(ctx, text, ts, 1, clamp01((t - 0.15) / 1.6), 0.45, t - 1.75);
    bloodText(ctx, text, ts);
  } else {
    ctx.font = `900 ${Math.round(size)}px ${FONT}`;
    const f = 0.5 + 0.5 * Math.sin(T * 2.3) * Math.sin(T * 0.9 + 1);
    const won = kind === 'won';
    ctx.shadowColor = won ? `rgba(150,255,170,${0.45 + 0.3 * f})` : `rgba(190,210,255,${0.35 + 0.3 * f})`;
    ctx.shadowBlur = size * (0.35 + 0.25 * f);
    const g = ctx.createLinearGradient(0, -size * 0.45, 0, size * 0.45);
    g.addColorStop(0, won ? '#eafff0' : '#f2f4ff');
    g.addColorStop(1, won ? '#7fc88e' : '#8a90a8');
    ctx.fillStyle = g;
    // a faint ghost of the title drifting off it
    ctx.globalAlpha *= 0.25;
    ctx.fillText(text, Math.sin(T * 1.3) * size * 0.06, -size * 0.06 - f * size * 0.05);
    ctx.globalAlpha /= 0.25;
    ctx.fillText(text, 0, 0);
  }
  ctx.restore();
}

// ---------- menus ----------
/** A cobweb fanning out from a corner (cx, cy); dx, dy = ±1 point into the screen. */
function web(ctx, cx, cy, dx, dy, r, seed) {
  const spokes = 7;
  ctx.save();
  ctx.strokeStyle = 'rgba(220,220,230,0.22)';
  ctx.lineWidth = 1;
  const ends = [];
  for (let i = 0; i < spokes; i++) {
    const a = (i / (spokes - 1)) * (Math.PI / 2);
    const rr = r * (0.75 + hash(seed + i) * 0.35);
    const ex = cx + dx * Math.cos(a) * rr;
    const ey = cy + dy * Math.sin(a) * rr;
    ends.push([a, rr]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }
  // sagging threads between the spokes
  for (let ring = 1; ring <= 5; ring++) {
    const f = ring / 5.4;
    ctx.beginPath();
    for (let i = 0; i < spokes - 1; i++) {
      const [a0, r0] = ends[i];
      const [a1, r1] = ends[i + 1];
      const x0 = cx + dx * Math.cos(a0) * r0 * f;
      const y0 = cy + dy * Math.sin(a0) * r0 * f;
      const x1 = cx + dx * Math.cos(a1) * r1 * f;
      const y1 = cy + dy * Math.sin(a1) * r1 * f;
      const am = (a0 + a1) / 2;
      const sag = r * f * 0.82;
      if (i === 0) ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx + dx * Math.cos(am) * sag, cy + dy * Math.sin(am) * sag, x1, y1);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Cobwebs in the top corners and a spider bobbing on its thread. Behind everything else on a menu screen. */
export function webs(ctx, ui) {
  const T = now();
  const r = Math.min(ui.w, ui.h) * 0.22;
  web(ctx, 0, 0, 1, 1, r, 3);
  web(ctx, ui.w, 0, -1, 1, r * 0.85, 11);
  // the spider, hanging from the top left web
  const sx = r * 0.55;
  const sy = r * (0.9 + 0.12 * Math.sin(T * 1.1) + 0.05 * Math.sin(T * 2.9));
  const sr = Math.max(4, r * 0.045);
  ctx.save();
  ctx.strokeStyle = 'rgba(220,220,230,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx, r * 0.3);
  ctx.lineTo(sx, sy);
  ctx.stroke();
  ctx.strokeStyle = '#0a0a0c';
  ctx.lineWidth = Math.max(1.2, sr * 0.22);
  for (const d of [-1, 1])
    for (let k = 0; k < 4; k++) {
      const a = (k - 1.5) * 0.45 + Math.sin(T * 6 + k) * 0.08;
      ctx.beginPath();
      ctx.moveTo(sx, sy + sr * 0.2);
      ctx.quadraticCurveTo(sx + d * sr * 1.4, sy + a * sr * 2 - sr, sx + d * sr * 2.2, sy + a * sr * 2.6 + sr * 0.6);
      ctx.stroke();
    }
  ctx.fillStyle = '#0a0a0c';
  ctx.beginPath();
  ctx.ellipse(sx, sy + sr * 0.4, sr, sr * 1.25, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sx, sy - sr * 0.8, sr * 0.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c01010';
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sx + d * sr * 0.25, sy - sr * 0.9, Math.max(1, sr * 0.14), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Over an arena tile r ({ x, y, w, h }): a cobweb in one corner, claw scratches, and chains when it is locked. */
export function tile(ctx, r, i, open, u) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, u * 0.6);
  ctx.clip();
  const left = i % 2 === 0;
  web(ctx, left ? r.x : r.x + r.w, r.y, left ? 1 : -1, 1, Math.min(r.w, r.h) * 0.32, i * 5 + 1);
  // three claw marks
  if (hash(i + 70) > 0.4) {
    const x0 = r.x + r.w * (0.55 + hash(i + 71) * 0.3);
    const y0 = r.y + r.h * (0.1 + hash(i + 72) * 0.25);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = Math.max(1.5, u * 0.09);
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(x0 + k * u * 0.45, y0);
      ctx.quadraticCurveTo(x0 + k * u * 0.45 - u * 0.4, y0 + r.h * 0.18, x0 + k * u * 0.45 - u * 1.0, y0 + r.h * 0.3);
      ctx.stroke();
    }
  }
  if (!open) {
    // two rusty chains crossing the tile
    for (const d of [-1, 1]) {
      const n = 12;
      for (let k = 0; k <= n; k++) {
        const f = k / n;
        const x = r.x + r.w * f;
        const y = r.y + r.h * (d < 0 ? f : 1 - f) * 0.5 + r.h * 0.08;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(d < 0 ? r.h * 0.5 : -r.h * 0.5, r.w));
        ctx.strokeStyle = k % 2 ? '#3a2c22' : '#5a4434';
        ctx.lineWidth = Math.max(2, u * 0.14);
        ctx.beginPath();
        // links alternate: one seen flat (a ring), the next edge on (a bar)
        if (k % 2) {
          ctx.moveTo(-u * 0.35, 0);
          ctx.lineTo(u * 0.35, 0);
        } else ctx.ellipse(0, 0, u * 0.4, u * 0.22, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  ctx.restore();
}
