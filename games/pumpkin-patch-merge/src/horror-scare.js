// Horror-only: the jump scare when the patch overflows. A short quiet moment while the board shudders and the
// screen goes dark, then the patch's rotten jack-o'-lantern lunges at the screen with a shriek, an orange flash and
// a hard shake: a huge rotting pumpkin head, mould on its ribs, fire in its slanted eyes, a jagged mouth tearing
// open with pulp and seeds drooling out, while black roots grow in from the edges of the screen to take you. It
// sinks into the dark, and only then does the "LOST" card come up. main.js calls begin(), hold() and draw()
// through one-line `if (HORROR) ...` hooks, so the normal game never runs any of this. Sizes are CSS pixels.

import * as NightSound from './horror-sound.js';
import { HORROR } from './theme.js';

export const SCARE_AT = 0.45; // seconds after the patch overflowed
const LUNGE = 0.14;
const HOLD_END = 1.0;
const FADE_END = 1.35;
export const RESULT_AT = SCARE_AT + FADE_END + 0.05; // the LOST card

const TAU = Math.PI * 2;
let st = 0; // seconds since the loss
let screamed = false;
let stung = false;
let active = false;

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));

// The first time the face is drawn the browser sets up its gradients / blur on the GPU, which can stall one frame
// for a few hundred ms. Draw a whole scare frame once on a hidden canvas soon after the page loads, so the scare
// itself runs smoothly.
if (HORROR && typeof document !== 'undefined') {
  setTimeout(() => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const ui = { w: window.innerWidth, h: window.innerHeight };
    const c = document.createElement('canvas');
    c.width = Math.round(ui.w * dpr);
    c.height = Math.round(ui.h * dpr);
    const x = c.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    scene(x, ui, 0.1);
    x.getImageData(0, 0, 1, 1); // makes the browser really draw it now
  }, 1500);
}

/** At the loss (main.js checkEnd). */
export function begin() {
  st = 0;
  screamed = false;
  stung = false;
  active = true;
}

/** Every update while a lost level is ending. Returns true while the result card must wait. */
export function hold(dt) {
  st += dt;
  if (!screamed && st >= SCARE_AT) {
    screamed = true;
    NightSound.scream();
  }
  if (st < RESULT_AT) return true;
  if (!stung) {
    stung = true;
    NightSound.lost();
  }
  return false;
}

/** Over the board and the top bar, under the cards. `ending` is main.js's ending state (null while playing). */
export function draw(ctx, ui, ending) {
  if (!ending || ending.kind === 'won' || !active) return;
  const { w, h } = ui;
  if (st >= RESULT_AT) {
    // the dark the head sank into lifts a little behind the LOST card
    ctx.fillStyle = `rgba(0,0,0,${0.82 - 0.4 * clamp01((st - RESULT_AT) / 0.8)})`;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (st < SCARE_AT) {
    // the calm before: the lanterns seem to go out
    ctx.fillStyle = `rgba(0,0,0,${0.5 * clamp01(st / SCARE_AT)})`;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  scene(ctx, ui, st - SCARE_AT);
}

/** One frame of the scare, s seconds after it hit. */
function scene(ctx, ui, s) {
  const { w, h } = ui;
  if (s >= FADE_END) {
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const fade = s < HOLD_END ? 1 : 1 - (s - HOLD_END) / (FADE_END - HOLD_END);
  ctx.fillStyle = `rgba(0,0,0,${0.5 + 0.45 * clamp01(s / 0.05)})`;
  ctx.fillRect(0, 0, w, h);

  // lunge: from small to too big, a quick settle, then a slow push in
  let scale;
  if (s < LUNGE) scale = 0.3 + 0.9 * (1 - (1 - s / LUNGE) ** 3);
  else if (s < LUNGE + 0.16) scale = 1.2 - 0.2 * ((s - LUNGE) / 0.16);
  else scale = 1 + (s - LUNGE - 0.16) * 0.09;
  // shake: hard at first, calming down
  const amp = Math.min(w, h) * 0.035 * (s < 0.6 ? 1 : Math.max(0.15, 1 - (s - 0.6) * 1.6));
  const cx = w / 2 + (Math.random() * 2 - 1) * amp;
  const cy = h * 0.5 + (Math.random() * 2 - 1) * amp;
  const R = Math.min(w * (h > w ? 0.5 : 0.36), h * 0.46) * scale; // half the head's width

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((Math.random() * 2 - 1) * 0.02 * (s < 0.6 ? 1 : 0.3));
  head(ctx, R, s);
  ctx.restore();
  roots(ctx, w, h, s);
  if (fade < 1) {
    ctx.fillStyle = `rgba(0,0,0,${0.85 * (1 - fade)})`;
    ctx.fillRect(0, 0, w, h);
  }
  // fire-orange flash on the hit, two smaller ones after it
  const flash = 0.7 * Math.exp(-s / 0.09) + 0.3 * Math.exp(-Math.abs(s - 0.42) / 0.04) + 0.22 * Math.exp(-Math.abs(s - 0.68) / 0.035);
  if (flash > 0.01) {
    ctx.fillStyle = `rgba(215,60,8,${Math.min(0.8, flash) * fade})`;
    ctx.fillRect(0, 0, w, h);
  }
  // scorched edges
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(50,10,0,0)');
  v.addColorStop(1, `rgba(30,6,0,${0.8 * fade})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

/** Black roots with thorns growing in from the edges of the screen, reaching for the middle. */
function roots(ctx, w, h, s) {
  const grow = 1 - (1 - clamp01(s / 0.55)) ** 2;
  const m = Math.min(w, h);
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const side = i % 3; // 0 bottom, 1 left, 2 right
    const k = hash(i + 7);
    let x0;
    let y0;
    let dx;
    let dy;
    if (side === 0) [x0, y0, dx, dy] = [w * (0.08 + k * 0.84), h + m * 0.02, (w / 2 - w * (0.08 + k * 0.84)) * 0.5, -h * 0.5];
    else if (side === 1) [x0, y0, dx, dy] = [-m * 0.02, h * (0.25 + k * 0.7), w * 0.36, (h * 0.5 - h * (0.25 + k * 0.7)) * 0.6];
    else [x0, y0, dx, dy] = [w + m * 0.02, h * (0.25 + k * 0.7), -w * 0.36, (h * 0.5 - h * (0.25 + k * 0.7)) * 0.6];
    const len = (0.55 + hash(i + 17) * 0.45) * grow;
    if (len <= 0.01) continue;
    const wig = m * (0.04 + hash(i + 27) * 0.05);
    const w0 = m * (0.035 + hash(i + 37) * 0.03);
    const N = 22;
    let px = x0;
    let py = y0;
    for (let j = 1; j <= N; j++) {
      const u = (j / N) * len;
      // a wavy reach, wriggling as it grows
      const off = Math.sin(u * 9 + i * 2 + s * 6) * wig * u;
      const nx = -dy;
      const ny = dx;
      const nl = Math.hypot(nx, ny) || 1;
      const x = x0 + dx * u + (nx / nl) * off;
      const y = y0 + dy * u + (ny / nl) * off;
      const lw = Math.max(1, w0 * (1 - j / (N + 2)));
      ctx.strokeStyle = j % 4 ? '#0b0703' : '#170f06';
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,110,30,0.35)';
      ctx.lineWidth = Math.max(1, lw * 0.18);
      ctx.beginPath();
      ctx.moveTo(px - (nx / nl) * lw * 0.35, py - (ny / nl) * lw * 0.35);
      ctx.lineTo(x - (nx / nl) * lw * 0.35, y - (ny / nl) * lw * 0.35);
      ctx.stroke();
      // a thorn now and then
      if (j % 5 === 2) {
        const d = j % 10 === 2 ? 1 : -1;
        const tl = w0 * 1.4 * (1 - j / N);
        ctx.fillStyle = '#0d0904';
        ctx.beginPath();
        ctx.moveTo(x - (dx / Math.hypot(dx, dy)) * tl * 0.5, y - (dy / Math.hypot(dx, dy)) * tl * 0.5);
        ctx.lineTo(x + (nx / nl) * tl * d, y + (ny / nl) * tl * d);
        ctx.lineTo(x + (dx / Math.hypot(dx, dy)) * tl * 0.5, y + (dy / Math.hypot(dx, dy)) * tl * 0.5);
        ctx.closePath();
        ctx.fill();
      }
      px = x;
      py = y;
    }
  }
}

/** The rotten jack-o'-lantern, centred at (0, 0), R = half its width. s = seconds into the scare. */
function head(ctx, R, s) {
  const H = R * 0.82; // half its height
  const jaw = clamp01(s / 0.45); // the mouth keeps tearing open
  const fire = 0.8 + 0.2 * Math.sin(s * 37) * Math.sin(s * 13);

  // the glow of the fire inside, spilling into the dark around it
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, R * 0.8, 0, 0, R * 1.35);
  halo.addColorStop(0, `rgba(255,90,10,${0.1 * fire})`);
  halo.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.35, 0, TAU);
  ctx.fill();
  ctx.restore();

  // the stalk: dry, bent and split, with a dead tendril curling off it
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2a1d0c';
  ctx.lineWidth = R * 0.14;
  ctx.beginPath();
  ctx.moveTo(0, -H * 0.9);
  ctx.quadraticCurveTo(R * 0.02, -H * 1.22, R * 0.2, -H * 1.34);
  ctx.stroke();
  ctx.strokeStyle = '#140e06';
  ctx.lineWidth = R * 0.025;
  ctx.beginPath();
  ctx.moveTo(R * 0.05, -H * 1.15);
  for (let i = 0; i <= 16; i++) {
    const a = i * 0.55;
    const rr = R * (0.16 - i * 0.008);
    ctx.lineTo(-R * 0.12 + Math.cos(a) * rr - i * R * 0.012, -H * 1.2 + Math.sin(a) * rr);
  }
  ctx.stroke();

  // ribbed, rotting body: outer lobes first
  const body = new Path2D();
  body.ellipse(0, 0, R, H, 0, 0, TAU);
  for (const k of [-0.6, 0.6, -0.3, 0.3, 0]) {
    const a = Math.abs(k);
    const rx = R * (0.45 - a * 0.05);
    const ry = H * (1 - a * 0.13);
    const g = ctx.createRadialGradient(k * R - R * 0.08, -H * 0.4, R * 0.04, k * R, 0, ry * 1.05);
    g.addColorStop(0, '#8e4214');
    g.addColorStop(0.4, '#5a2509');
    g.addColorStop(0.8, '#2a0f04');
    g.addColorStop(1, '#0e0501');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(k * R, 0, rx, ry, 0, 0, TAU);
    ctx.fill();
  }
  ctx.save();
  ctx.clip(body);
  // dark grooves between the lobes
  ctx.strokeStyle = 'rgba(20,6,0,0.6)';
  ctx.lineWidth = R * 0.03;
  for (const k of [-0.45, -0.15, 0.15, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(k * R * 0.6, -H);
    ctx.quadraticCurveTo(k * R * 1.6, 0, k * R * 0.6, H);
    ctx.stroke();
  }
  // rot: black sunken spots with a fuzzy grey-green mould rim
  for (let i = 0; i < 12; i++) {
    const x = (hash(i + 50) - 0.5) * R * 1.8;
    const y = (hash(i + 60) - 0.45) * H * 1.8;
    const r = R * (0.05 + hash(i + 70) * 0.1);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(8,4,1,0.9)');
    g.addColorStop(0.55, 'rgba(20,12,4,0.75)');
    g.addColorStop(0.8, 'rgba(75,85,55,0.22)');
    g.addColorStop(1, 'rgba(70,80,50,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const rot = ctx.createLinearGradient(0, H * 0.3, 0, H);
  rot.addColorStop(0, 'rgba(15,6,0,0)');
  rot.addColorStop(1, 'rgba(15,6,0,0.85)');
  ctx.fillStyle = rot;
  ctx.fillRect(-R, H * 0.3, R * 2, H * 0.7);
  // cracks; the big ones split open as the jaw tears, with the fire showing through
  for (let c = 0; c < 8; c++) {
    const big = c < 3;
    const crack = new Path2D();
    let x = big ? (c - 1) * R * 0.5 : (hash(c + 80) - 0.5) * R * 1.6;
    let y = big ? H * 0.75 : (hash(c + 90) - 0.5) * H * 1.5;
    crack.moveTo(x, y);
    const steps = big ? 3 + Math.round(5 * jaw) : 6;
    for (let k = 0; k < steps; k++) {
      x += (hash(c * 9 + k) - 0.5) * R * 0.14;
      y += big ? -H * 0.11 : (hash(c * 7 + k + 3) - 0.3) * H * 0.1;
      crack.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(10,3,0,0.9)';
    ctx.lineWidth = Math.max(1, R * (big ? 0.022 : 0.009));
    ctx.stroke(crack);
    if (big) {
      ctx.strokeStyle = `rgba(255,${150 + 60 * fire},50,${0.85 * fire})`;
      ctx.lineWidth = Math.max(1, R * 0.008);
      ctx.stroke(crack);
    }
  }
  ctx.restore();

  // carved holes: slanted angry eyes, a nose, a huge jagged mouth that tears open
  const eye = (d) => {
    const e = new Path2D();
    e.moveTo(d * R * 0.1, -H * 0.2);
    e.lineTo(d * R * 0.66, -H * 0.62);
    e.lineTo(d * R * 0.58, -H * 0.0);
    e.closePath();
    return e;
  };
  const eyes = new Path2D();
  for (const d of [-1, 1]) eyes.addPath(eye(d));
  eyes.moveTo(0, -H * 0.02);
  eyes.lineTo(R * 0.09, H * 0.16);
  eyes.lineTo(-R * 0.09, H * 0.16);
  eyes.closePath();
  const mw = R * 0.78;
  const mTop = H * 0.24;
  const mBot = H * (0.62 + 0.42 * jaw);
  // a wide crescent grin, its corners pulled up, the jaw hanging lower and lower
  const corner = mTop - H * 0.1;
  const up = (x) => corner + (mTop + H * 0.06 - corner) * (1 - (x / mw) ** 2);
  const low = (x) => corner + (mBot - corner) * Math.sqrt(Math.max(0, 1 - (x / mw) ** 2));
  const mouth = new Path2D();
  const n = 8;
  mouth.moveTo(-mw, corner);
  // upper edge: teeth hanging down (none in the corners, one broken off)
  for (let i = 0; i < n; i++) {
    const x0 = -mw + (i / n) * mw * 2;
    const x1 = -mw + ((i + 1) / n) * mw * 2;
    const xm = (x0 + x1) / 2;
    const tl = H * (0.09 + hash(i + 3) * 0.07) * (i === 2 || i === n - 3 ? 1.7 : 1);
    if (i > 0 && i < n - 1 && hash(i * 5) > 0.15) mouth.lineTo(xm + (hash(i + 9) - 0.5) * mw * 0.05, up(xm) + tl);
    mouth.lineTo(x1, up(x1));
  }
  // lower edge: teeth sticking up
  for (let i = n; i > 0; i--) {
    const x0 = -mw + (i / n) * mw * 2;
    const x1 = -mw + ((i - 1) / n) * mw * 2;
    const xm = (x0 + x1) / 2;
    const tl = H * (0.07 + hash(i + 33) * 0.06);
    if (i > 1 && i < n && hash(i * 7 + 1) > 0.2) mouth.lineTo(xm, low(xm) - tl);
    mouth.lineTo(x1, low(x1));
  }
  mouth.closePath();
  // dark cut edges
  ctx.fillStyle = '#1a0700';
  ctx.fill(eyes);
  ctx.fill(mouth);
  // the fire inside: white-hot in the eyes, a deep red throat in the mouth
  const inner = (x, y, r) => {
    const g = ctx.createRadialGradient(x, y, r * 0.05, x, y, r);
    g.addColorStop(0, `rgba(255,255,215,${fire})`);
    g.addColorStop(0.35, `rgba(255,210,70,${fire})`);
    g.addColorStop(1, `rgba(230,80,10,${fire})`);
    return g;
  };
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.translate(d * R * 0.45, -H * 0.27);
    ctx.scale(0.82, 0.82);
    ctx.translate(-d * R * 0.45, H * 0.27);
    ctx.clip(eye(d));
    ctx.fillStyle = inner(d * R * 0.42, -H * 0.24, R * 0.36);
    ctx.fillRect(-R, -H, R * 2, H * 1.2);
    ctx.restore();
    // a white-hot point deep in each eye, staring out
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const core = ctx.createRadialGradient(d * R * 0.4, -H * 0.24, 0, d * R * 0.4, -H * 0.24, R * 0.12);
    core.addColorStop(0, `rgba(255,255,255,${fire})`);
    core.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = core;
    ctx.fillRect(d * R * 0.4 - R * 0.12, -H * 0.24 - R * 0.12, R * 0.24, R * 0.24);
    // flames licking up out of the eye
    for (let k = 0; k < 3; k++) {
      const fx = d * R * (0.3 + k * 0.12);
      const fy = -H * (0.38 + k * 0.08);
      const fh = R * (0.16 + 0.08 * Math.sin(s * 23 + k * 2 + d)) * (1 - k * 0.2);
      const fw = R * 0.05;
      const fl = ctx.createLinearGradient(0, fy, 0, fy - fh);
      fl.addColorStop(0, `rgba(255,170,40,${0.75 * fire})`);
      fl.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = fl;
      ctx.beginPath();
      ctx.moveTo(fx - fw, fy);
      ctx.quadraticCurveTo(fx - fw * 0.5, fy - fh * 0.6, fx + Math.sin(s * 17 + k) * fw, fy - fh);
      ctx.quadraticCurveTo(fx + fw * 0.6, fy - fh * 0.5, fx + fw, fy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.save();
  const my = (mTop + mBot) / 2;
  ctx.translate(0, my);
  ctx.scale(0.9, 0.86);
  ctx.translate(0, -my);
  ctx.clip(mouth);
  ctx.fillStyle = inner(0, my, mw * 0.95);
  ctx.fillRect(-mw, mTop - H * 0.2, mw * 2, mBot - mTop + H * 0.4);
  // the black throat opening up in the fire as the jaw drops
  const ty = mTop + (mBot - mTop) * 0.62;
  const ry = (mBot - mTop) * (0.22 + 0.18 * jaw);
  const rx = mw * (0.32 + 0.22 * jaw);
  ctx.translate(0, ty);
  ctx.scale(rx / ry, 1);
  const throat = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
  throat.addColorStop(0, '#000');
  throat.addColorStop(0.6, 'rgba(14,1,0,0.97)');
  throat.addColorStop(1, 'rgba(90,12,0,0)');
  ctx.fillStyle = throat;
  ctx.beginPath();
  ctx.arc(0, 0, ry, 0, TAU);
  ctx.fill();
  ctx.restore();

  // stringy pulp and pale seeds drooling from the teeth, past the chin
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const x = (hash(i + 140) - 0.5) * mw * 1.5;
    const sag = H * (0.15 + hash(i + 150) * 0.25) + H * 0.35 * jaw;
    const top = mTop + H * 0.1;
    const end = top + sag * (1 + (i % 3 === 0 ? 1.6 * jaw : 0));
    ctx.strokeStyle = `rgba(220,150,50,${0.55 + 0.2 * hash(i + 160)})`;
    ctx.lineWidth = Math.max(1, R * 0.012);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x + R * 0.05 * Math.sin(s * 5 + i), (top + end) / 2, x - R * 0.02, end);
    ctx.stroke();
    // a seed stuck at the end
    ctx.fillStyle = '#efe2b8';
    ctx.beginPath();
    ctx.ellipse(x - R * 0.02, end + R * 0.02, R * 0.022, R * 0.035, 0.3, 0, TAU);
    ctx.fill();
  }

  // the fire's light on the inside rim of the cuts, and a wicked glow on the cheeks
  ctx.save();
  ctx.clip(body);
  ctx.globalCompositeOperation = 'lighter';
  const warm = ctx.createRadialGradient(0, H * 0.4, R * 0.2, 0, H * 0.3, R * 1.1);
  warm.addColorStop(0, `rgba(255,110,20,${0.16 * fire})`);
  warm.addColorStop(1, 'rgba(255,80,10,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(-R, -H, R * 2, H * 2);
  ctx.restore();
}
