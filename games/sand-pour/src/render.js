// Drawing. Everything is code-drawn (no image files), in CSS pixels. A "spot" is where a bottle stands:
// { x, y } = top left of its inside, w × h = the inside (GW × GH grains of cs px), standing on a shelf.
import { COL, HORROR } from './theme.js';
import * as Night from './horror.js';
import { GW, GH, shadeRgb } from './sand.js';

const MAX_CS = 9; // px per grain: small levels don't blow up on big screens
const POUR_ROOM = 0.75; // share of a bottle's height kept free above the top row

/** Bottle spots for n bottles in the area { x, y, w, h }, plus the shelves under them. */
export function layout(area, n) {
  // each row: a bottle with its rim and shelf plus room to lift it (GH + 11 grains); above the top row, room
  // for a bottle pouring from high up (POUR_ROOM of a bottle). 1, 2 or 3 rows, whichever gives the biggest grains.
  const rowCells = GH + 11;
  const fit = (rows) => {
    const per = Math.ceil(n / rows);
    const csH = area.h / (rows * rowCells + GH * POUR_ROOM);
    const csW = area.w / (per * GW * 1.8);
    return Math.max(2, Math.floor(Math.min(MAX_CS, csH, csW)));
  };
  let rows = 1;
  for (const r of [2, 3]) if (r <= n && fit(r) > fit(rows)) rows = r;
  const cs = fit(rows);
  const per = Math.ceil(n / rows);
  const rowH = cs * rowCells;
  // the whole block in the middle of the area
  const y0 = area.y + GH * POUR_ROOM * cs + (area.h - cs * (rows * rowCells + GH * POUR_ROOM)) / 2;
  const w = cs * GW;
  const h = cs * GH;
  const gap = Math.min(w * 0.85, (area.w - per * w) / per);
  const spots = [];
  const shelves = [];
  for (let r = 0; r < rows; r++) {
    const first = r * per;
    const count = Math.min(per, n - first);
    const rowW = count * w + (count - 1) * gap;
    const x0 = Math.round(area.x + area.w / 2 - rowW / 2);
    const shelfY = Math.round(y0 + rowH * (r + 1) - cs * 2.6);
    for (let c = 0; c < count; c++) spots.push({ x: Math.round(x0 + c * (w + gap)), y: shelfY - Math.round(cs * 0.8) - h, w, h, cs });
    shelves.push({ x0: x0 - gap * 0.6 - w * 0.2, x1: x0 + rowW + gap * 0.6 + w * 0.2, y: shelfY, cs });
  }
  return { spots, shelves, cs };
}

/** Is the point (CSS px) on bottle spot s (with room above it, where a picked bottle is lifted to)? */
export function hitSpot(s, x, y) {
  const pad = s.cs * 2;
  return x >= s.x - pad && x <= s.x + s.w + pad && y >= s.y - s.w * 0.6 - s.cs * 2 && y <= s.y + s.h + s.cs * 2;
}

// ---------- backdrop ----------
export function drawBackdrop(ctx, w, h, shelves) {
  if (HORROR) return Night.backdrop(ctx, w, h, shelves);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, COL.wallTop);
  g.addColorStop(1, COL.wallBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const l = ctx.createRadialGradient(w * 0.5, h * 0.18, 0, w * 0.5, h * 0.18, Math.max(w, h) * 0.6);
  l.addColorStop(0, COL.wallLight);
  l.addColorStop(1, COL.wallLightEnd);
  ctx.fillStyle = l;
  ctx.fillRect(0, 0, w, h);
  for (const s of shelves) drawShelf(ctx, s);
}

function drawShelf(ctx, s) {
  const { x0, x1, y, cs } = s;
  const top = cs * 1.1;
  const front = cs * 1.6;
  ctx.fillStyle = COL.shelfShadow;
  ctx.fillRect(x0 + cs, y + top + front, x1 - x0 - cs * 2, cs * 1.4);
  ctx.fillStyle = COL.shelfTop;
  ctx.fillRect(x0, y, x1 - x0, top);
  ctx.fillStyle = COL.shelf;
  ctx.fillRect(x0, y + top, x1 - x0, front);
  ctx.fillStyle = COL.shelfDark;
  ctx.fillRect(x0, y + top + front - cs * 0.35, x1 - x0, cs * 0.35);
  ctx.fillRect(x0, y + top - cs * 0.2, x1 - x0, cs * 0.2);
}

// ---------- bottles ----------
/** The inside outline: straight sides, rounded bottom, open (closed straight across) at the top. */
function insidePath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y + h - r);
  ctx.arcTo(x, y + h, x + r, y + h, r);
  ctx.lineTo(x + w - r, y + h);
  ctx.arcTo(x + w, y + h, x + w, y + h - r, r);
  ctx.lineTo(x + w, y);
  ctx.closePath();
}

/** Shadow on the shelf; smaller and fainter while the bottle is lifted. */
export function drawBottleShadow(ctx, s, pose) {
  const k = Math.max(0.25, 1 - pose.lift / (s.h * 0.5));
  ctx.fillStyle = COL.bottleShadow;
  ctx.globalAlpha = k;
  ctx.beginPath();
  ctx.ellipse(s.x + s.w / 2 + pose.dx, s.y + s.h + s.cs * 1.1, s.w * 0.62 * k, s.cs * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** cork = 0..1: how far the cork of a finished bottle has popped in (0 = none). */
export function drawBottle(ctx, s, pose, tube, cork = 0) {
  const { w, h, cs } = s;
  const rim = cs * 1.3;
  const wall = cs * 0.7;
  const r = cs * 3.2;
  ctx.save();
  ctx.translate(s.x + w / 2 + pose.dx, s.y + h - pose.lift);
  ctx.rotate(pose.lean);
  ctx.translate(-w / 2, -h);
  // glass behind the sand
  insidePath(ctx, -wall, -rim, w + wall * 2, h + rim + wall, r + wall);
  ctx.fillStyle = COL.glassBack;
  ctx.fill();
  // settled sand, one pixel per grain, kept inside the rounded bottom
  ctx.save();
  insidePath(ctx, 0, -rim, w, h + rim, r);
  ctx.clip();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tube.cv, 0, 0, w, h);
  ctx.restore();
  // grains still falling inside
  for (const p of tube.free) {
    const c = shadeCss(p.c, p.s);
    ctx.fillStyle = c;
    ctx.fillRect(p.x * cs, p.y * cs, cs, cs);
  }
  // glass in front: outline, a thin inner line and a shine down the left side
  insidePath(ctx, -wall, -rim, w + wall * 2, h + rim + wall, r + wall);
  ctx.strokeStyle = COL.glassLine;
  ctx.lineWidth = Math.max(1.5, cs * 0.35);
  ctx.stroke();
  insidePath(ctx, -wall * 0.35, -rim, w + wall * 0.7, h + rim + wall * 0.35, r + wall * 0.35);
  ctx.strokeStyle = COL.glassInner;
  ctx.lineWidth = Math.max(1, cs * 0.18);
  ctx.stroke();
  ctx.fillStyle = COL.glassShine;
  roundRect(ctx, cs * 0.6, cs * 1.2, cs * 1.1, h - r - cs * 2.2, cs * 0.55);
  ctx.fill();
  ctx.fillRect(w - cs * 1.4, cs * 2, cs * 0.45, h * 0.35);
  if (HORROR) Night.grime(ctx, s);
  if (cork > 0) drawCork(ctx, w, cs, rim, cork);
  // rim
  roundRect(ctx, -wall - cs * 0.45, -rim - cs * 0.5, w + wall * 2 + cs * 0.9, cs * 1.2, cs * 0.6);
  ctx.fillStyle = COL.rim;
  ctx.fill();
  ctx.strokeStyle = COL.rimLine;
  ctx.lineWidth = Math.max(1, cs * 0.25);
  ctx.stroke();
  if (HORROR && cork > 0) Night.waxDrips(ctx, s, rim, cork);
  ctx.restore();
}

const easeOutBack = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

/** A cork plugged into the mouth (bottle frame); it drops in and squashes a little as k goes 0 → 1. */
function drawCork(ctx, w, cs, rim, k) {
  const e = easeOutBack(Math.min(1, k));
  ctx.save();
  ctx.globalAlpha = Math.min(1, k * 3);
  ctx.translate(w / 2, -rim + (1 - e) * -cs * 7);
  const sq = 1 + Math.max(0, e - 1) * 1.5; // squash on the overshoot
  ctx.scale(sq, 1 / sq);
  const top = -cs * 2.5;
  const bot = cs * 1.4;
  const tw = w * 0.47;
  const bw = w * 0.39;
  ctx.beginPath();
  ctx.moveTo(-tw, top + cs * 0.5);
  ctx.quadraticCurveTo(-tw, top, -tw + cs * 0.5, top);
  ctx.lineTo(tw - cs * 0.5, top);
  ctx.quadraticCurveTo(tw, top, tw, top + cs * 0.5);
  ctx.lineTo(bw, bot);
  ctx.lineTo(-bw, bot);
  ctx.closePath();
  ctx.fillStyle = COL.cork;
  ctx.fill();
  ctx.strokeStyle = COL.corkLine;
  ctx.lineWidth = Math.max(1, cs * 0.25);
  ctx.stroke();
  ctx.fillStyle = COL.corkTop;
  roundRect(ctx, -tw + cs * 0.4, top + cs * 0.3, tw * 2 - cs * 0.8, cs * 0.7, cs * 0.35);
  ctx.fill();
  // cork pores
  ctx.fillStyle = COL.corkLine;
  ctx.globalAlpha *= 0.45;
  for (const [px, py] of [[-0.55, 0.45], [0.2, 0.3], [0.6, 0.62], [-0.15, 0.75], [0.35, 0.9]]) ctx.fillRect(px * tw, top + (bot - top) * py, cs * 0.4, cs * 0.4);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

const shadeCss = (c, s) => {
  const [r, g, b] = shadeRgb(c, s);
  return `rgb(${r},${g},${b})`;
};
