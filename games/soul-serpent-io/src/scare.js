// Horror only: the lose flow. When the player's serpent dies, the graveyard goes dark and quiet while a low swell
// rises; then the Soul Serpent itself lunges out of the dark at the screen, jaws wide, fangs dripping, slit eyes
// burning, with a hiss and a shriek. It sinks back into the dark, and only then does the dripping LOST card come up.
// Party: the same scare plays at the end of every round, before the round's card (user choice B, 2026-12-09).
// main.js and ui.js reach this through one-line `if (HORROR) ...` hooks, so the classic game never runs it.
// Sizes are CSS pixels. The scare keeps its own clock, moved on by update(dt).
import * as Sound from './sound.js';
import { HORROR } from './theme.js';

const CALM = 0.5; // seconds of dark and swell before the hit
const LUNGE = 0.14; // seconds for the head to fly from far to too close
const HOLD_END = 1.05; // seconds after the hit it stays in your face
const FADE_END = 1.45; // ...and when it has sunk into the dark
export const RESULT_AT = CALM + FADE_END + 0.05; // seconds after the death: the LOST card
const DRIP_TIME = 2.5; // seconds for the drips under LOST to run their full length

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

let t = 0; // seconds since the death
let active = false;
let hit = false;
let stung = false;
let linger = true; // after the scare, keep the screen dark behind the card (false: the HUD's round card shows)

// The first time the head is drawn the browser builds its gradients, which can stall one frame. Draw it once on a
// hidden canvas soon after the page loads, so the scare itself runs smoothly.
if (HORROR && typeof document !== 'undefined') {
  setTimeout(() => {
    const c = document.createElement('canvas');
    c.width = 800;
    c.height = 600;
    const g = c.getContext('2d');
    scene(g, { w: 800, h: 600 }, 0.3);
    g.getImageData(0, 0, 1, 1);
  }, 1500);
}

/**
 * Start the scare: the solo player died, or a party round ended. lingerDark = keep the dark behind the result card
 * afterwards (solo and the last party round); a mid-match party round's card is drawn under the scare, so it clears.
 */
export function begin(lingerDark) {
  t = 0;
  linger = lingerDark;
  active = true;
  hit = false;
  stung = false;
  Sound.scare('swell');
}

/** A new match or the menu: nothing on screen. */
export function reset() {
  active = false;
}

export const isActive = () => active;

/** Every update while a match is on screen. */
export function update(dt) {
  if (!active) return;
  t += dt;
  if (!hit && t >= CALM) {
    hit = true;
    Sound.scare('hit');
  }
  if (!stung && t >= RESULT_AT) {
    stung = true;
    Sound.scare('sting');
  }
  if (!linger && t >= RESULT_AT) active = false; // a party round's scare is done: the round card takes over
}

/** DEV: where the scare is. */
export const state = () => ({ active, t, hit });

/** Over the arena and the HUD, under the result card. */
export function draw(ctx, ui) {
  if (!active) return;
  const { w, h } = ui;
  if (t >= RESULT_AT) {
    if (!linger) return;
    // the dark it sank into lifts a little behind the LOST card
    ctx.fillStyle = `rgba(0,0,0,${0.85 - 0.4 * clamp01((t - RESULT_AT) / 0.8)})`;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (t < CALM) {
    // the calm before: the light drains away, a dark red creeps in from the edges
    const k = clamp01(t / CALM);
    ctx.fillStyle = `rgba(0,0,0,${0.7 * k * k})`;
    ctx.fillRect(0, 0, w, h);
    vignette(ctx, w, h, 0.5 * k);
    return;
  }
  scene(ctx, ui, t - CALM);
}

/**
 * Horror's LOST card title: blood running down from the letters, longer as the card stays up. Draw it over the
 * title the card already drew; (x, y) = the title's centre, size = its font size.
 */
export function drips(ctx, str, x, y, size) {
  const k = clamp01((t - RESULT_AT) / DRIP_TIME);
  ctx.save();
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  const width = ctx.measureText(str).width;
  ctx.fillStyle = '#8a0c0c';
  const n = 9;
  for (let i = 0; i < n; i++) {
    const dx = x - width / 2 + width * (0.06 + (0.88 * (i + hash(i) * 0.6)) / n);
    const wd = size * (0.035 + hash(i + 10) * 0.035);
    const len = size * (0.2 + hash(i + 20) * 0.45) * (1 - (1 - k) ** 2);
    const top = y + size * 0.3;
    ctx.beginPath();
    ctx.moveTo(dx - wd, top);
    ctx.lineTo(dx - wd * 0.6, top + len);
    ctx.arc(dx, top + len, wd * 0.9, Math.PI, 0, true);
    ctx.lineTo(dx + wd, top);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function vignette(ctx, w, h, a) {
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(30,0,0,0)');
  v.addColorStop(1, `rgba(25,0,0,${a})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

/** One frame of the scare, s seconds after the hit. */
function scene(ctx, ui, s) {
  const { w, h } = ui;
  if (s >= FADE_END) {
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const fade = s < HOLD_END ? 1 : 1 - (s - HOLD_END) / (FADE_END - HOLD_END);
  ctx.fillStyle = `rgba(0,0,0,${0.7 + 0.25 * clamp01(s / 0.05)})`;
  ctx.fillRect(0, 0, w, h);
  // lunge: from far to too close, a quick settle, then a slow push in
  let scale;
  if (s < LUNGE) scale = 0.2 + 1.05 * (1 - (1 - s / LUNGE) ** 3);
  else if (s < LUNGE + 0.16) scale = 1.25 - 0.25 * ((s - LUNGE) / 0.16);
  else scale = 1 + (s - LUNGE - 0.16) * 0.12;
  const amp = Math.min(w, h) * 0.03 * (s < 0.6 ? 1 : Math.max(0.15, 1 - (s - 0.6) * 1.6));
  const R = Math.min(w * (h > w ? 0.44 : 0.32), h * 0.4) * scale; // half the head's width
  ctx.save();
  ctx.translate(w / 2 + (Math.random() * 2 - 1) * amp, h * 0.44 + (Math.random() * 2 - 1) * amp);
  ctx.rotate((Math.random() * 2 - 1) * 0.02 + Math.sin(s * 5) * 0.03);
  serpent(ctx, R, s);
  ctx.restore();
  if (fade < 1) {
    ctx.fillStyle = `rgba(0,0,0,${0.9 * (1 - fade)})`;
    ctx.fillRect(0, 0, w, h);
  }
  // a white-red flash on the hit, a smaller one as it snaps its jaws
  const flash = 0.8 * Math.exp(-s / 0.08) + 0.25 * Math.exp(-Math.abs(s - 0.45) / 0.04);
  if (flash > 0.01) {
    const white = Math.exp(-s / 0.05);
    ctx.fillStyle = `rgba(${180 + 75 * white},${20 + 235 * white},${20 + 235 * white},${Math.min(0.75, flash) * fade})`;
    ctx.fillRect(0, 0, w, h);
  }
  vignette(ctx, w, h, 0.8 * fade);
}

// ---------- the Soul Serpent, head on ----------
const SCALE_DARK = '#030504';

function hide(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.5, r * 0.1, x, y, r * 1.2);
  g.addColorStop(0, '#3c4a3a');
  g.addColorStop(0.5, '#18211a');
  g.addColorStop(1, SCALE_DARK);
  return g;
}

/** Centred at (0, 0), R = half the head's width, s = seconds into the scare. */
function serpent(ctx, R, s) {
  const drop = R * 0.5 * clamp01(s / 0.35) + R * 0.06 * Math.sin(s * 7); // the jaw gapes, then breathes
  // a blood-red glow around it in the dark
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, R * 0.6, 0, 0, R * 1.7);
  halo.addColorStop(0, 'rgba(150,10,20,0.22)');
  halo.addColorStop(1, 'rgba(150,10,20,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, R * 1.7, 0, TAU);
  ctx.fill();
  ctx.restore();
  neck(ctx, R);
  throat(ctx, R, drop);
  lowerJaw(ctx, R, drop);
  tongue(ctx, R, drop, s);
  upperHead(ctx, R);
  fangs(ctx, R, s);
  eyes(ctx, R, s);
}

/** The body rising from the bottom of the screen up to the head, with pale belly plates. */
function neck(ctx, R) {
  ctx.fillStyle = hide(ctx, 0, R * 1.6, R * 1.4);
  ctx.beginPath();
  ctx.moveTo(-R * 0.72, 0);
  ctx.quadraticCurveTo(-R * 0.8, R * 1.6, -R * 1.15, R * 3.5);
  ctx.lineTo(R * 1.15, R * 3.5);
  ctx.quadraticCurveTo(R * 0.8, R * 1.6, R * 0.72, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,150,120,0.22)';
  ctx.lineWidth = R * 0.025;
  for (let i = 0; i < 10; i++) {
    const y = R * (0.75 + i * 0.3);
    const half = R * (0.42 + i * 0.03);
    ctx.beginPath();
    ctx.moveTo(-half, y);
    ctx.quadraticCurveTo(0, y + R * 0.1, half, y);
    ctx.stroke();
  }
}

/** The open mouth: a deep red throat with a fire far down inside. */
function throat(ctx, R, drop) {
  const cy = R * 0.08 + drop * 0.5;
  const g = ctx.createRadialGradient(0, cy, 0, 0, cy, R * 0.8);
  g.addColorStop(0, '#7a0a18');
  g.addColorStop(0.5, '#3a0310');
  g.addColorStop(1, '#0a0004');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, cy, R * 0.82, R * 0.1 + drop * 0.6, 0, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const fire = ctx.createRadialGradient(0, cy, 0, 0, cy, R * 0.3);
  fire.addColorStop(0, 'rgba(255,60,40,0.45)');
  fire.addColorStop(1, 'rgba(255,0,0,0)');
  ctx.fillStyle = fire;
  ctx.fillRect(-R * 0.3, cy - R * 0.3, R * 0.6, R * 0.6);
  ctx.restore();
}

/** The lower jaw: a U of scaled hide under the mouth, small teeth along its edge. */
function lowerJaw(ctx, R, drop) {
  const lip = R * 0.06 + drop;
  ctx.fillStyle = hide(ctx, 0, lip + R * 0.3, R * 0.9);
  ctx.beginPath();
  ctx.moveTo(-R * 0.86, R * 0.04);
  ctx.quadraticCurveTo(-R * 0.8, lip + R * 0.55, 0, lip + R * 0.6);
  ctx.quadraticCurveTo(R * 0.8, lip + R * 0.55, R * 0.86, R * 0.04);
  ctx.lineTo(R * 0.74, R * 0.08);
  ctx.quadraticCurveTo(R * 0.6, lip + R * 0.14, 0, lip + R * 0.18);
  ctx.quadraticCurveTo(-R * 0.6, lip + R * 0.14, -R * 0.74, R * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,40,40,0.45)';
  ctx.lineWidth = Math.max(1, R * 0.015);
  ctx.stroke();
  // small teeth standing up along the inner edge
  ctx.fillStyle = '#e8e0c4';
  for (let i = 1; i < 10; i++) {
    const k = i / 10;
    const x = (k - 0.5) * 2 * R * 0.66;
    const y = lip + R * 0.18 - (Math.abs(k - 0.5) * 2) ** 2 * (lip + R * 0.18 - R * 0.1) - R * 0.01;
    ctx.beginPath();
    ctx.moveTo(x - R * 0.025, y);
    ctx.lineTo(x, y - R * 0.07);
    ctx.lineTo(x + R * 0.025, y);
    ctx.fill();
  }
}

/** A forked tongue flicking out of the throat at you. */
function tongue(ctx, R, drop, s) {
  const out = 0.5 + 0.5 * Math.sin(s * 26);
  const x0 = 0;
  const y0 = R * 0.12 + drop * 0.5;
  const len = R * (0.35 + 0.45 * out) + drop * 0.5;
  const sway = Math.sin(s * 13) * R * 0.08;
  const tx = x0 + sway;
  const ty = y0 + len;
  ctx.strokeStyle = '#b8102c';
  ctx.lineCap = 'round';
  ctx.lineWidth = R * 0.05;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(x0 - sway, y0 + len * 0.5, tx, ty);
  ctx.stroke();
  ctx.lineWidth = R * 0.03;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + side * R * 0.1, ty + R * 0.14);
    ctx.stroke();
  }
}

/** The broad, flat head above the mouth: scales, brow ridges, nostrils, a lip of small teeth. */
function upperHead(ctx, R) {
  const head = new Path2D();
  // a viper's wedge: a narrow snout on top, the jaw hinges flaring wide at the sides
  head.moveTo(-R * 0.38, -R * 1.0);
  head.quadraticCurveTo(0, -R * 1.08, R * 0.38, -R * 1.0);
  head.quadraticCurveTo(R * 0.85, -R * 0.72, R * 1.08, -R * 0.12);
  head.quadraticCurveTo(R * 1.12, R * 0.04, R * 0.88, R * 0.05);
  head.quadraticCurveTo(0, R * 0.18, -R * 0.88, R * 0.05);
  head.quadraticCurveTo(-R * 1.12, R * 0.04, -R * 1.08, -R * 0.12);
  head.quadraticCurveTo(-R * 0.85, -R * 0.72, -R * 0.38, -R * 1.0);
  ctx.fillStyle = hide(ctx, 0, -R * 0.4, R);
  ctx.fill(head);
  ctx.save();
  ctx.clip(head);
  // rows of scales, each row offset by half a scale
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = Math.max(1, R * 0.012);
  const step = R * 0.16;
  for (let row = 0; row < 8; row++) {
    const y = -R * 1.0 + row * step * 0.8;
    for (let x = -R * 1.1 + (row % 2) * step * 0.5; x < R * 1.1; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, step * 0.55, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  }
  // two big plates down the middle
  ctx.fillStyle = 'rgba(120,150,120,0.07)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * R * 0.16, -R * 0.62, R * 0.15, R * 0.22, side * 0.2, 0, TAU);
    ctx.fill();
  }
  rot(ctx, R);
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,40,40,0.5)';
  ctx.lineWidth = Math.max(1, R * 0.018);
  ctx.stroke(head);
  // nostrils
  ctx.fillStyle = '#020403';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * R * 0.15, -R * 0.12, R * 0.05, R * 0.025, side * 0.5, 0, TAU);
    ctx.fill();
  }
  // small teeth hanging along the upper lip
  ctx.fillStyle = '#e8e0c4';
  for (let i = 1; i < 12; i++) {
    const k = i / 12;
    const x = (k - 0.5) * 2 * R * 0.8;
    if (Math.abs(Math.abs(x) - R * 0.42) < R * 0.08) continue; // room for the fangs
    const y = R * 0.04 + (1 - ((k - 0.5) * 2) ** 2) * R * 0.06;
    ctx.beginPath();
    ctx.moveTo(x - R * 0.025, y - R * 0.01);
    ctx.lineTo(x, y + R * 0.07);
    ctx.lineTo(x + R * 0.025, y - R * 0.01);
    ctx.fill();
  }
}

/** Two long curved fangs from the upper jaw, venom gathering at their tips and falling. */
function fangs(ctx, R, s) {
  for (const side of [-1, 1]) {
    const x = side * R * 0.42;
    const y = R * 0.07;
    const len = R * 0.62;
    const tipX = x - side * R * 0.07;
    const g = ctx.createLinearGradient(x, y, tipX, y + len);
    g.addColorStop(0, '#d8cfae');
    g.addColorStop(0.6, '#f6f1df');
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - R * 0.055, y);
    ctx.quadraticCurveTo(x - R * 0.05, y + len * 0.65, tipX, y + len);
    ctx.quadraticCurveTo(x + R * 0.06, y + len * 0.55, x + R * 0.055, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,30,10,0.6)';
    ctx.lineWidth = Math.max(1, R * 0.01);
    ctx.stroke();
    // a drop of glowing venom swelling at the tip, falling, swelling again
    const cycle = (s * 1.4 + (side > 0 ? 0.4 : 0)) % 1;
    const dy = cycle > 0.6 ? (cycle - 0.6) * R * 1.6 : 0;
    const dr = R * 0.035 * Math.min(1, cycle / 0.6 + 0.3);
    ctx.fillStyle = 'rgba(150,255,120,0.9)';
    ctx.beginPath();
    ctx.arc(tipX, y + len + dr + dy, dr, 0, TAU);
    ctx.fill();
  }
}

/** Slit-pupilled eyes burning red-orange under heavy brows; the slits narrow as it locks on. */
function eyes(ctx, R, s) {
  const burn = 0.85 + 0.15 * Math.sin(s * 37) * Math.sin(s * 13);
  const slit = R * (0.05 - 0.03 * clamp01(s / 0.5));
  for (const side of [-1, 1]) {
    const ex = side * R * 0.56;
    const ey = -R * 0.4;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(ex, ey, 0, ex, ey, R * 0.4);
    glow.addColorStop(0, `rgba(255,80,20,${0.5 * burn})`);
    glow.addColorStop(1, 'rgba(255,20,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(ex - R * 0.4, ey - R * 0.4, R * 0.8, R * 0.8);
    ctx.restore();
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(side * -0.28);
    const iris = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.21);
    iris.addColorStop(0, '#fff3b0');
    iris.addColorStop(0.4, '#ffb020');
    iris.addColorStop(1, '#9a0a00');
    ctx.fillStyle = iris;
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.21, R * 0.12, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(0, 0, slit, R * 0.11, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    // a heavy brow plate slanting down over the inner corner: a glare
    ctx.fillStyle = hide(ctx, ex, ey - R * 0.2, R * 0.4);
    ctx.beginPath();
    ctx.moveTo(side * R * 0.18, -R * 0.4);
    ctx.lineTo(side * R * 0.9, -R * 0.62);
    ctx.lineTo(side * R * 0.95, -R * 0.78);
    ctx.lineTo(side * R * 0.25, -R * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = Math.max(1, R * 0.02);
    ctx.beginPath();
    ctx.moveTo(side * R * 0.18, -R * 0.4);
    ctx.lineTo(side * R * 0.9, -R * 0.62);
    ctx.stroke();
  }
}

/** Rotted through on one cheek: the bare skull shows, cracked, around a black hole. Drawn clipped to the head. */
function rot(ctx, R) {
  const cx = R * 0.62;
  const cy = -R * 0.12;
  const bone = ctx.createRadialGradient(cx - R * 0.05, cy - R * 0.06, 0, cx, cy, R * 0.26);
  bone.addColorStop(0, '#d9cfb0');
  bone.addColorStop(0.7, '#9c9070');
  bone.addColorStop(1, '#3a3020');
  ctx.fillStyle = bone;
  ctx.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * TAU;
    const r = R * (0.2 + hash(i + 40) * 0.08); // torn, ragged edge
    if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2a0606';
  ctx.lineWidth = R * 0.025;
  ctx.stroke();
  ctx.fillStyle = '#050000';
  ctx.beginPath();
  ctx.ellipse(cx + R * 0.04, cy + R * 0.04, R * 0.07, R * 0.05, 0.4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,25,10,0.8)';
  ctx.lineWidth = Math.max(1, R * 0.01);
  ctx.beginPath();
  ctx.moveTo(cx - R * 0.15, cy - R * 0.05);
  ctx.lineTo(cx - R * 0.05, cy);
  ctx.lineTo(cx - R * 0.02, cy - R * 0.12);
  ctx.moveTo(cx + R * 0.1, cy + R * 0.08);
  ctx.lineTo(cx + R * 0.16, cy + R * 0.16);
  ctx.stroke();
  // dark gashes across the scales on the other side
  ctx.strokeStyle = 'rgba(60,0,0,0.8)';
  ctx.lineWidth = R * 0.02;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-R * (0.75 - i * 0.07), -R * (0.35 - i * 0.1));
    ctx.lineTo(-R * (0.45 - i * 0.07), -R * (0.15 - i * 0.1));
    ctx.stroke();
  }
}
