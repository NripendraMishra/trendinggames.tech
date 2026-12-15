// Horror-only drawing: the night farm. Every call site is a one-line `if (HORROR) ...` in render.js / main.js,
// so the normal game never runs any of this. Moving parts (bats, fog, flicker, twinkle) follow setTime(),
// which main.js feeds with real seconds, so they keep moving behind the menus too.

import { COL } from './theme.js';
import { GAMEPIX } from './portal.js';

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
// smooth 0..1 noise, for flicker that wavers instead of strobing
const noise = (x) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
};
const mod = (a, n) => ((a % n) + n) % n;

let T = 0;
export const setTime = (t) => (T = t);
export const time = () => T;

/** Candle flicker 0..1: mostly bright, wavering, with the odd quick dip. */
const flicker = (seed) => {
  const slow = noise(T * 3 + seed * 17);
  const fast = noise(T * 17 + seed * 5);
  return Math.min(1, 0.62 + slow * 0.25 + fast * 0.18);
};

const SILHOUETTE = '#050509';
const FOG = '150,160,186';

// ---------- backdrop (screen pixels) ----------
export function nightBackdrop(ctx, cam, seed, hillBand) {
  const { w, h, ppm } = cam;
  const px = ppm / 40; // one "pixel" at the usual zoom
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, COL.skyTop);
  sky.addColorStop(0.55, COL.skyMid);
  sky.addColorStop(1, COL.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // stars, twinkling slowly
  for (let i = 0; i < 70; i++) {
    const x = mod(hash(i * 1.37 + seed) * w * 1.3 - cam.x * ppm * 0.01, w * 1.3) - w * 0.15;
    const y = hash(i * 2.71 + 3) * h * 0.55;
    const a = 0.25 + 0.6 * noise(T * 1.3 + i * 7.3);
    ctx.fillStyle = `rgba(220,225,240,${a * (0.4 + hash(i * 9.1) * 0.6)})`;
    ctx.beginPath();
    ctx.arc(x, y, (0.6 + hash(i * 4.1) * 1.1) * px, 0, Math.PI * 2);
    ctx.fill();
  }

  // big pale moon with a cold halo and a few craters
  const mx = w * 0.76;
  const my = h * 0.22;
  const mr = Math.min(w, h) * 0.11;
  const halo = ctx.createRadialGradient(mx, my, mr * 0.9, mx, my, mr * 4.5);
  halo.addColorStop(0, 'rgba(190,205,230,0.30)');
  halo.addColorStop(0.35, 'rgba(160,175,210,0.10)');
  halo.addColorStop(1, 'rgba(160,175,210,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - mr * 4.5, my - mr * 4.5, mr * 9, mr * 9);
  const disc = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
  disc.addColorStop(0, '#f4f2e4');
  disc.addColorStop(1, '#c3c4b0');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(110,112,96,0.28)';
  for (const [dx, dy, r] of [
    [-0.35, -0.2, 0.2],
    [0.25, 0.3, 0.16],
    [0.4, -0.35, 0.1],
    [-0.1, 0.45, 0.09],
    [0.05, -0.05, 0.07],
  ]) {
    ctx.beginPath();
    ctx.arc(mx + dx * mr, my + dy * mr, r * mr, 0, Math.PI * 2);
    ctx.fill();
  }

  // thin dark cloud streaks, drifting (some pass over the moon)
  const span = w * 1.8;
  for (let i = 0; i < 5; i++) {
    const cx = mod(hash(i + seed * 7) * span - cam.x * ppm * 0.04 - T * ppm * (0.25 + hash(i * 2.2) * 0.3), span) - w * 0.4;
    const cy = h * (0.12 + hash(i * 3.1 + seed) * 0.22);
    const s = ppm * (1.2 + hash(i * 5.7) * 1.2);
    ctx.fillStyle = COL.cloud;
    for (const [dx, dy, ex, ey] of [
      [0, 0, 3.2, 0.22],
      [-1.4, 0.18, 1.9, 0.16],
      [1.2, -0.16, 1.6, 0.14],
    ]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * s, cy + dy * s, ex * s, ey * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  bats(ctx, w, h, ppm, mx, my);

  hillBand(ctx, cam, { factor: 0.12, base: 0.6, amp: 1.3, color: COL.hillFar, seed: seed + 1 });
  // fog lying over the foot of the far hills (makes the near silhouettes stand out)
  const fogY = h * 0.6 + cam.y * ppm * 0.12;
  const band = ctx.createLinearGradient(0, fogY - ppm * 3.2, 0, fogY + ppm * 0.6);
  band.addColorStop(0, `rgba(${FOG},0)`);
  band.addColorStop(0.65, `rgba(${FOG},0.19)`);
  band.addColorStop(1, `rgba(${FOG},0.08)`);
  ctx.fillStyle = band;
  ctx.fillRect(0, fogY - ppm * 3.2, w, ppm * 3.8 + h);
  fogWisps(ctx, w, ppm, cam.x * ppm * 0.18, fogY - ppm * 1.2, ppm * 0.8, 0.14, 5, seed);
  hillBand(ctx, cam, { factor: 0.3, base: 0.68, amp: 1.2, color: COL.hillNear, seed: seed + 2, trees: true });
}

/** Soft drifting fog blobs along a line (screen px). */
function fogWisps(ctx, w, ppm, scroll, y, thick, alpha, n, seed) {
  const span = w * 1.6;
  for (let i = 0; i < n; i++) {
    const x = mod(hash(i * 3.3 + seed) * span - scroll - T * ppm * (0.3 + hash(i * 1.9) * 0.4), span) - w * 0.3;
    const rx = w * (0.18 + hash(i * 5.1) * 0.16);
    const ry = thick * (0.7 + hash(i * 6.7) * 0.6);
    const yy = y + (hash(i * 8.3) - 0.5) * thick;
    ctx.save();
    ctx.translate(x, yy);
    ctx.scale(rx / ry, 1);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
    g.addColorStop(0, `rgba(${FOG},${alpha})`);
    g.addColorStop(1, `rgba(${FOG},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-ry, -ry, ry * 2, ry * 2);
    ctx.restore();
  }
}

// a handful of bats flapping across the sky, one of them on a path past the moon
function bats(ctx, w, h, ppm, mx, my) {
  for (let i = 0; i < 5; i++) {
    const speed = ppm * (1.6 + hash(i * 4.4) * 1.4);
    const span = w * 1.6;
    const x = w * 1.3 - mod(T * speed + hash(i * 7.7) * span, span);
    const baseY = i === 0 ? my + h * 0.02 : h * (0.08 + hash(i * 2.9) * 0.3);
    const y = baseY + Math.sin(T * 1.7 + i * 2.1) * h * 0.03;
    const s = ppm * (0.22 + hash(i * 3.6) * 0.16);
    const flap = Math.sin(T * (13 + i) + i * 2);
    bat(ctx, x, y, s, flap);
  }
}

function bat(ctx, x, y, s, flap) {
  const tip = -flap * 0.55; // wing tips up and down
  ctx.fillStyle = SILHOUETTE;
  ctx.beginPath();
  ctx.moveTo(x, y - 0.12 * s);
  // right wing: scalloped lower edge
  ctx.quadraticCurveTo(x + 0.5 * s, y + (tip - 0.35) * s, x + 1.05 * s, y + tip * s);
  ctx.quadraticCurveTo(x + 0.85 * s, y + (tip * 0.5 + 0.1) * s, x + 0.7 * s, y + (tip * 0.4 + 0.18) * s);
  ctx.quadraticCurveTo(x + 0.5 * s, y + (tip * 0.25 + 0.05) * s, x + 0.35 * s, y + 0.2 * s);
  ctx.quadraticCurveTo(x + 0.2 * s, y + 0.1 * s, x, y + 0.22 * s);
  // left wing (mirror)
  ctx.quadraticCurveTo(x - 0.2 * s, y + 0.1 * s, x - 0.35 * s, y + 0.2 * s);
  ctx.quadraticCurveTo(x - 0.5 * s, y + (tip * 0.25 + 0.05) * s, x - 0.7 * s, y + (tip * 0.4 + 0.18) * s);
  ctx.quadraticCurveTo(x - 0.85 * s, y + (tip * 0.5 + 0.1) * s, x - 1.05 * s, y + tip * s);
  ctx.quadraticCurveTo(x - 0.5 * s, y + (tip - 0.35) * s, x, y - 0.12 * s);
  ctx.fill();
  // ears
  ctx.beginPath();
  ctx.moveTo(x - 0.1 * s, y - 0.1 * s);
  ctx.lineTo(x - 0.07 * s, y - 0.3 * s);
  ctx.lineTo(x, y - 0.12 * s);
  ctx.lineTo(x + 0.07 * s, y - 0.3 * s);
  ctx.lineTo(x + 0.1 * s, y - 0.1 * s);
  ctx.fill();
}

// ---------- near hill props: dead trees, scarecrows, an abandoned farmhouse ----------
// same hash placement as the normal trees, so the land keeps its rhythm
export function nightHillProps(ctx, cam, { factor, seed, horizon, scale, hAt, uAt }) {
  const { w } = cam;
  const step = 4;
  const u0 = Math.floor(uAt(-60) / step);
  const u1 = Math.ceil(uAt(w + 60) / step);
  for (let k = u0; k <= u1; k++) {
    const r = hash(k + seed * 13);
    if (r < 0.45) continue;
    const u = (k + hash(k * 1.7) * 0.6) * step;
    const px = w / 2 + (u - cam.x * factor) * scale;
    const py = horizon - hAt(u) * scale + 2;
    const s = scale * (0.55 + r * 0.45);
    if (r > 0.94) abandonedHouse(ctx, px, py, s * 1.4, k);
    else if (r > 0.86) scarecrow(ctx, px, py, s, k);
    else deadTree(ctx, px, py, s * 1.7, k);
  }
}

function deadTree(ctx, x, y, s, k) {
  ctx.strokeStyle = SILHOUETTE;
  ctx.lineCap = 'round';
  const lean = (hash(k * 2.9) - 0.5) * 0.3;
  const branch = (bx, by, ang, len, lw, depth, id) => {
    const ex = bx + Math.sin(ang) * len;
    const ey = by - Math.cos(ang) * len;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + Math.sin(ang + 0.3) * len * 0.5, by - Math.cos(ang + 0.3) * len * 0.5, ex, ey);
    ctx.stroke();
    if (depth === 0) return;
    const n = depth === 3 ? 3 : 2;
    for (let j = 0; j < n; j++) {
      const spread = (j - (n - 1) / 2) * (0.7 + hash(id * 3.1 + j) * 0.4);
      branch(ex, ey, ang + spread + (hash(id + j * 7) - 0.5) * 0.4, len * (0.55 + hash(id * 5.3 + j) * 0.2), lw * 0.62, depth - 1, id * 3 + j + 1);
    }
  };
  branch(x, y, lean, s * 0.62, s * 0.13, 3, k + 1);
  ctx.lineCap = 'butt';
}

function scarecrow(ctx, x, y, s, k) {
  const tilt = (hash(k * 4.3) - 0.5) * 0.16;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = SILHOUETTE;
  ctx.strokeStyle = SILHOUETTE;
  // post and cross bar
  ctx.fillRect(-s * 0.035, -s * 1.3, s * 0.07, s * 1.3);
  ctx.save();
  ctx.translate(0, -s * 1.0);
  ctx.rotate(0.06);
  ctx.fillRect(-s * 0.5, -s * 0.03, s * 1.0, s * 0.06);
  ctx.restore();
  // ragged coat
  ctx.beginPath();
  ctx.moveTo(-s * 0.24, -s * 1.04);
  ctx.lineTo(s * 0.24, -s * 1.02);
  ctx.lineTo(s * 0.2, -s * 0.6);
  for (let i = 0; i <= 6; i++) ctx.lineTo(s * (0.2 - i * 0.068), -s * (i % 2 ? 0.66 : 0.52));
  ctx.closePath();
  ctx.fill();
  // rags hanging from the arms
  ctx.lineWidth = s * 0.05;
  ctx.beginPath();
  for (const ax of [-0.45, -0.32, 0.33, 0.46]) {
    ctx.moveTo(s * ax, -s * 1.0);
    ctx.lineTo(s * (ax + 0.03), -s * 0.82);
  }
  ctx.stroke();
  // sack head and a floppy pointed hat
  ctx.beginPath();
  ctx.arc(0, -s * 1.22, s * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -s * 1.33, s * 0.26, s * 0.045, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.14, -s * 1.34);
  ctx.lineTo(s * 0.2, -s * 1.62);
  ctx.lineTo(s * 0.14, -s * 1.34);
  ctx.fill();
  // two faint embers for eyes
  const a = 0.35 + 0.3 * noise(T * 2 + k);
  ctx.fillStyle = `rgba(255,120,30,${a})`;
  for (const ex of [-0.055, 0.055]) {
    ctx.beginPath();
    ctx.arc(s * ex, -s * 1.24, s * 0.025, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function abandonedHouse(ctx, x, y, s, k) {
  // crooked walls
  ctx.fillStyle = COL.houseWall;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.6, y);
  ctx.lineTo(x - s * 0.62, y - s * 0.72);
  ctx.lineTo(x + s * 0.58, y - s * 0.68);
  ctx.lineTo(x + s * 0.6, y);
  ctx.closePath();
  ctx.fill();
  // sagging roof with a hole torn in it
  ctx.fillStyle = COL.houseRoof;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.74, y - s * 0.68);
  ctx.lineTo(x - s * 0.04, y - s * 1.12);
  ctx.lineTo(x + s * 0.12, y - s * 1.02);
  ctx.lineTo(x + s * 0.22, y - s * 0.9);
  ctx.lineTo(x + s * 0.3, y - s * 0.94);
  ctx.lineTo(x + s * 0.72, y - s * 0.64);
  ctx.closePath();
  ctx.fill();
  // chimney
  ctx.fillRect(x - s * 0.42, y - s * 1.12, s * 0.12, s * 0.3);
  // door hanging open
  ctx.fillStyle = COL.houseDoor;
  ctx.fillRect(x - s * 0.14, y - s * 0.36, s * 0.24, s * 0.36);
  // boarded window
  ctx.fillStyle = '#0a0806';
  ctx.fillRect(x - s * 0.46, y - s * 0.5, s * 0.2, s * 0.18);
  ctx.strokeStyle = '#3a2c20';
  ctx.lineWidth = s * 0.035;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.48, y - s * 0.48);
  ctx.lineTo(x - s * 0.24, y - s * 0.36);
  ctx.moveTo(x - s * 0.48, y - s * 0.36);
  ctx.lineTo(x - s * 0.24, y - s * 0.46);
  ctx.stroke();
  // the one window with a light in it: flickers, now and then nearly goes out
  const base = noise(T * 2.2 + k * 3);
  const on = base > 0.22 ? 0.7 + 0.3 * noise(T * 19 + k) : 0.12;
  const wx = x + s * 0.34;
  const wy = y - s * 0.41;
  const glow = ctx.createRadialGradient(wx, wy, 0, wx, wy, s * 0.5);
  glow.addColorStop(0, `rgba(255,170,60,${0.4 * on})`);
  glow.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(wx - s * 0.5, wy - s * 0.5, s, s);
  ctx.fillStyle = `rgba(255,${150 + 60 * on},70,${0.25 + 0.75 * on})`;
  ctx.fillRect(wx - s * 0.1, wy - s * 0.09, s * 0.2, s * 0.18);
  ctx.fillStyle = COL.houseWall;
  ctx.fillRect(wx - s * 0.012, wy - s * 0.09, s * 0.024, s * 0.18);
  ctx.fillRect(wx - s * 0.1, wy - s * 0.012, s * 0.2, s * 0.024);
}

// ---------- jack-o'-lanterns (world metres, inside pumpkinArt's frame) ----------
export function lanternGlow(ctx, rx) {
  const f = flicker(rx * 91);
  const R = rx * 3.4;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, rx * 0.4, 0, 0, R);
  g.addColorStop(0, `rgba(255,130,30,${0.34 * f})`);
  g.addColorStop(1, 'rgba(255,100,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-R, -R, R * 2, R * 2);
  ctx.restore();
}

export function lanternFace(ctx, rx, ry) {
  const f = flicker(rx * 91);
  ctx.fillStyle = `rgba(255,${190 + 50 * f},${80 + 40 * f},${0.7 + 0.3 * f})`;
  // triangle eyes (point up), small nose, jagged grin
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(d * rx * 0.62, ry * 0.08);
    ctx.lineTo(d * rx * 0.14, ry * 0.08);
    ctx.lineTo(d * rx * 0.36, ry * 0.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-rx * 0.09, -ry * 0.08);
  ctx.lineTo(rx * 0.09, -ry * 0.08);
  ctx.lineTo(0, ry * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-rx * 0.7, -ry * 0.22);
  ctx.lineTo(-rx * 0.45, -ry * 0.3);
  ctx.lineTo(-rx * 0.35, -ry * 0.18);
  ctx.lineTo(-rx * 0.2, -ry * 0.32);
  ctx.lineTo(rx * 0.05, -ry * 0.3);
  ctx.lineTo(rx * 0.15, -ry * 0.18);
  ctx.lineTo(rx * 0.32, -ry * 0.32);
  ctx.lineTo(rx * 0.7, -ry * 0.22);
  ctx.quadraticCurveTo(rx * 0.4, -ry * 0.78, 0, -ry * 0.72);
  ctx.quadraticCurveTo(-rx * 0.4, -ry * 0.78, -rx * 0.7, -ry * 0.22);
  ctx.closePath();
  ctx.fill();
}

// ---------- tractor extras (world metres) ----------
/** Rust blotches on the hood and body (inside the chassis frame). */
export function rust(ctx) {
  ctx.fillStyle = 'rgba(150,72,28,0.55)';
  for (const [x, y, rx, ry] of [
    [0.5, 0.5, 0.16, 0.07],
    [0.95, 0.4, 0.1, 0.06],
    [-0.7, 0.05, 0.22, 0.08],
    [0.2, -0.1, 0.14, 0.06],
    [1.0, -0.05, 0.1, 0.07],
    [-0.4, 1.26, 0.12, 0.035],
  ]) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(40,14,6,0.5)';
  for (const [x, y] of [
    [0.55, 0.46],
    [-0.75, 0.02],
    [0.98, -0.07],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Headlight: a glow at the lamp and a soft cone of light ahead, slightly down onto the road. */
export function headlightBeam(ctx, chassis) {
  const p = chassis.getPosition();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(chassis.getAngle());
  ctx.globalCompositeOperation = 'lighter';
  const lx = 1.24;
  const ly = 0.62;
  const L = 8;
  const beam = ctx.createLinearGradient(lx, 0, lx + L, 0);
  beam.addColorStop(0, 'rgba(255,236,170,0.30)');
  beam.addColorStop(0.5, 'rgba(255,236,170,0.10)');
  beam.addColorStop(1, 'rgba(255,236,170,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(lx, ly + 0.06);
  ctx.lineTo(lx + L, ly + 0.8);
  ctx.lineTo(lx + L, ly - 1.5);
  ctx.lineTo(lx, ly - 0.06);
  ctx.closePath();
  ctx.fill();
  const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 0.45);
  g.addColorStop(0, 'rgba(255,240,190,0.75)');
  g.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = g;
  ctx.fillRect(lx - 0.45, ly - 0.45, 0.9, 0.9);
  ctx.restore();
}

// ---------- the finish: a graveyard gate (world metres, behind the vehicle) ----------
const STONE = '#45464d';
const STONE_LINE = '#141418';
const IRON = '#08080b';
const CROSS = GAMEPIX ? 'round' : 'cross'; // GamePix allows no religious symbols

export function graveyardGate(ctx, finishX, groundAt) {
  ctx.lineJoin = 'round';
  // tombstones between the gate and the barn
  for (const [dx, hgt, wid, kind, tilt] of [
    [2.8, 0.95, 0.6, 'round', -0.07],
    [4.0, 0.75, 0.5, CROSS, 0.09],
    [5.1, 1.05, 0.62, 'round', 0.03],
    [6.1, 0.6, 0.48, 'flat', -0.12],
    [7.0, 0.85, 0.5, CROSS, -0.04],
  ]) {
    const x = finishX + dx;
    ctx.save();
    ctx.translate(x, groundAt(x) - 0.08);
    ctx.rotate(tilt);
    ctx.beginPath();
    if (kind === 'cross') {
      ctx.rect(-0.07, 0, 0.14, hgt);
      ctx.rect(-wid / 2, hgt * 0.62, wid, 0.13);
    } else if (kind === 'round') {
      ctx.moveTo(-wid / 2, 0);
      ctx.lineTo(-wid / 2, hgt - wid / 2);
      ctx.arc(0, hgt - wid / 2, wid / 2, Math.PI, 0, true);
      ctx.lineTo(wid / 2, 0);
      ctx.closePath();
    } else ctx.rect(-wid / 2, 0, wid, hgt);
    ctx.fillStyle = STONE;
    ctx.fill();
    ctx.strokeStyle = STONE_LINE;
    ctx.lineWidth = 0.04;
    ctx.stroke();
    if (kind !== 'cross') {
      // worn carving
      ctx.strokeStyle = 'rgba(15,15,20,0.7)';
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      for (const ly of [0.62, 0.48, 0.36]) {
        ctx.moveTo(-wid * 0.25, hgt * ly);
        ctx.lineTo(wid * 0.25, hgt * ly);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // two stone pillars
  const half = 1.9;
  const pillarH = 3.0;
  const tops = [];
  for (const d of [-1, 1]) {
    const x = finishX + d * half;
    const y = groundAt(x);
    tops.push(y + pillarH);
    ctx.beginPath();
    ctx.rect(x - 0.25, y - 0.1, 0.5, pillarH + 0.1);
    ctx.fillStyle = STONE;
    ctx.fill();
    ctx.strokeStyle = STONE_LINE;
    ctx.lineWidth = 0.05;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(15,15,20,0.6)';
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    for (let j = 1; j < 5; j++) {
      ctx.moveTo(x - 0.25, y + j * 0.6);
      ctx.lineTo(x + 0.25, y + j * 0.6);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(x - 0.33, y + pillarH, 0.66, 0.18);
    ctx.fillStyle = STONE;
    ctx.fill();
    ctx.strokeStyle = STONE_LINE;
    ctx.lineWidth = 0.04;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y + pillarH + 0.36, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // an iron gate leaf, swung open against the pillar
    ctx.strokeStyle = IRON;
    ctx.lineWidth = 0.05;
    const gx = x - d * 0.25;
    const gw = -d * 0.7;
    ctx.beginPath();
    ctx.moveTo(gx, y + 0.15);
    ctx.lineTo(gx + gw, y + 0.25);
    ctx.moveTo(gx, y + 2.1);
    ctx.lineTo(gx + gw, y + 2.2);
    for (let j = 0; j <= 4; j++) {
      const bx = gx + (gw * j) / 4;
      ctx.moveTo(bx, y + 0.15 + j * 0.025);
      ctx.lineTo(bx, y + 2.45 + j * 0.025);
    }
    ctx.stroke();
    ctx.fillStyle = IRON;
    for (let j = 0; j <= 4; j++) {
      const bx = gx + (gw * j) / 4;
      const ty = y + 2.45 + j * 0.025;
      ctx.beginPath();
      ctx.moveTo(bx - 0.06, ty);
      ctx.lineTo(bx, ty + 0.16);
      ctx.lineTo(bx + 0.06, ty);
      ctx.fill();
    }
  }

  // iron arch over the road, with spikes and a hanging lantern
  const x0 = finishX - half + 0.25;
  const x1 = finishX + half - 0.25;
  const y0 = tops[0] - 0.1;
  const y1 = tops[1] - 0.1;
  const rise = Math.max(y0, y1) + 1.1;
  // both arches start on the pillar tops; the lower one peaks 0.45 m under the upper one
  const archY = (t, lift) => y0 + (y1 - y0) * t + 4 * t * (1 - t) * (rise + lift - (y0 + y1) / 2);
  ctx.strokeStyle = IRON;
  ctx.lineWidth = 0.09;
  for (const lift of [0, -0.45]) {
    ctx.beginPath();
    for (let j = 0; j <= 20; j++) {
      const t = j / 20;
      ctx.lineTo(x0 + (x1 - x0) * t, archY(t, lift));
    }
    ctx.stroke();
  }
  ctx.lineWidth = 0.045;
  ctx.fillStyle = IRON;
  for (let j = 1; j < 12; j++) {
    const t = j / 12;
    const x = x0 + (x1 - x0) * t;
    const yLo = archY(t, -0.45);
    const yHi = archY(t, 0);
    ctx.beginPath();
    ctx.moveTo(x, yLo);
    ctx.lineTo(x, yHi + 0.12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 0.05, yHi + 0.1);
    ctx.lineTo(x, yHi + 0.28);
    ctx.lineTo(x + 0.05, yHi + 0.1);
    ctx.fill();
  }
  // lantern on a short chain from the middle of the lower arch
  const ly = archY(0.5, -0.45);
  ctx.lineWidth = 0.03;
  ctx.beginPath();
  ctx.moveTo(finishX, ly);
  ctx.lineTo(finishX, ly - 0.35);
  ctx.stroke();
  const f = flicker(7.3);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(finishX, ly - 0.55, 0, finishX, ly - 0.55, 2.2);
  g.addColorStop(0, `rgba(255,160,60,${0.4 * f})`);
  g.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(finishX - 2.2, ly - 2.75, 4.4, 4.4);
  ctx.restore();
  ctx.fillStyle = `rgba(255,${180 + 50 * f},90,1)`;
  ctx.fillRect(finishX - 0.1, ly - 0.7, 0.2, 0.3);
  ctx.strokeStyle = IRON;
  ctx.lineWidth = 0.04;
  ctx.strokeRect(finishX - 0.1, ly - 0.7, 0.2, 0.3);
  ctx.fillStyle = IRON;
  ctx.beginPath();
  ctx.moveTo(finishX - 0.15, ly - 0.4);
  ctx.lineTo(finishX, ly - 0.3);
  ctx.lineTo(finishX + 0.15, ly - 0.4);
  ctx.fill();

  // something watching from the barn loft: two eyes that blink now and then
  const bx = finishX + 13;
  const by = groundAt(bx) + 4.2 + 0.65;
  if (noise(T * 0.8) > 0.2) {
    const a = 0.6 + 0.4 * noise(T * 3);
    ctx.fillStyle = `rgba(255,60,20,${a})`;
    for (const d of [-0.18, 0.18]) {
      ctx.beginPath();
      ctx.ellipse(bx + d, by, 0.08, 0.045, d * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---------- over the whole picture (screen pixels): ground fog and a dark vignette ----------
export function nightOverlay(ctx, view) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const { w, h, ppm } = view;
  // fog creeping along the road (the camera keeps the road about 2 m under the screen centre)
  fogWisps(ctx, w, ppm, view.x * ppm * 0.7, h / 2 + ppm * 2.1, ppm * 0.9, 0.13, 6, 11);
  const r = Math.hypot(w, h) / 2;
  const v = ctx.createRadialGradient(w / 2, h * 0.52, r * 0.45, w / 2, h * 0.52, r * 1.05);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}
