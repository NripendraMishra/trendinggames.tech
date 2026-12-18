// The merge chain, drawn in code: 1 seed → 2 sprout → 3 vine → 4 blossom → 5 pumpkin → 6 prize pumpkin,
// plus 7 weed and 8 rock (see sim.js).
// Every item is drawn around (0, 0) in a cell of size s; drawItem moves, scales and lifts it.
import { COL, HORROR } from './theme.js';
import * as Night from './horror.js';

const TAU = Math.PI * 2;

// ground shadow per tier: [y, rx, ry] as parts of the cell size
// how big each tier is drawn (small plants are scaled up so they read well in the cell)
const SIZE = [0, 1.32, 1.3, 1.14, 1.1, 1.16, 1.02, 1.15, 1.1];
const SHADOW = [null, [0.17, 0.2, 0.07], [0.22, 0.24, 0.07], [0.27, 0.28, 0.08], [0.27, 0.29, 0.08], [0.27, 0.27, 0.08], [0.33, 0.34, 0.09], [0.22, 0.25, 0.07], [0.2, 0.33, 0.09]];

/**
 * Draw tier `tier` centred at (x, y) in a cell of size s.
 * t = time in seconds, phase = per-item offset for the sway, k = scale (pop), lift = how far it is raised (drag).
 */
export function drawItem(ctx, tier, x, y, s, t = 0, phase = 0, k = 1, lift = 0) {
  if (!tier) return;
  s *= SIZE[tier];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  const [sy, rx, ry] = SHADOW[tier];
  const fade = 1 / (1 + lift / (s * 0.12));
  ctx.fillStyle = COL.itemShadow;
  ctx.globalAlpha = fade;
  ctx.beginPath();
  ctx.ellipse(0, s * sy, s * rx * (0.8 + 0.2 * fade), s * ry * (0.8 + 0.2 * fade), 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.translate(0, -lift);
  const sway = Math.sin(t * 2.1 + phase) * 0.06;
  DRAW[tier](ctx, s, sway, t, phase);
  ctx.restore();
}

const DRAW = [null, seeds, sprout, vine, blossom, pumpkinPlant, prizePumpkin, weed, rock];

// ---------- tier 1: a pair of pumpkin seeds ----------
function seeds(ctx, s) {
  seed(ctx, -s * 0.1, s * 0.04, s * 0.27, s * 0.17, -0.55);
  seed(ctx, s * 0.05, -s * 0.01, s * 0.36, s * 0.22, 0.35);
}

function seed(ctx, x, y, len, wid, ang) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, -len / 2);
  ctx.bezierCurveTo(wid * 0.7, -len * 0.32, wid * 0.65, len * 0.45, 0, len / 2);
  ctx.bezierCurveTo(-wid * 0.65, len * 0.45, -wid * 0.7, -len * 0.32, 0, -len / 2);
  ctx.closePath();
  ctx.fillStyle = COL.seed;
  ctx.fill();
  ctx.lineWidth = Math.max(1, len * 0.06);
  ctx.strokeStyle = COL.seedLine;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, len * 0.07, wid * 0.3, len * 0.33, 0, 0, TAU);
  ctx.lineWidth = Math.max(1, len * 0.04);
  ctx.strokeStyle = COL.seedRim;
  ctx.stroke();
  ctx.fillStyle = COL.shine;
  ctx.beginPath();
  ctx.ellipse(-wid * 0.18, -len * 0.05, wid * 0.08, len * 0.16, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ---------- shared plant parts ----------
function mound(ctx, y, rx, ry) {
  ctx.fillStyle = COL.mound;
  ctx.beginPath();
  ctx.ellipse(0, y, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COL.moundLight;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.15, y - ry * 0.35, rx * 0.6, ry * 0.45, 0, 0, TAU);
  ctx.fill();
}

function stem(ctx, x0, y0, x1, y1, bend, w) {
  ctx.strokeStyle = COL.stem;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2, x1, y1);
  ctx.stroke();
}

/** A pointed leaf from its base (x, y), pointing along `ang`. */
function leaf(ctx, x, y, len, wid, ang) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
  ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
  ctx.fillStyle = COL.leaf;
  ctx.fill();
  ctx.lineWidth = Math.max(1, len * 0.06);
  ctx.strokeStyle = COL.leafLine;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(len * 0.08, 0);
  ctx.lineTo(len * 0.8, 0);
  ctx.strokeStyle = COL.leafDark;
  ctx.stroke();
  ctx.restore();
}

/** A five-lobed pumpkin leaf centred at (x, y), its tip pointing along `ang`. */
function lobedLeaf(ctx, x, y, R, ang) {
  // round ends on the tiny veins often crash Chrome's graphics process (seen in Chrome 159)
  ctx.lineCap = 'butt';
  ctx.beginPath();
  const n = 60;
  for (let i = 0; i <= n; i++) {
    const a = ang + (i / n) * TAU;
    const rr = R * (0.8 + 0.2 * Math.cos(5 * (a - ang))) * (1 - 0.18 * Math.max(0, Math.cos(a - ang - Math.PI)) ** 6);
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = COL.leaf;
  ctx.fill();
  ctx.lineWidth = Math.max(1, R * 0.08);
  ctx.strokeStyle = COL.leafLine;
  ctx.stroke();
  // veins from the base to the lobe tips
  const bx = x - Math.cos(ang) * R * 0.45;
  const by = y - Math.sin(ang) * R * 0.45;
  ctx.beginPath();
  for (let k = -2; k <= 2; k++) {
    const a = ang + k * (TAU / 5) * 0.8;
    ctx.moveTo(bx, by);
    ctx.lineTo(x + Math.cos(a) * R * 0.7, y + Math.sin(a) * R * 0.7);
  }
  ctx.lineWidth = Math.max(1, R * 0.06);
  ctx.strokeStyle = COL.leafDark;
  ctx.stroke();
}

function tendril(ctx, x, y, r, dir) {
  ctx.beginPath();
  for (let i = 0; i <= 30; i++) {
    const a = (i / 30) * TAU * 1.4;
    const rr = r * (1 - i / 36);
    const px = x + dir * Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.strokeStyle = COL.stem;
  ctx.lineWidth = Math.max(1, r * 0.22);
  ctx.lineCap = 'round';
  ctx.stroke();
}

// ---------- tier 2: sprout ----------
function sprout(ctx, s, sway) {
  const gy = s * 0.2;
  mound(ctx, gy, s * 0.21, s * 0.075);
  ctx.save();
  ctx.translate(0, gy - s * 0.02);
  ctx.rotate(sway);
  stem(ctx, 0, 0, s * 0.01, -s * 0.22, s * 0.04, s * 0.045);
  leaf(ctx, 0, -s * 0.21, s * 0.21, s * 0.085, -Math.PI * 0.9);
  leaf(ctx, s * 0.01, -s * 0.22, s * 0.21, s * 0.085, -Math.PI * 0.1);
  leaf(ctx, s * 0.005, -s * 0.22, s * 0.09, s * 0.04, -Math.PI * 0.5);
  ctx.restore();
}

// ---------- tier 3: vine ----------
function vineBody(ctx, s, sway) {
  const gy = s * 0.25;
  mound(ctx, gy, s * 0.26, s * 0.085);
  ctx.save();
  ctx.translate(0, gy - s * 0.02);
  ctx.rotate(sway * 0.7);
  stem(ctx, 0, 0, -s * 0.13, -s * 0.13, -s * 0.03, s * 0.04);
  stem(ctx, 0, 0, s * 0.15, -s * 0.2, s * 0.02, s * 0.04);
  stem(ctx, 0, 0, s * 0.01, -s * 0.34, s * 0.05, s * 0.045);
  tendril(ctx, s * 0.2, -s * 0.03, s * 0.06, 1);
  tendril(ctx, -s * 0.22, -s * 0.02, s * 0.05, -1);
  lobedLeaf(ctx, -s * 0.15, -s * 0.15, s * 0.13, -Math.PI * 0.8);
  lobedLeaf(ctx, s * 0.17, -s * 0.22, s * 0.125, -Math.PI * 0.22);
  lobedLeaf(ctx, s * 0.01, -s * 0.36, s * 0.135, -Math.PI * 0.5);
  ctx.restore();
}

function vine(ctx, s, sway) {
  vineBody(ctx, s, sway);
}

// ---------- tier 4: blossom ----------
function blossom(ctx, s, sway, t, phase) {
  vineBody(ctx, s, sway);
  ctx.save();
  ctx.translate(0, s * 0.23);
  ctx.rotate(sway * 0.7);
  const fx = s * 0.02;
  const fy = -s * 0.42;
  const r = s * 0.15 * (1 + 0.03 * Math.sin(t * 3 + phase));
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * TAU - Math.PI / 2;
    ctx.save();
    ctx.translate(fx + Math.cos(a) * r * 0.55, fy + Math.sin(a) * r * 0.55);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.58, r * 0.42, 0, 0, TAU);
    ctx.fillStyle = COL.flower;
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.strokeStyle = COL.flowerDark;
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = COL.flowerDark;
  ctx.beginPath();
  ctx.arc(fx, fy, r * 0.36, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COL.flowerCore;
  ctx.beginPath();
  ctx.arc(fx, fy, r * 0.22, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ---------- tiers 5 and 6: pumpkins ----------
function pumpkin(ctx, x, y, r, body, light, dark) {
  const h = r * 0.8;
  const g = ctx.createRadialGradient(x - r * 0.3, y - h * 0.35, r * 0.1, x, y, r * 1.05);
  g.addColorStop(0, light);
  g.addColorStop(0.55, body);
  g.addColorStop(1, dark);
  ctx.beginPath();
  ctx.ellipse(x, y, r, h, 0, 0, TAU);
  ctx.fillStyle = g;
  ctx.fill();
  // ribs
  ctx.strokeStyle = dark;
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.beginPath();
  for (const d of [-0.62, -0.25, 0.25, 0.62]) {
    ctx.moveTo(x + d * r * 0.35, y - h * 0.93);
    ctx.quadraticCurveTo(x + d * r * 1.22, y, x + d * r * 0.35, y + h * 0.95);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x, y, r, h, 0, 0, TAU);
  ctx.lineWidth = Math.max(1, r * 0.06);
  ctx.strokeStyle = COL.pumpkinLine;
  ctx.stroke();
  // stem
  ctx.beginPath();
  ctx.moveTo(x - r * 0.1, y - h * 0.82);
  ctx.quadraticCurveTo(x - r * 0.1, y - h - r * 0.16, x + r * 0.05, y - h - r * 0.28);
  ctx.lineTo(x + r * 0.17, y - h - r * 0.2);
  ctx.quadraticCurveTo(x + r * 0.07, y - h - r * 0.08, x + r * 0.09, y - h * 0.82);
  ctx.closePath();
  ctx.fillStyle = COL.pumpkinStem;
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.strokeStyle = COL.pumpkinStemLine;
  ctx.stroke();
  // shine
  ctx.save();
  ctx.translate(x - r * 0.45, y - h * 0.3);
  ctx.rotate(0.35);
  ctx.fillStyle = COL.shine;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.1, h * 0.26, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function pumpkinPlant(ctx, s, sway, t, phase) {
  ctx.save();
  ctx.rotate(sway * 0.3);
  stem(ctx, -s * 0.02, s * 0.0, -s * 0.24, -s * 0.18, -s * 0.04, s * 0.035);
  tendril(ctx, -s * 0.3, -s * 0.2, s * 0.05, -1);
  lobedLeaf(ctx, -s * 0.2, -s * 0.15, s * 0.12, -Math.PI * 0.75);
  ctx.restore();
  pumpkin(ctx, 0, s * 0.09, s * 0.25, COL.pumpkin, COL.pumpkinLight, COL.pumpkinDark);
  if (HORROR) Night.face(ctx, 0, s * 0.09, s * 0.25, t, phase, false);
}

function prizePumpkin(ctx, s, sway, t, phase) {
  ctx.save();
  ctx.rotate(sway * 0.25);
  stem(ctx, 0, 0, -s * 0.33, -s * 0.24, -s * 0.05, s * 0.04);
  lobedLeaf(ctx, -s * 0.3, -s * 0.2, s * 0.13, -Math.PI * 0.8);
  ctx.restore();
  pumpkin(ctx, 0, s * 0.07, s * 0.34, COL.prize, COL.prizeLight, COL.prizeDark);
  if (HORROR) return Night.face(ctx, 0, s * 0.07, s * 0.34, t, phase, true);
  rosette(ctx, s * 0.24, s * 0.22, s * 0.1);
  // twinkles
  for (let i = 0; i < 2; i++) {
    const tw = Math.max(0, Math.sin(t * 2.4 + phase + i * 2.3));
    if (tw > 0.05) sparkle(ctx, (i ? -0.27 : 0.2) * s, (i ? 0.02 : -0.3) * s, s * 0.06 * tw);
  }
}

function rosette(ctx, x, y, r) {
  ctx.fillStyle = COL.ribbonDark;
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + d * r * 0.2, y);
    ctx.lineTo(x + d * r * 0.75, y + r * 1.5);
    ctx.lineTo(x + d * r * 0.4, y + r * 1.3);
    ctx.lineTo(x + d * r * 0.25, y + r * 1.6);
    ctx.lineTo(x - d * r * 0.15, y + r * 0.3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const rr = i % 2 ? r * 0.84 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = COL.ribbon;
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.strokeStyle = COL.ribbonDark;
  ctx.stroke();
  ctx.fillStyle = COL.ribbonCore;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

function sparkle(ctx, x, y, r) {
  ctx.fillStyle = COL.sparkle;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

// ---------- 7: weed ----------
function jaggedLeaf(ctx, x, y, len, wid, ang) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const n = 8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    ctx.lineTo(len * u, -wid * Math.sin(Math.PI * u) * (i % 2 ? 1 : 0.5));
  }
  for (let i = n - 1; i >= 1; i--) {
    const u = i / n;
    ctx.lineTo(len * u, wid * Math.sin(Math.PI * u) * (i % 2 ? 1 : 0.5));
  }
  ctx.closePath();
  ctx.fillStyle = COL.weed;
  ctx.fill();
  ctx.lineWidth = Math.max(1, len * 0.05);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = COL.weedLine;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(len * 0.05, 0);
  ctx.lineTo(len * 0.85, 0);
  ctx.strokeStyle = COL.weedDark;
  ctx.stroke();
  ctx.restore();
}

function weed(ctx, s, sway) {
  const gy = s * 0.2;
  ctx.fillStyle = COL.mound;
  ctx.beginPath();
  ctx.ellipse(0, gy, s * 0.2, s * 0.06, 0, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.translate(0, gy - s * 0.01);
  ctx.rotate(sway * 1.3);
  for (const [a, l] of [
    [-0.95, 0.24],
    [-0.05, 0.24],
    [-0.75, 0.3],
    [-0.25, 0.3],
    [-0.52, 0.27],
  ])
    jaggedLeaf(ctx, 0, 0, s * l, s * 0.07, Math.PI * a);
  // thistle head on a thin stalk
  ctx.strokeStyle = COL.weedDark;
  ctx.lineWidth = Math.max(1, s * 0.025);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(s * 0.06, -s * 0.2, s * 0.03, -s * 0.38);
  ctx.stroke();
  ctx.fillStyle = COL.weed;
  ctx.beginPath();
  ctx.ellipse(s * 0.03, -s * 0.37, s * 0.045, s * 0.05, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = COL.weedLine;
  ctx.stroke();
  ctx.strokeStyle = COL.thistle;
  ctx.lineWidth = Math.max(1, s * 0.018);
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * (0.15 + (0.7 * i) / 8);
    ctx.moveTo(s * 0.03, -s * 0.4);
    ctx.lineTo(s * 0.03 + Math.cos(a) * s * 0.075, -s * 0.4 + Math.sin(a) * s * 0.075);
  }
  ctx.stroke();
  ctx.restore();
}

// ---------- 8: rock ----------
const ROCK_R = [1, 0.86, 0.95, 0.8, 0.9, 1.04, 0.92, 0.84, 0.97];

function rock(ctx, s) {
  if (HORROR) return Night.grave(ctx, s);
  const rx = s * 0.33;
  const ry = s * 0.24;
  const cy = s * 0.04;
  ctx.beginPath();
  ROCK_R.forEach((k, i) => {
    const a = (i / ROCK_R.length) * TAU;
    const px = Math.cos(a) * rx * k;
    const py = cy + Math.sin(a) * ry * k * (Math.sin(a) > 0 ? 0.7 : 1);
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  });
  ctx.closePath();
  const g = ctx.createLinearGradient(-rx, cy - ry, rx * 0.5, cy + ry);
  g.addColorStop(0, COL.rockLight);
  g.addColorStop(0.55, COL.rock);
  g.addColorStop(1, COL.rockDark);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = Math.max(1, s * 0.022);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = COL.rockLine;
  ctx.stroke();
  // crack and moss
  ctx.beginPath();
  ctx.moveTo(rx * 0.15, cy - ry * 0.8);
  ctx.lineTo(rx * 0.05, cy - ry * 0.35);
  ctx.lineTo(rx * 0.25, cy - ry * 0.05);
  ctx.lineWidth = Math.max(1, s * 0.015);
  ctx.stroke();
  ctx.fillStyle = COL.moss;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.45, cy - ry * 0.55, rx * 0.22, ry * 0.16, -0.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COL.shine;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.2, cy - ry * 0.55, rx * 0.12, ry * 0.08, -0.3, 0, TAU);
  ctx.fill();
}
