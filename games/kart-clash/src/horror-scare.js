// Horror-only: the jump scare when the player finishes outside the top 3. The funeral bell tolls for the end of the
// match and the floodlights die; then the arena's dead driver slams into the screen with a shriek: a skull in a
// smashed, blood-red racing helmet, its chin bar torn off so the jaw hangs open, red light burning in the sockets.
// The screen cracks like a windscreen where it hits, and bony hands reach in from the bottom corners to take you.
// It sinks into the dark, and only then does the "LOST" card come up. main.js calls begin(), hold(), reset() and
// draw() through one-line `if (HORROR) ...` hooks, so the normal game never runs any of this. Sizes are CSS pixels.

import * as NightSound from './horror-sound.js';
import { HORROR } from './theme.js';

export const SCARE_AT = 0.5; // seconds after the horn
const LUNGE = 0.13;
const HOLD_END = 1.0;
const FADE_END = 1.4;
export const RESULT_AT = SCARE_AT + FADE_END + 0.05; // the LOST card

const TAU = Math.PI * 2;
let st = 0; // seconds since the match ended
let screamed = false;
let active = false;
let crack = null; // the windscreen crack, made at begin()

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));

// The first time the face is drawn the browser sets up its gradients on the GPU, which can stall one frame for a
// few hundred ms. Draw a whole scare frame once on a hidden canvas soon after the page loads, so the scare itself
// runs smoothly.
if (HORROR && typeof document !== 'undefined') {
  setTimeout(() => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const ui = { w: window.innerWidth, h: window.innerHeight };
    const c = document.createElement('canvas');
    c.width = Math.round(ui.w * dpr);
    c.height = Math.round(ui.h * dpr);
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const keep = crack;
    crack = makeCrack(ui, 1);
    scene(x, ui, 0.2);
    crack = keep;
    x.getImageData(0, 0, 1, 1); // makes the browser really draw it now
  }, 1500);
}

/** The match just ended with the player outside the top 3. */
export function begin(ui) {
  st = 0;
  screamed = false;
  active = true;
  crack = makeCrack(ui, Math.floor(Math.random() * 1000));
  NightSound.swell();
}

/** A new match: no scare on screen. */
export function reset() {
  active = false;
}

/** Every frame while a lost match is ending. Returns true while the results card must wait. */
export function hold(dt) {
  if (!active) return false;
  st += dt;
  if (!screamed && st >= SCARE_AT) {
    screamed = true;
    NightSound.scream();
  }
  return st < RESULT_AT;
}

/** DEV: where the scare is. */
export const state = () => ({ active, t: st, screamed });

/** Over the arena and the HUD, under the results card. */
export function draw(ctx, ui) {
  if (!active) return;
  const { w, h } = ui;
  if (st >= RESULT_AT) {
    // the dark the driver sank into lifts a little behind the LOST card
    ctx.fillStyle = `rgba(0,0,0,${0.8 - 0.45 * clamp01((st - RESULT_AT) / 0.8)})`;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (st < SCARE_AT) {
    // the calm before: the floodlights go out, a red pulse at the edges
    const k = clamp01(st / SCARE_AT);
    ctx.fillStyle = `rgba(0,0,0,${0.6 * k * k})`;
    ctx.fillRect(0, 0, w, h);
    vignette(ctx, w, h, 0.5 * k);
    return;
  }
  scene(ctx, ui, st - SCARE_AT);
}

function vignette(ctx, w, h, a) {
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(60,0,0,0)');
  v.addColorStop(1, `rgba(70,0,0,${a})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

/** One frame of the scare, s seconds after it hit. */
function scene(ctx, ui, s) {
  const { w, h } = ui;
  if (s >= FADE_END) {
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const fade = s < HOLD_END ? 1 : 1 - (s - HOLD_END) / (FADE_END - HOLD_END);
  ctx.fillStyle = `rgba(0,0,0,${0.6 + 0.32 * clamp01(s / 0.05)})`;
  ctx.fillRect(0, 0, w, h);

  // lunge: from far to too close, a quick settle, then a slow push in
  let scale;
  if (s < LUNGE) scale = 0.25 + 0.97 * (1 - (1 - s / LUNGE) ** 3);
  else if (s < LUNGE + 0.16) scale = 1.22 - 0.22 * ((s - LUNGE) / 0.16);
  else scale = 1 + (s - LUNGE - 0.16) * 0.1;
  const amp = Math.min(w, h) * 0.035 * (s < 0.6 ? 1 : Math.max(0.15, 1 - (s - 0.6) * 1.6));
  const cx = w / 2 + (Math.random() * 2 - 1) * amp;
  const cy = h * 0.46 + (Math.random() * 2 - 1) * amp;
  const R = Math.min(w * (h > w ? 0.46 : 0.3), h * 0.4) * scale; // the helmet's half width

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((Math.random() * 2 - 1) * 0.025 * (s < 0.6 ? 1 : 0.3) - 0.06);
  head(ctx, R, s);
  ctx.restore();
  hands(ctx, w, h, s);
  windscreen(ctx, s);
  if (fade < 1) {
    ctx.fillStyle = `rgba(0,0,0,${0.85 * (1 - fade)})`;
    ctx.fillRect(0, 0, w, h);
  }
  // a white-red flash on the hit, two smaller ones after it
  const flash = 0.75 * Math.exp(-s / 0.08) + 0.3 * Math.exp(-Math.abs(s - 0.4) / 0.04) + 0.2 * Math.exp(-Math.abs(s - 0.66) / 0.035);
  if (flash > 0.01) {
    const white = Math.exp(-s / 0.04);
    ctx.fillStyle = `rgba(${200 + 55 * white},${30 + 200 * white},${20 + 200 * white},${Math.min(0.8, flash) * fade})`;
    ctx.fillRect(0, 0, w, h);
  }
  vignette(ctx, w, h, 0.8 * fade);
}

// ---------- the windscreen crack ----------
/** Rays from a point near the middle, and rings of cracks joining them. Made once per scare. */
function makeCrack(ui, seed) {
  const { w, h } = ui;
  const x = w * (0.42 + hash(seed) * 0.16);
  const y = h * (0.38 + hash(seed + 1) * 0.14);
  const n = 15;
  const rays = [];
  const far = Math.hypot(w, h) * 0.75;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (hash(seed + i * 3) - 0.5) * 0.35;
    const len = far * (0.35 + hash(seed + i * 5) * 0.65);
    const pts = [[x, y]];
    let px = x;
    let py = y;
    for (let k = 1; k <= 9; k++) {
      const r = (k / 9) * len;
      const aa = a + (hash(seed + i * 11 + k) - 0.5) * 0.18;
      px = x + Math.cos(aa) * r;
      py = y + Math.sin(aa) * r;
      pts.push([px, py]);
    }
    rays.push({ a, len, pts });
  }
  const m = Math.min(w, h);
  const rings = [0.05, 0.11, 0.19, 0.3].map((r, j) => r * m * (0.9 + hash(seed + 90 + j) * 0.3));
  return { x, y, rays, rings, seed };
}

function windscreen(ctx, s) {
  if (!crack) return;
  const { x, y, rays, rings, seed } = crack;
  const grow = clamp01(s / 0.07); // the crack runs out in a blink
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const pass of [0, 1]) {
    // a dark edge under a pale line, so it reads on light and dark
    ctx.strokeStyle = pass ? 'rgba(235,240,250,0.75)' : 'rgba(0,0,0,0.55)';
    ctx.lineWidth = pass ? 1.4 : 3;
    for (const r of rays) {
      const k = Math.max(1, Math.round(grow * (r.pts.length - 1)));
      ctx.beginPath();
      ctx.moveTo(r.pts[0][0], r.pts[0][1]);
      for (let i = 1; i <= k; i++) ctx.lineTo(r.pts[i][0], r.pts[i][1]);
      ctx.stroke();
    }
    // the rings: short jagged links between neighbouring rays
    rings.forEach((rad, j) => {
      if (grow < 0.3 + j * 0.15) return;
      ctx.beginPath();
      for (let i = 0; i < rays.length; i++) {
        const a = rays[i];
        const b = rays[(i + 1) % rays.length];
        if (a.len < rad || b.len < rad || hash(seed + i * 7 + j) < 0.2) continue;
        const ra = rad * (0.9 + hash(seed + i + j * 13) * 0.2);
        const rb = rad * (0.9 + hash(seed + i + 1 + j * 13) * 0.2);
        const mid = (a.a + (b.a < a.a ? b.a + TAU : b.a)) / 2;
        ctx.moveTo(x + Math.cos(a.a) * ra, y + Math.sin(a.a) * ra);
        ctx.lineTo(x + Math.cos(mid) * rad * 0.94, y + Math.sin(mid) * rad * 0.94);
        ctx.lineTo(x + Math.cos(b.a) * rb, y + Math.sin(b.a) * rb);
      }
      ctx.stroke();
    });
  }
  // the crushed spot where it hit
  const g = ctx.createRadialGradient(x, y, 0, x, y, rings[0] * 0.8);
  g.addColorStop(0, 'rgba(240,245,255,0.55)');
  g.addColorStop(1, 'rgba(240,245,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rings[0] * 0.8, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// ---------- the hands ----------
/** Two skeletal hands reaching in from the bottom corners, fingers clawing. */
function hands(ctx, w, h, s) {
  const grow = 1 - (1 - clamp01((s - 0.08) / 0.45)) ** 2;
  if (grow <= 0) return;
  const m = Math.min(w, h);
  const size = m * 0.42;
  for (const side of [-1, 1]) {
    const ex = w / 2 + side * (w / 2 + size * 0.4); // the elbow, off screen
    const ey = h + size * 0.5;
    const tx = w / 2 + side * w * 0.3; // where the wrist reaches to
    const ty = h - m * 0.3;
    const wx = ex + (tx - ex) * grow;
    const wy = ey + (ty - ey) * grow;
    const ang = Math.atan2(ty - ey, tx - ex) + side * 0.25 * Math.sin(s * 3);
    hand(ctx, ex, ey, wx, wy, ang, size, side, s);
  }
}

function bone(ctx, x0, y0, x1, y1, wd) {
  ctx.strokeStyle = '#1a140c';
  ctx.lineWidth = wd + 3;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.strokeStyle = '#cbbf9c';
  ctx.lineWidth = wd;
  ctx.stroke();
  ctx.fillStyle = '#ddd2b2';
  for (const [x, y] of [[x0, y0], [x1, y1]]) {
    ctx.beginPath();
    ctx.arc(x, y, wd * 0.62, 0, TAU);
    ctx.fill();
  }
}

function hand(ctx, ex, ey, wx, wy, ang, size, side, s) {
  ctx.save();
  ctx.lineCap = 'round';
  const px = -Math.sin(ang);
  const py = Math.cos(ang);
  // the two forearm bones
  bone(ctx, ex - px * size * 0.06, ey - py * size * 0.06, wx - px * size * 0.05, wy - py * size * 0.05, size * 0.055);
  bone(ctx, ex + px * size * 0.07, ey + py * size * 0.07, wx + px * size * 0.06, wy + py * size * 0.06, size * 0.045);
  // four fingers: a long palm bone, then three joints curling in
  for (let k = 0; k < 4; k++) {
    const o = (k - 1.5) * size * 0.075;
    const bx = wx + px * o;
    const by = wy + py * o;
    let a = ang + (k - 1.5) * 0.16;
    let x = bx + Math.cos(a) * size * 0.32;
    let y = by + Math.sin(a) * size * 0.32;
    bone(ctx, bx, by, x, y, size * 0.034);
    const curl = side * (0.28 + 0.2 * Math.sin(s * 9 + k * 1.3));
    for (const len of [0.17, 0.12, 0.09]) {
      a += curl;
      const nx = x + Math.cos(a) * size * len;
      const ny = y + Math.sin(a) * size * len;
      bone(ctx, x, y, nx, ny, size * 0.028);
      x = nx;
      y = ny;
    }
  }
  // the thumb
  let a = ang - side * 0.95;
  let x = wx - px * side * size * 0.1;
  let y = wy - py * side * size * 0.1;
  for (const len of [0.2, 0.13, 0.1]) {
    const nx = x + Math.cos(a) * size * len;
    const ny = y + Math.sin(a) * size * len;
    bone(ctx, x, y, nx, ny, size * 0.032);
    x = nx;
    y = ny;
    a += side * 0.35;
  }
  ctx.restore();
}

// ---------- the dead driver ----------
/** The skull in its helmet, centred at (0, 0), R = half the helmet's width. s = seconds into the scare. */
function head(ctx, R, s) {
  const jaw = clamp01(s / 0.4); // the jaw keeps dropping
  const drop = R * 0.42 * jaw;
  const burn = 0.8 + 0.2 * Math.sin(s * 41) * Math.sin(s * 17);

  // a red glow around it in the dark
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, R * 0.7, 0, 0, R * 1.5);
  halo.addColorStop(0, `rgba(200,20,10,${0.14 * burn})`);
  halo.addColorStop(1, 'rgba(200,10,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.5, 0, TAU);
  ctx.fill();
  ctx.restore();

  // ---- the skull ----
  const bone = (x0, y0, r) => {
    const g = ctx.createRadialGradient(x0 - r * 0.25, y0 - r * 0.35, r * 0.05, x0, y0, r * 1.05);
    g.addColorStop(0, '#efe6cc');
    g.addColorStop(0.55, '#c4b48c');
    g.addColorStop(1, '#5e5038');
    return g;
  };
  // the dark of the open mouth, behind the teeth
  ctx.fillStyle = '#060202';
  ctx.beginPath();
  ctx.ellipse(0, R * 0.36 + drop * 0.5, R * 0.34, R * 0.1 + drop * 0.55, 0, 0, TAU);
  ctx.fill();
  // the jaw, hanging open (the chin bar of the helmet is gone)
  const jawP = new Path2D();
  jawP.moveTo(-R * 0.47, R * 0.08);
  jawP.lineTo(-R * 0.44, R * 0.46 + drop);
  jawP.quadraticCurveTo(-R * 0.36, R * 0.74 + drop, 0, R * 0.78 + drop);
  jawP.quadraticCurveTo(R * 0.36, R * 0.74 + drop, R * 0.44, R * 0.46 + drop);
  jawP.lineTo(R * 0.47, R * 0.08);
  jawP.lineTo(R * 0.39, R * 0.1);
  jawP.lineTo(R * 0.33, R * 0.4 + drop);
  jawP.lineTo(-R * 0.33, R * 0.4 + drop);
  jawP.lineTo(-R * 0.39, R * 0.1);
  jawP.closePath();
  ctx.fillStyle = bone(0, R * 0.55 + drop, R * 0.6);
  ctx.fill(jawP);
  ctx.strokeStyle = 'rgba(30,20,10,0.6)';
  ctx.lineWidth = Math.max(1, R * 0.012);
  ctx.stroke(jawP);
  teeth(ctx, R, R * 0.42 + drop, -1);
  // cranium and cheekbones down to the upper teeth
  const face = new Path2D();
  face.moveTo(-R * 0.6, -R * 0.2);
  face.quadraticCurveTo(-R * 0.62, -R * 0.78, 0, -R * 0.8);
  face.quadraticCurveTo(R * 0.62, -R * 0.78, R * 0.6, -R * 0.2);
  face.quadraticCurveTo(R * 0.6, R * 0.12, R * 0.42, R * 0.2);
  face.quadraticCurveTo(R * 0.36, R * 0.3, R * 0.32, R * 0.32);
  face.lineTo(-R * 0.32, R * 0.32);
  face.quadraticCurveTo(-R * 0.36, R * 0.3, -R * 0.42, R * 0.2);
  face.quadraticCurveTo(-R * 0.6, R * 0.12, -R * 0.6, -R * 0.2);
  face.closePath();
  ctx.fillStyle = bone(0, -R * 0.2, R * 0.75);
  ctx.fill(face);
  ctx.save();
  ctx.clip(face);
  // hollow cheeks and cracks in the bone
  for (const d of [-1, 1]) {
    const g = ctx.createRadialGradient(d * R * 0.36, R * 0.14, 0, d * R * 0.36, R * 0.14, R * 0.24);
    g.addColorStop(0, 'rgba(40,28,14,0.6)');
    g.addColorStop(1, 'rgba(40,28,14,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-R, -R, R * 2, R * 2);
  }
  const grime = ctx.createRadialGradient(0, -R * 0.25, R * 0.25, 0, 0, R * 0.8);
  grime.addColorStop(0, 'rgba(50,36,20,0)');
  grime.addColorStop(1, 'rgba(50,36,20,0.55)');
  ctx.fillStyle = grime;
  ctx.fillRect(-R, -R, R * 2, R * 2);
  ctx.strokeStyle = 'rgba(30,20,10,0.75)';
  ctx.lineWidth = Math.max(1, R * 0.012);
  for (let c = 0; c < 5; c++) {
    let x = (hash(c + 3) - 0.5) * R * 0.9;
    let y = -R * (0.35 + hash(c + 8) * 0.35);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += (hash(c * 9 + k) - 0.5) * R * 0.14;
      y += R * 0.05 + hash(c * 5 + k) * R * 0.04;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  // eye sockets, slanted down to the nose: deep black, with a red fire far inside
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.translate(d * R * 0.26, -R * 0.12);
    ctx.rotate(d * 0.22);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.2);
    g.addColorStop(0, '#000');
    g.addColorStop(0.75, '#070302');
    g.addColorStop(1, 'rgba(40,24,10,0.9)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.19, R * 0.15, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ex = d * R * 0.25;
    const ey = -R * 0.1;
    const fire = ctx.createRadialGradient(ex, ey, 0, ex, ey, R * 0.13);
    fire.addColorStop(0, `rgba(255,235,200,${burn})`);
    fire.addColorStop(0.25, `rgba(255,60,20,${burn})`);
    fire.addColorStop(1, 'rgba(160,0,0,0)');
    ctx.fillStyle = fire;
    ctx.fillRect(ex - R * 0.13, ey - R * 0.13, R * 0.26, R * 0.26);
    ctx.restore();
  }
  // the nose hole
  ctx.fillStyle = '#0a0503';
  ctx.beginPath();
  ctx.moveTo(0, R * 0.02);
  ctx.quadraticCurveTo(-R * 0.1, R * 0.15, -R * 0.06, R * 0.2);
  ctx.lineTo(0, R * 0.16);
  ctx.lineTo(R * 0.06, R * 0.2);
  ctx.quadraticCurveTo(R * 0.1, R * 0.15, 0, R * 0.02);
  ctx.fill();
  // upper teeth
  teeth(ctx, R, R * 0.3, 1);

  // ---- the helmet: a dome and two cheek pieces, the visor smashed, the chin bar torn off ----
  const shell = new Path2D();
  shell.ellipse(0, -R * 0.1, R, R * 1.0, 0, 0, TAU);
  const open = new Path2D();
  open.moveTo(-R * 0.68, R * 0.7);
  open.lineTo(-R * 0.68, -R * 0.32);
  open.quadraticCurveTo(-R * 0.68, -R * 0.52, -R * 0.48, -R * 0.52);
  open.lineTo(R * 0.48, -R * 0.52);
  open.quadraticCurveTo(R * 0.68, -R * 0.52, R * 0.68, -R * 0.32);
  open.lineTo(R * 0.68, R * 0.7);
  open.closePath();
  const both = new Path2D();
  both.addPath(shell);
  both.addPath(open);
  ctx.save();
  ctx.beginPath();
  // the bottom edge of the cheek pieces, ripped
  ctx.moveTo(-R * 1.2, -R * 1.3);
  ctx.lineTo(R * 1.2, -R * 1.3);
  ctx.lineTo(R * 1.2, R * 0.5);
  for (let i = 0; i <= 10; i++) ctx.lineTo(R * (1.2 - i * 0.24), R * (0.46 + (i % 2 ? 0.06 : -0.02) + hash(i + 60) * 0.05));
  ctx.closePath();
  ctx.clip();
  const g = ctx.createRadialGradient(-R * 0.35, -R * 0.7, R * 0.1, 0, -R * 0.1, R * 1.1);
  g.addColorStop(0, '#9a2018');
  g.addColorStop(0.45, '#5a0e0a');
  g.addColorStop(1, '#140202');
  ctx.fillStyle = g;
  ctx.fill(both, 'evenodd');
  ctx.save();
  ctx.clip(both, 'evenodd');
  // a racing stripe over the dome, scratched
  ctx.fillStyle = 'rgba(200,190,170,0.55)';
  ctx.fillRect(-R * 0.09, -R * 1.2, R * 0.18, R * 0.7);
  // scrapes and chips down to the black shell
  ctx.strokeStyle = 'rgba(10,2,2,0.7)';
  ctx.lineWidth = Math.max(1, R * 0.014);
  for (let i = 0; i < 9; i++) {
    const x = (hash(i + 20) - 0.5) * R * 1.8;
    const y = -R * (0.2 + hash(i + 30) * 0.9);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + R * (0.1 + hash(i + 40) * 0.25), y + R * (hash(i + 50) - 0.5) * 0.12);
    ctx.stroke();
  }
  // a shine on the dome
  ctx.strokeStyle = 'rgba(255,200,190,0.25)';
  ctx.lineWidth = R * 0.05;
  ctx.beginPath();
  ctx.arc(0, -R * 0.1, R * 0.86, -2.6, -1.9);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  // the shell's edge
  ctx.save();
  ctx.beginPath();
  ctx.rect(-R * 1.2, -R * 1.3, R * 2.4, R * 1.77);
  ctx.clip();
  ctx.strokeStyle = '#0a0202';
  ctx.lineWidth = R * 0.03;
  ctx.stroke(shell);
  ctx.restore();
  // a rim around the face opening
  ctx.strokeStyle = '#0a0202';
  ctx.lineWidth = R * 0.04;
  ctx.beginPath();
  ctx.moveTo(-R * 0.68, R * 0.48);
  ctx.lineTo(-R * 0.68, -R * 0.32);
  ctx.quadraticCurveTo(-R * 0.68, -R * 0.52, -R * 0.48, -R * 0.52);
  ctx.lineTo(R * 0.48, -R * 0.52);
  ctx.quadraticCurveTo(R * 0.68, -R * 0.52, R * 0.68, -R * 0.32);
  ctx.lineTo(R * 0.68, R * 0.48);
  ctx.stroke();
  // what is left of the visor: dark glass shards hanging from the brow
  for (let i = 0; i < 6; i++) {
    const x0 = -R * 0.6 + i * R * 0.24 + (hash(i + 70) - 0.5) * R * 0.06;
    const ww = R * (0.1 + hash(i + 71) * 0.1);
    const len = R * (0.06 + hash(i + 72) * (i === 0 || i === 5 ? 0.32 : 0.12));
    ctx.fillStyle = 'rgba(30,38,48,0.75)';
    ctx.beginPath();
    ctx.moveTo(x0, -R * 0.52);
    ctx.lineTo(x0 + ww, -R * 0.52);
    ctx.lineTo(x0 + ww * (0.3 + hash(i + 73) * 0.5), -R * 0.52 + len);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,220,240,0.5)';
    ctx.lineWidth = Math.max(1, R * 0.008);
    ctx.stroke();
  }

  // blood running from the helmet's edges and the teeth
  ctx.fillStyle = '#6a0604';
  const run = clamp01(s / 0.9);
  for (let i = 0; i < 9; i++) {
    const x = (i < 4 ? -1 : i < 8 ? 1 : 0) * R * (0.5 + hash(i + 80) * 0.15) + (i === 8 ? (hash(i) - 0.5) * R * 0.4 : 0);
    const y = i === 8 ? R * 0.34 : R * (0.48 + hash(i + 81) * 0.05);
    const wd = R * (0.01 + hash(i + 82) * 0.012);
    const len = R * (0.15 + hash(i + 83) * 0.4) * run;
    ctx.beginPath();
    ctx.moveTo(x - wd, y);
    ctx.lineTo(x - wd * 0.6, y + len);
    ctx.arc(x, y + len, wd * 0.9, Math.PI, 0, true);
    ctx.lineTo(x + wd, y);
    ctx.closePath();
    ctx.fill();
  }
}

/** A row of teeth along y (dir 1 = hanging down from the upper jaw, -1 = standing up from the lower one). */
function teeth(ctx, R, y, dir) {
  const n = 8;
  const half = R * 0.31;
  const tw = (half * 2) / n;
  for (let i = 0; i < n; i++) {
    if (dir < 0 && (i === 2 || i === 6)) continue; // two knocked out
    const x = -half + i * tw;
    const th = R * (0.08 + hash(i * 3 + (dir > 0 ? 1 : 5)) * 0.03) * (i === 0 || i === n - 1 ? 0.7 : 1);
    ctx.fillStyle = hash(i + (dir > 0 ? 11 : 17)) > 0.8 ? '#a89060' : '#e4d8b8';
    ctx.strokeStyle = '#2a1e10';
    ctx.lineWidth = Math.max(1, R * 0.01);
    ctx.beginPath();
    ctx.roundRect(x + tw * 0.06, dir > 0 ? y - th * 0.3 : y - th * 0.7, tw * 0.88, th, tw * 0.25);
    ctx.fill();
    ctx.stroke();
  }
}
