// The farm: decorations bought with coins from the levels. Each one stands on the farm and earns coins every
// hour, also while the game is closed; the coins pile up for at most IDLE_CAP_H hours and are taken with
// "Collect". The farm has no effect on the levels.
// farm = { owned: { [id]: true }, since: ms timestamp the waiting coins count from (0 = nothing owned yet) }.
import { COL, HORROR } from './theme.js';
import * as Night from './horror.js';
import { drawItem } from './items.js';
import { unit, safeOf, topY, sidePad, buttonH, drawButton, drawCoins, fill } from './ui.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';
const TAU = Math.PI * 2;
export const IDLE_CAP_H = 8;
const HOUR = 3600 * 1000;

// at: spot on the farm (x as a part of the scene width, y as a part of its height, the foot of the item);
// size: how tall it stands, as a part of the scene's size unit.
export const FARM_ITEMS = [
  { id: 'scarecrow', price: 25, rate: 2, at: [0.5, 0.8], size: 0.3 },
  { id: 'hens', price: 60, rate: 4, at: [0.74, 0.84], size: 0.1 },
  { id: 'well', price: 110, rate: 6, at: [0.27, 0.73], size: 0.21 },
  { id: 'apple', price: 180, rate: 9, at: [0.63, 0.53], size: 0.38 },
  { id: 'bees', price: 280, rate: 13, at: [0.91, 0.75], size: 0.13 },
  { id: 'barn', price: 420, rate: 18, at: [0.39, 0.5], size: 0.32 },
  { id: 'mill', price: 600, rate: 25, at: [0.86, 0.47], size: 0.5 },
  { id: 'stall', price: 850, rate: 32, at: [0.14, 0.93], size: 0.24 },
];
const HOUSE = { at: [0.15, 0.53], size: 0.3 };
const PATCH = { at: [0.5, 0.95], size: 0.17 };

// ---------- idle income (pure, no drawing) ----------
export const farmRate = (owned) => FARM_ITEMS.reduce((s, it) => s + (owned[it.id] ? it.rate : 0), 0);

/** Coins waiting on the farm right now: { coins, hours (counted, capped), full (the cap is reached) }. */
export function idleCoins(farm, now) {
  const rate = farmRate(farm.owned);
  if (!rate || !farm.since) return { coins: 0, hours: 0, full: false };
  const h = Math.max(0, (now - farm.since) / HOUR);
  const hc = Math.min(IDLE_CAP_H, h);
  return { coins: Math.floor(hc * rate), hours: hc, full: h >= IDLE_CAP_H };
}

/** Take the waiting coins: returns how many. The part of a coin not paid yet keeps counting (unless full). */
export function collectCoins(farm, now) {
  const rate = farmRate(farm.owned);
  const { coins, full } = idleCoins(farm, now);
  if (!rate || full || !farm.since || farm.since > now) farm.since = now;
  else farm.since += (coins / rate) * HOUR;
  return coins;
}

/** Buy one decoration with save.coins (the waiting coins are collected first). Returns true if it was bought. */
export function buyItem(save, id, now) {
  const it = FARM_ITEMS.find((i) => i.id === id);
  if (!it || save.farm.owned[id]) return false;
  save.coins += collectCoins(save.farm, now);
  if (save.coins < it.price) return false;
  save.coins -= it.price;
  save.farm.owned[id] = true;
  if (!save.farm.since) save.farm.since = now;
  return true;
}

// ---------- drawing the farm items (x, y = where it stands on the ground, s = how tall) ----------
function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}
function groundShadow(ctx, x, y, rx) {
  ellipse(ctx, x, y, rx, rx * 0.22, COL.bedShadow);
}
function line(ctx, color, w) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, w);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

function house(ctx, x, y, s, t) {
  const w = s * 0.95;
  const wallH = s * 0.48;
  groundShadow(ctx, x, y, w * 0.6);
  // chimney and its smoke
  ctx.fillStyle = COL.stoneDark;
  ctx.fillRect(x + w * 0.2, y - s * 0.95, s * 0.1, s * 0.25);
  for (let i = 0; i < 3; i++) {
    const u = (t * 0.25 + i / 3) % 1;
    ctx.globalAlpha = (1 - u) * 0.9;
    ellipse(ctx, x + w * 0.25 + Math.sin(u * 5 + i) * s * 0.05 + u * s * 0.12, y - s * (1.0 + u * 0.45), s * (0.05 + u * 0.06), s * (0.04 + u * 0.05), COL.smoke);
  }
  ctx.globalAlpha = 1;
  // walls
  ctx.fillStyle = COL.house;
  ctx.fillRect(x - w / 2, y - wallH, w, wallH);
  ctx.fillStyle = COL.houseDark;
  ctx.fillRect(x - w / 2, y - wallH * 0.12, w, wallH * 0.12);
  line(ctx, COL.frame, s * 0.02);
  ctx.strokeRect(x - w / 2, y - wallH, w, wallH);
  // roof
  ctx.fillStyle = COL.roof;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.6, y - wallH);
  ctx.lineTo(x, y - s * 0.88);
  ctx.lineTo(x + w * 0.6, y - wallH);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COL.roofDark;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.6, y - wallH);
  ctx.lineTo(x + w * 0.6, y - wallH);
  ctx.lineTo(x + w * 0.55, y - wallH - s * 0.05);
  ctx.lineTo(x - w * 0.55, y - wallH - s * 0.05);
  ctx.closePath();
  ctx.fill();
  line(ctx, COL.frame, s * 0.02);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.6, y - wallH);
  ctx.lineTo(x, y - s * 0.88);
  ctx.lineTo(x + w * 0.6, y - wallH);
  ctx.stroke();
  // door and windows
  ctx.fillStyle = COL.soil;
  ctx.fillRect(x - s * 0.08, y - s * 0.3, s * 0.16, s * 0.3);
  ctx.strokeRect(x - s * 0.08, y - s * 0.3, s * 0.16, s * 0.3);
  for (const dx of [-0.3, 0.3]) {
    const wx = x + dx * w - s * 0.08;
    const wy = y - s * 0.36;
    ctx.fillStyle = COL.window;
    ctx.fillRect(wx, wy, s * 0.16, s * 0.14);
    ctx.strokeRect(wx, wy, s * 0.16, s * 0.14);
    ctx.beginPath();
    ctx.moveTo(wx + s * 0.08, wy);
    ctx.lineTo(wx + s * 0.08, wy + s * 0.14);
    ctx.moveTo(wx, wy + s * 0.07);
    ctx.lineTo(wx + s * 0.16, wy + s * 0.07);
    ctx.stroke();
  }
  // round window in the gable
  ctx.fillStyle = COL.window;
  ctx.beginPath();
  ctx.arc(x, y - s * 0.64, s * 0.06, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

function patch(ctx, x, y, s, t) {
  const w = s * 2.6;
  const h = s * 0.9;
  groundShadow(ctx, x, y, w * 0.55);
  ctx.fillStyle = COL.wood;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h, w, h, s * 0.12);
  ctx.fill();
  line(ctx, COL.woodLine, s * 0.04);
  ctx.stroke();
  ctx.fillStyle = COL.soil;
  ctx.fillRect(x - w / 2 + s * 0.12, y - h + s * 0.12, w - s * 0.24, h - s * 0.24);
  const cs = s * 0.85;
  const row = [5, 4, 6, 5];
  row.forEach((tier, i) => drawItem(ctx, tier, x + (i - 1.5) * w * 0.23, y - h * 0.48, cs, t, i * 1.7, 1));
}

function scarecrow(ctx, x, y, s, t) {
  const sway = Math.sin(t * 1.3) * 0.04;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  line(ctx, COL.woodLine, s * 0.035);
  ctx.fillStyle = COL.trunk;
  ctx.fillRect(-s * 0.03, -s * 0.85, s * 0.06, s * 0.85);
  ctx.fillRect(-s * 0.36, -s * 0.66, s * 0.72, s * 0.05);
  // straw hands and feet
  ctx.strokeStyle = COL.strawDark;
  ctx.lineWidth = Math.max(1, s * 0.02);
  for (const side of [-1, 1]) {
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(side * s * 0.34, -s * 0.64);
      ctx.lineTo(side * s * 0.44, -s * 0.64 + k * s * 0.05);
      ctx.stroke();
    }
  }
  // shirt with a patch
  ctx.fillStyle = COL.shirt;
  ctx.beginPath();
  ctx.moveTo(-s * 0.34, -s * 0.69);
  ctx.lineTo(s * 0.34, -s * 0.69);
  ctx.lineTo(s * 0.34, -s * 0.6);
  ctx.lineTo(s * 0.15, -s * 0.6);
  ctx.lineTo(s * 0.18, -s * 0.33);
  ctx.lineTo(-s * 0.18, -s * 0.33);
  ctx.lineTo(-s * 0.15, -s * 0.6);
  ctx.lineTo(-s * 0.34, -s * 0.6);
  ctx.closePath();
  ctx.fill();
  line(ctx, COL.shirtDark, s * 0.02);
  ctx.stroke();
  ctx.fillStyle = COL.patchCloth;
  ctx.fillRect(s * 0.02, -s * 0.5, s * 0.1, s * 0.09);
  ctx.fillStyle = COL.straw;
  ctx.beginPath();
  ctx.moveTo(-s * 0.16, -s * 0.34);
  ctx.lineTo(-s * 0.2, -s * 0.26);
  ctx.lineTo(-s * 0.08, -s * 0.33);
  ctx.lineTo(0, -s * 0.25);
  ctx.lineTo(s * 0.08, -s * 0.33);
  ctx.lineTo(s * 0.2, -s * 0.26);
  ctx.lineTo(s * 0.16, -s * 0.34);
  ctx.closePath();
  ctx.fill();
  // sack head and hat
  ellipse(ctx, 0, -s * 0.8, s * 0.12, s * 0.12, COL.sack);
  line(ctx, COL.sackLine, s * 0.018);
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.8, s * 0.12, s * 0.12, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = COL.frame;
  ctx.beginPath();
  ctx.arc(-s * 0.045, -s * 0.81, s * 0.018, 0, TAU);
  ctx.arc(s * 0.045, -s * 0.81, s * 0.018, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.05, -s * 0.75);
  ctx.quadraticCurveTo(0, -s * 0.72, s * 0.05, -s * 0.75);
  ctx.stroke();
  ctx.fillStyle = COL.hat;
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.9, s * 0.2, s * 0.04, -0.08, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COL.hatDark;
  ctx.beginPath();
  ctx.moveTo(-s * 0.1, -s * 0.9);
  ctx.lineTo(-s * 0.08, -s * 1.0);
  ctx.lineTo(s * 0.08, -s * 1.0);
  ctx.lineTo(s * 0.1, -s * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function hen(ctx, x, y, s, t, phase, dir) {
  const peck = Math.max(0, Math.sin(t * 2.2 + phase)) ** 6; // now and then the head dips to the ground
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  groundShadow(ctx, 0, 0, s * 0.45);
  line(ctx, COL.beak, s * 0.06);
  ctx.beginPath();
  ctx.moveTo(-s * 0.06, -s * 0.2);
  ctx.lineTo(-s * 0.08, 0);
  ctx.moveTo(s * 0.08, -s * 0.2);
  ctx.lineTo(s * 0.06, 0);
  ctx.stroke();
  // tail and body
  ctx.fillStyle = COL.henShade;
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, -s * 0.45);
  ctx.lineTo(-s * 0.52, -s * 0.78);
  ctx.lineTo(-s * 0.44, -s * 0.4);
  ctx.closePath();
  ctx.fill();
  ellipse(ctx, 0, -s * 0.42, s * 0.4, s * 0.27, COL.hen);
  line(ctx, COL.henLine, s * 0.04);
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.42, s * 0.4, s * 0.27, 0, 0, TAU);
  ctx.stroke();
  // folded wing: a shaded tear shape along the side, pointing back
  ctx.fillStyle = COL.henShade;
  ctx.beginPath();
  ctx.moveTo(s * 0.16, -s * 0.5);
  ctx.quadraticCurveTo(s * 0.02, -s * 0.24, -s * 0.28, -s * 0.4);
  ctx.quadraticCurveTo(-s * 0.06, -s * 0.56, s * 0.16, -s * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // head: up, or down to the ground when pecking
  const hx = s * (0.32 + peck * 0.12);
  const hy = -s * (0.72 - peck * 0.5);
  ellipse(ctx, hx, hy, s * 0.16, s * 0.16, COL.hen);
  ctx.beginPath();
  ctx.arc(hx, hy, s * 0.16, 0, TAU);
  ctx.stroke();
  ellipse(ctx, hx - s * 0.02, hy - s * 0.17, s * 0.07, s * 0.06, COL.comb);
  ctx.fillStyle = COL.beak;
  ctx.beginPath();
  ctx.moveTo(hx + s * 0.14, hy - s * 0.04);
  ctx.lineTo(hx + s * 0.27, hy + s * 0.02);
  ctx.lineTo(hx + s * 0.13, hy + s * 0.06);
  ctx.closePath();
  ctx.fill();
  ellipse(ctx, hx + s * 0.05, hy - s * 0.03, s * 0.025, s * 0.025, COL.frame);
  ctx.restore();
}

function hens(ctx, x, y, s, t) {
  hen(ctx, x - s * 0.9, y - s * 0.15, s, t, 0, 1);
  hen(ctx, x + s * 0.85, y - s * 0.1, s, t, 2.1, -1);
  hen(ctx, x, y + s * 0.15, s * 1.05, t, 4.2, 1);
}

function well(ctx, x, y, s) {
  const w = s * 0.75;
  groundShadow(ctx, x, y, w * 0.65);
  // posts and roof
  ctx.fillStyle = COL.trunk;
  ctx.fillRect(x - w * 0.46, y - s * 0.85, s * 0.06, s * 0.6);
  ctx.fillRect(x + w * 0.46 - s * 0.06, y - s * 0.85, s * 0.06, s * 0.6);
  ctx.fillRect(x - w * 0.46, y - s * 0.7, w * 0.92, s * 0.035);
  ctx.fillStyle = COL.roof;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.62, y - s * 0.8);
  ctx.lineTo(x, y - s * 1.02);
  ctx.lineTo(x + w * 0.62, y - s * 0.8);
  ctx.closePath();
  ctx.fill();
  line(ctx, COL.roofDark, s * 0.03);
  ctx.stroke();
  // rope and bucket
  line(ctx, COL.rope, s * 0.02);
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.69);
  ctx.lineTo(x, y - s * 0.5);
  ctx.stroke();
  ctx.fillStyle = COL.wood;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.07, y - s * 0.5);
  ctx.lineTo(x + s * 0.07, y - s * 0.5);
  ctx.lineTo(x + s * 0.055, y - s * 0.4);
  ctx.lineTo(x - s * 0.055, y - s * 0.4);
  ctx.closePath();
  ctx.fill();
  // stone ring
  ctx.fillStyle = COL.stone;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - s * 0.32);
  ctx.lineTo(x - w / 2, y - s * 0.04);
  ctx.ellipse(x, y - s * 0.04, w / 2, s * 0.08, 0, Math.PI, 0, true);
  ctx.lineTo(x + w / 2, y - s * 0.32);
  ctx.closePath();
  ctx.fill();
  line(ctx, COL.stoneDark, s * 0.025);
  ctx.stroke();
  ctx.beginPath();
  for (const ry of [0.22, 0.12]) {
    ctx.moveTo(x - w / 2, y - s * ry);
    ctx.ellipse(x, y - s * ry, w / 2, s * 0.08, 0, Math.PI, 0, true);
  }
  for (const [dx, ry] of [[-0.25, 0.27], [0.1, 0.27], [-0.05, 0.17], [0.3, 0.17], [-0.3, 0.08], [0.15, 0.07]]) {
    ctx.moveTo(x + dx * w, y - s * ry);
    ctx.lineTo(x + dx * w, y - s * (ry - 0.08));
  }
  ctx.stroke();
  ellipse(ctx, x, y - s * 0.32, w / 2, s * 0.08, COL.stone);
  ellipse(ctx, x, y - s * 0.315, w * 0.4, s * 0.055, COL.water);
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.32, w / 2, s * 0.08, 0, 0, TAU);
  ctx.stroke();
}

function appleTree(ctx, x, y, s, t) {
  const sway = Math.sin(t * 0.9) * s * 0.012;
  groundShadow(ctx, x, y, s * 0.42);
  ctx.fillStyle = COL.trunk;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.06, y);
  ctx.lineTo(x - s * 0.04, y - s * 0.45);
  ctx.lineTo(x + s * 0.04, y - s * 0.45);
  ctx.lineTo(x + s * 0.07, y);
  ctx.closePath();
  ctx.fill();
  const blobs = [[0, 0.7, 0.3], [-0.2, 0.6, 0.2], [0.21, 0.6, 0.21], [-0.12, 0.84, 0.19], [0.13, 0.84, 0.2]];
  for (const [dx, dy, r] of blobs) ellipse(ctx, x + dx * s + sway, y - dy * s + s * 0.03, r * s, r * s, COL.treeLeafDark);
  for (const [dx, dy, r] of blobs) ellipse(ctx, x + dx * s + sway, y - dy * s, r * s, r * s, COL.treeLeaf);
  for (const [dx, dy, r] of blobs) ellipse(ctx, x + dx * s - r * s * 0.3 + sway, y - dy * s - r * s * 0.35, r * s * 0.45, r * s * 0.35, COL.treeLeafLight);
  for (const [dx, dy] of [[-0.18, 0.55], [0.05, 0.62], [0.22, 0.52], [-0.05, 0.82], [0.17, 0.76], [-0.25, 0.7]]) {
    ellipse(ctx, x + dx * s + sway, y - dy * s, s * 0.035, s * 0.035, COL.apple);
    ellipse(ctx, x + dx * s - s * 0.01 + sway, y - dy * s - s * 0.012, s * 0.01, s * 0.01, COL.shine);
  }
}

function skep(ctx, x, y, s) {
  const w = s * 0.85;
  ctx.fillStyle = COL.trunk;
  ctx.fillRect(x - w * 0.55, y - s * 0.14, w * 1.1, s * 0.1);
  ctx.fillStyle = COL.hive;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - s * 0.14);
  ctx.bezierCurveTo(x - w / 2, y - s * 1.05, x + w / 2, y - s * 1.05, x + w / 2, y - s * 0.14);
  ctx.closePath();
  ctx.fill();
  line(ctx, COL.hiveLine, s * 0.04);
  ctx.stroke();
  ctx.strokeStyle = COL.hiveDark;
  for (const k of [0.3, 0.48, 0.64]) {
    const hw = (w / 2) * Math.sqrt(1 - ((k - 0.14) / 0.66) ** 2) * 1.02;
    ctx.beginPath();
    ctx.moveTo(x - hw, y - s * k);
    ctx.quadraticCurveTo(x, y - s * (k - 0.06), x + hw, y - s * k);
    ctx.stroke();
  }
  ellipse(ctx, x, y - s * 0.24, s * 0.08, s * 0.06, COL.hiveLine);
}

function bees(ctx, x, y, s, t) {
  groundShadow(ctx, x, y, s * 0.9);
  skep(ctx, x - s * 0.42, y, s);
  skep(ctx, x + s * 0.45, y + s * 0.05, s * 0.9);
  for (let i = 0; i < 5; i++) {
    const a = t * (1.6 + i * 0.3) + i * 1.3;
    const bx = x + Math.cos(a) * s * (0.6 + i * 0.12);
    const by = y - s * 0.75 + Math.sin(a * 1.7) * s * 0.25;
    ellipse(ctx, bx, by - s * 0.04, s * 0.045, s * 0.03, COL.shine);
    ellipse(ctx, bx, by, s * 0.04, s * 0.03, COL.hive);
    ellipse(ctx, bx + s * 0.012, by, s * 0.012, s * 0.028, COL.bee);
  }
}

function barn(ctx, x, y, s) {
  const w = s * 1.05;
  const wallH = s * 0.55;
  groundShadow(ctx, x, y, w * 0.6);
  // gambrel roof
  ctx.fillStyle = COL.roofDark;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.56, y - wallH);
  ctx.lineTo(x - w * 0.42, y - s * 0.82);
  ctx.lineTo(x, y - s * 1.0);
  ctx.lineTo(x + w * 0.42, y - s * 0.82);
  ctx.lineTo(x + w * 0.56, y - wallH);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COL.barn;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, y);
  ctx.lineTo(x - w * 0.5, y - wallH);
  ctx.lineTo(x - w * 0.37, y - s * 0.79);
  ctx.lineTo(x, y - s * 0.94);
  ctx.lineTo(x + w * 0.37, y - s * 0.79);
  ctx.lineTo(x + w * 0.5, y - wallH);
  ctx.lineTo(x + w * 0.5, y);
  ctx.closePath();
  ctx.fill();
  // planks
  ctx.strokeStyle = COL.barnDark;
  ctx.lineWidth = Math.max(1, s * 0.012);
  ctx.beginPath();
  for (let k = 1; k < 8; k++) {
    const px = x - w * 0.5 + (k / 8) * w;
    ctx.moveTo(px, y);
    ctx.lineTo(px, y - wallH + (Math.abs(k - 4) < 3 ? -s * 0.1 : 0));
  }
  ctx.stroke();
  // white trim, big door with an X, hay loft
  line(ctx, COL.trim, s * 0.035);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, y);
  ctx.lineTo(x - w * 0.5, y - wallH);
  ctx.lineTo(x - w * 0.37, y - s * 0.79);
  ctx.lineTo(x, y - s * 0.94);
  ctx.lineTo(x + w * 0.37, y - s * 0.79);
  ctx.lineTo(x + w * 0.5, y - wallH);
  ctx.lineTo(x + w * 0.5, y);
  ctx.stroke();
  const dw = w * 0.36;
  const dh = s * 0.4;
  ctx.fillStyle = COL.barnDark;
  ctx.fillRect(x - dw / 2, y - dh, dw, dh);
  ctx.strokeRect(x - dw / 2, y - dh, dw, dh);
  ctx.beginPath();
  ctx.moveTo(x - dw / 2, y - dh);
  ctx.lineTo(x + dw / 2, y);
  ctx.moveTo(x + dw / 2, y - dh);
  ctx.lineTo(x - dw / 2, y);
  ctx.moveTo(x, y - dh);
  ctx.lineTo(x, y);
  ctx.stroke();
  ctx.fillStyle = COL.straw;
  ctx.fillRect(x - s * 0.09, y - s * 0.75, s * 0.18, s * 0.15);
  ctx.strokeRect(x - s * 0.09, y - s * 0.75, s * 0.18, s * 0.15);
  ctx.fillStyle = COL.strawDark;
  ctx.fillRect(x - s * 0.09, y - s * 0.66, s * 0.18, s * 0.06);
}

function windmill(ctx, x, y, s, t) {
  const hubY = y - s * 0.66;
  groundShadow(ctx, x, y, s * 0.22);
  ctx.fillStyle = COL.millBody;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.15, y);
  ctx.lineTo(x - s * 0.09, hubY + s * 0.04);
  ctx.lineTo(x + s * 0.09, hubY + s * 0.04);
  ctx.lineTo(x + s * 0.15, y);
  ctx.closePath();
  ctx.fill();
  line(ctx, COL.woodLine, s * 0.015);
  ctx.stroke();
  ctx.fillStyle = COL.roof;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.12, hubY + s * 0.05);
  ctx.quadraticCurveTo(x, hubY - s * 0.14, x + s * 0.12, hubY + s * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COL.soil;
  ctx.beginPath();
  ctx.roundRect(x - s * 0.04, y - s * 0.14, s * 0.08, s * 0.14, [s * 0.04, s * 0.04, 0, 0]);
  ctx.fill();
  ctx.fillStyle = COL.window;
  ctx.fillRect(x - s * 0.03, y - s * 0.42, s * 0.06, s * 0.07);
  // four sails turning
  const a0 = t * 0.9;
  for (let k = 0; k < 4; k++) {
    const a = a0 + (k * TAU) / 4;
    ctx.save();
    ctx.translate(x, hubY);
    ctx.rotate(a);
    ctx.fillStyle = COL.trunk;
    ctx.fillRect(-s * 0.012, 0, s * 0.024, s * 0.42);
    ctx.fillStyle = COL.millBlade;
    ctx.fillRect(s * 0.012, s * 0.08, s * 0.085, s * 0.34);
    line(ctx, COL.woodLine, s * 0.01);
    ctx.strokeRect(s * 0.012, s * 0.08, s * 0.085, s * 0.34);
    ctx.beginPath();
    for (const k2 of [0.165, 0.25, 0.335]) {
      ctx.moveTo(s * 0.012, s * k2);
      ctx.lineTo(s * 0.097, s * k2);
    }
    ctx.stroke();
    ctx.restore();
  }
  ellipse(ctx, x, hubY, s * 0.035, s * 0.035, COL.woodLine);
}

function stall(ctx, x, y, s, t) {
  const w = s * 1.15;
  groundShadow(ctx, x, y, w * 0.6);
  ctx.fillStyle = COL.trunk;
  ctx.fillRect(x - w * 0.48, y - s * 0.95, s * 0.05, s * 0.95);
  ctx.fillRect(x + w * 0.48 - s * 0.05, y - s * 0.95, s * 0.05, s * 0.95);
  // counter with pumpkins on it
  ctx.fillStyle = COL.wood;
  ctx.fillRect(x - w * 0.5, y - s * 0.4, w, s * 0.4);
  line(ctx, COL.woodLine, s * 0.02);
  ctx.strokeRect(x - w * 0.5, y - s * 0.4, w, s * 0.4);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, y - s * 0.2);
  ctx.lineTo(x + w * 0.5, y - s * 0.2);
  ctx.stroke();
  const cs = s * 0.42;
  drawItem(ctx, 6, x - w * 0.24, y - s * 0.46, cs, t, 0, 1);
  drawItem(ctx, 5, x + w * 0.02, y - s * 0.46, cs, t, 1, 1);
  drawItem(ctx, 4, x + w * 0.27, y - s * 0.46, cs, t, 2, 1);
  // striped awning
  const ay = y - s * 0.95;
  const n = 6;
  for (let k = 0; k < n; k++) {
    ctx.fillStyle = k % 2 ? COL.awningLight : COL.awning;
    const x0 = x - w * 0.56 + (k / n) * w * 1.12;
    const x1 = x0 + (w * 1.12) / n;
    ctx.beginPath();
    ctx.moveTo(x0 + (x - x0) * 0.08, ay - s * 0.16);
    ctx.lineTo(x1 + (x - x1) * 0.08, ay - s * 0.16);
    ctx.lineTo(x1, ay);
    ctx.arc((x0 + x1) / 2, ay, (x1 - x0) / 2, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  }
  line(ctx, COL.roofDark, s * 0.015);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.56 + w * 0.045, ay - s * 0.16);
  ctx.lineTo(x + w * 0.56 - w * 0.045, ay - s * 0.16);
  ctx.stroke();
}

const DRAW = { scarecrow, hens, well, apple: appleTree, bees, barn, mill: windmill, stall };

/** One farm item standing at (x, y), s tall (also used for the shop icons). */
export function drawFarmItem(ctx, id, x, y, s, t = 0) {
  ctx.save();
  DRAW[id](ctx, x, y, s, t);
  ctx.restore();
}

// ---------- the farm scene ----------
/** The farm in rect r: sky, hills, the house, the patch and every owned item; free spots show a dashed ring. */
export function drawFarmScene(ctx, r, owned, t, pops = {}) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, Math.min(r.w, r.h) * 0.05);
  ctx.clip();
  const U = Math.min(r.h, r.w / 1.6); // size unit for the items
  const at = (p) => [r.x + p[0] * r.w, r.y + p[1] * r.h];
  // sky, sun, clouds
  const horizon = r.y + r.h * 0.4;
  const sky = ctx.createLinearGradient(0, r.y, 0, horizon);
  sky.addColorStop(0, COL.sky);
  sky.addColorStop(1, COL.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(r.x, r.y, r.w, r.h * 0.42);
  const sx = r.x + r.w * 0.6;
  const sy = r.y + r.h * 0.12;
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, U * 0.22);
  glow.addColorStop(0, COL.sunGlow);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - U * 0.22, sy - U * 0.22, U * 0.44, U * 0.44);
  ellipse(ctx, sx, sy, U * 0.07, U * 0.07, COL.sun);
  if (HORROR) Night.farmSky(ctx, r, sx, sy, U, t);
  for (let i = 0; i < 3; i++) {
    const span = r.w + U * 0.6;
    const cx = r.x - U * 0.3 + ((i * 0.37 + t * (0.008 + i * 0.003)) % 1) * span;
    const cy = r.y + r.h * (0.08 + i * 0.07);
    const k = U * (0.06 + (i % 2) * 0.02);
    for (const [dx, dy, rr] of [[0, 0, 1], [-1.1, 0.3, 0.7], [1.1, 0.25, 0.75], [0.5, -0.4, 0.7]]) ellipse(ctx, cx + dx * k, cy + dy * k, rr * k, rr * k, COL.cloud);
  }
  // hills and the field
  ctx.fillStyle = COL.hillFar;
  ctx.beginPath();
  ctx.moveTo(r.x, horizon);
  for (let k = 0; k <= 20; k++) ctx.lineTo(r.x + (k / 20) * r.w, horizon - r.h * (0.06 + 0.04 * Math.sin(k * 0.7 + 1)));
  ctx.lineTo(r.x + r.w, horizon + r.h * 0.05);
  ctx.lineTo(r.x, horizon + r.h * 0.05);
  ctx.fill();
  const field = ctx.createLinearGradient(0, horizon, 0, r.y + r.h);
  field.addColorStop(0, COL.hill);
  field.addColorStop(1, COL.field);
  ctx.fillStyle = field;
  ctx.beginPath();
  ctx.moveTo(r.x, horizon + r.h * 0.03);
  for (let k = 0; k <= 20; k++) ctx.lineTo(r.x + (k / 20) * r.w, horizon + r.h * (0.02 - 0.025 * Math.sin(k * 0.45 + 2)));
  ctx.lineTo(r.x + r.w, r.y + r.h);
  ctx.lineTo(r.x, r.y + r.h);
  ctx.fill();
  // grass tufts
  ctx.strokeStyle = COL.grassTuft;
  ctx.lineWidth = Math.max(1, U * 0.006);
  ctx.beginPath();
  for (let i = 0; i < 40; i++) {
    const gx = r.x + ((i * 0.618) % 1) * r.w;
    const gy = horizon + r.h * 0.08 + ((i * 0.377) % 1) * r.h * 0.55;
    const k = U * 0.018;
    ctx.moveTo(gx - k, gy);
    ctx.lineTo(gx - k * 1.4, gy - k * 1.5);
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx, gy - k * 2);
    ctx.moveTo(gx + k, gy);
    ctx.lineTo(gx + k * 1.4, gy - k * 1.5);
  }
  ctx.stroke();
  // the dirt path from the house down to the front
  const [hx, hy] = at(HOUSE.at);
  ctx.fillStyle = COL.path;
  ctx.beginPath();
  ctx.moveTo(hx - U * 0.04, hy);
  ctx.bezierCurveTo(hx - U * 0.05, hy + r.h * 0.15, r.x + r.w * 0.36, r.y + r.h * 0.78, r.x + r.w * 0.3, r.y + r.h);
  ctx.lineTo(r.x + r.w * 0.42, r.y + r.h);
  ctx.bezierCurveTo(r.x + r.w * 0.44, r.y + r.h * 0.78, hx + U * 0.06, hy + r.h * 0.15, hx + U * 0.05, hy);
  ctx.closePath();
  ctx.fill();
  // everything that stands on the ground, back to front
  const things = [
    { kind: 'house', ...HOUSE },
    { kind: 'patch', ...PATCH },
    ...FARM_ITEMS.map((it) => ({ kind: owned[it.id] ? 'item' : 'free', ...it })),
  ].sort((a, b) => a.at[1] - b.at[1]);
  for (const th of things) {
    const [x, y] = at(th.at);
    const s = th.size * U;
    if (th.kind === 'house') house(ctx, x, y, s, t);
    else if (th.kind === 'patch') patch(ctx, x, y, s, t);
    else if (th.kind === 'free') {
      // a dashed ring where this decoration will stand
      ctx.save();
      ctx.setLineDash([U * 0.015, U * 0.012]);
      line(ctx, COL.plot, U * 0.006);
      ctx.beginPath();
      ctx.ellipse(x, y, Math.max(U * 0.04, s * 0.32), Math.max(U * 0.012, s * 0.08), 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    } else {
      const p = pops[th.id];
      const k = p !== undefined && p < 0.6 ? popScale(p) : 1;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(k, k);
      drawFarmItem(ctx, th.id, 0, 0, s, t);
      ctx.restore();
    }
  }
  if (HORROR) Night.farmNight(ctx, r, U, t);
  ctx.restore();
  ctx.strokeStyle = COL.panelLine;
  ctx.lineWidth = Math.max(2, U * 0.008);
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, Math.min(r.w, r.h) * 0.05);
  ctx.stroke();
}

/** Grow in from nothing with a little overshoot (a decoration just bought). */
function popScale(t) {
  const u = Math.min(1, t / 0.6);
  return u * (1 + 0.35 * Math.sin(u * Math.PI));
}

// ---------- the farm screen ----------
/**
 * The farm screen: back button, title and coins on top; the farm scene; the income line with Collect; the shop.
 * f = { coins, owned, idle: { coins, hours, full }, rate, t, time, pops }. Returns its buttons
 * ('back', 'collect', 'buy:<id>').
 */
export function drawFarmScreen(ctx, ui, txt, f, hot) {
  const u = unit(ui);
  const S = safeOf(ui);
  const top = topY(ui);
  const bh = buttonH(u);
  const pad = sidePad(u);
  const out = [];
  const back = { id: 'back', x: S.left + pad, y: top, w: bh, h: bh };
  drawButton(ctx, back, '', { kind: 'soft', icon: 'home', hot: hot === 'back' });
  out.push(back);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.font = `900 ${Math.round(u * 1.5)}px ${FONT}`;
  ctx.lineWidth = u * 0.35;
  ctx.strokeStyle = COL.textGlow;
  ctx.strokeText(txt.myFarm, ui.w / 2, top + bh / 2);
  ctx.fillStyle = COL.text;
  ctx.fillText(txt.myFarm, ui.w / 2, top + bh / 2);
  drawCoins(ctx, ui.w - S.right - pad, top + bh / 2, u * 1.15, f.coins, 'right');

  const x0 = S.left + pad;
  const x1 = ui.w - S.right - pad;
  const y0 = top + bh + u * 0.9;
  const y1 = ui.h - S.bottom - u * 0.9;
  const wide = ui.w >= ui.h * 1.15;
  const incomeH = bh + u * 1.6;
  let scene;
  let shop;
  let cols;
  if (wide) {
    const shopW = Math.max(u * 15, Math.min(u * 19, (x1 - x0) * 0.36));
    scene = { x: x0, y: y0, w: x1 - x0 - shopW - u, h: y1 - y0 - incomeH };
    shop = { x: x1 - shopW, y: y0, w: shopW, h: y1 - y0 };
    cols = 1;
  } else {
    const sh = Math.min((y1 - y0) * 0.4, (x1 - x0) / 1.4);
    scene = { x: x0, y: y0, w: x1 - x0, h: sh };
    shop = { x: x0, y: y0 + sh + incomeH, w: x1 - x0, h: y1 - y0 - sh - incomeH };
    cols = 2;
  }
  drawFarmScene(ctx, scene, f.owned, f.time, f.pops);

  // income line: how much per hour, how full the store is, and Collect
  const iy = scene.y + scene.h + u * 0.8;
  const cw = Math.min(u * 9, scene.w * 0.42);
  const collect = { id: 'collect', x: scene.x + scene.w - cw, y: iy, w: cw, h: bh };
  drawButton(ctx, collect, fill(txt.collect, { n: f.idle.coins }), { icon: 'coin', off: f.idle.coins <= 0, hot: hot === 'collect' });
  out.push(collect);
  const tw = scene.w - cw - u;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.round(u * 0.85)}px ${FONT}`;
  const msg = !f.rate ? txt.incomeNone : f.idle.full ? txt.full8 : fill(txt.income, { n: f.rate, h: IDLE_CAP_H });
  ctx.fillStyle = f.idle.full ? COL.textBad : COL.text;
  fitText(ctx, msg, scene.x, iy + bh * 0.3, tw, u * 0.85);
  if (f.rate) {
    // the store fills up over IDLE_CAP_H hours
    const bw = Math.min(tw, u * 14);
    const by = iy + bh * 0.72;
    ctx.fillStyle = COL.starOff;
    ctx.beginPath();
    ctx.roundRect(scene.x, by - u * 0.22, bw, u * 0.44, u * 0.22);
    ctx.fill();
    ctx.fillStyle = f.idle.full ? COL.badge : COL.coin;
    ctx.beginPath();
    ctx.roundRect(scene.x, by - u * 0.22, Math.max(u * 0.44, bw * (f.idle.hours / IDLE_CAP_H)), u * 0.44, u * 0.22);
    ctx.fill();
  }

  // the shop: one row per decoration with its picture, name, coins per hour and the price
  ctx.fillStyle = COL.panel;
  ctx.strokeStyle = COL.panelLine;
  ctx.lineWidth = Math.max(2, u * 0.12);
  ctx.beginPath();
  ctx.roundRect(shop.x, shop.y, shop.w, shop.h, u * 0.9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COL.text;
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.round(u * 1.05)}px ${FONT}`;
  const head = u * 2;
  ctx.fillText(txt.shop, shop.x + shop.w / 2, shop.y + head * 0.55);
  const n = FARM_ITEMS.length;
  const rowsN = Math.ceil(n / cols);
  const gx = u * 0.5;
  const rw = (shop.w - gx * (cols + 1)) / cols;
  const rh = Math.min(u * 4.2, (shop.h - head - gx * rowsN) / rowsN);
  FARM_ITEMS.forEach((it, i) => {
    const rx = shop.x + gx + (i % cols) * (rw + gx);
    const ry = shop.y + head + Math.floor(i / cols) * (rh + gx);
    const have = !!f.owned[it.id];
    ctx.fillStyle = have ? COL.cardDone : COL.card;
    ctx.strokeStyle = COL.tileLine;
    ctx.lineWidth = Math.max(1.5, u * 0.08);
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, u * 0.5);
    ctx.fill();
    ctx.stroke();
    // picture
    const box = rh * 0.86;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(rx + rh * 0.07, ry + rh * 0.07, box, box, u * 0.4);
    ctx.clip();
    ctx.fillStyle = COL.skyLow;
    ctx.fillRect(rx + rh * 0.07, ry + rh * 0.07, box, box);
    ctx.fillStyle = COL.hill;
    ctx.fillRect(rx + rh * 0.07, ry + rh * 0.07 + box * 0.72, box, box * 0.28);
    const ICON_K = { hens: 0.42, bees: 0.52, stall: 0.66, well: 0.8, mill: 0.84 };
    drawFarmItem(ctx, it.id, rx + rh * 0.07 + box / 2, ry + rh * 0.07 + box * 0.9, box * (ICON_K[it.id] || 0.82), f.time);
    ctx.restore();
    // name and income
    const tx = rx + rh * 0.07 + box + u * 0.5;
    const bw = Math.min(u * 5.2, rw * 0.36);
    const textW = rx + rw - bw - u * 0.5 - tx - u * 0.3;
    ctx.textAlign = 'left';
    ctx.fillStyle = COL.text;
    fitText(ctx, txt.farmItems[it.id], tx, ry + rh * 0.36, textW, Math.min(u * 0.95, rh * 0.26), 900);
    ctx.fillStyle = COL.check;
    fitText(ctx, fill(txt.perHour, { n: it.rate }), tx, ry + rh * 0.68, textW, Math.min(u * 0.8, rh * 0.22), 800);
    // price button, or a tick when owned
    const b = { id: `buy:${it.id}`, x: rx + rw - bw - u * 0.5, y: ry + rh / 2 - Math.min(bh, rh * 0.62) / 2, w: bw, h: Math.min(bh, rh * 0.62) };
    if (have) {
      ctx.fillStyle = COL.check;
      ctx.textAlign = 'center';
      ctx.font = `900 ${Math.round(Math.min(u * 0.85, rh * 0.24))}px ${FONT}`;
      ctx.fillText(txt.owned, b.x + b.w / 2, b.y + b.h / 2);
    } else {
      drawButton(ctx, b, String(it.price), { icon: 'coin', off: f.coins + f.idle.coins < it.price, hot: hot === b.id });
      out.push(b);
    }
  });
  return out;
}

/** fillText that shrinks the font to fit maxW. */
function fitText(ctx, text, x, y, maxW, size, weight = 800) {
  let fs = Math.round(size);
  ctx.font = `${weight} ${fs}px ${FONT}`;
  const w = ctx.measureText(text).width;
  if (w > maxW && maxW > 0) {
    fs = Math.max(8, Math.floor((fs * maxW) / w));
    ctx.font = `${weight} ${fs}px ${FONT}`;
  }
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}
