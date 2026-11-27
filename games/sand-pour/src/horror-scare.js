// Horror-only: the jump scare after a lost level. A short quiet moment while the bottles rattle, then the
// crypt's ghoul lunges at the screen with a shriek, a red flash and a hard shake: a corpse face with long black
// hair, empty eye sockets with a red spark in each, cursed sand running out of them, and a jaw hanging open.
// It sinks into the dark, and only then does the "LOST" card come up. main.js calls begin(), hold() and draw()
// through one-line `if (HORROR) ...` hooks, so the normal game never runs any of this. Sizes are CSS pixels.

import * as NightSound from './horror-sound.js';
import { SAND, HORROR } from './theme.js';

export const SCARE_AT = 0.4; // seconds after the level was lost
const LUNGE = 0.14;
const HOLD_END = 1.0;
const FADE_END = 1.35;
export const RESULT_AT = SCARE_AT + FADE_END + 0.05; // the LOST card

let screamed = false;
let stung = false;

// The first time the face is drawn the browser sets up its gradients / blur on the GPU, which can stall one
// frame for a few hundred ms. Draw it once on a hidden canvas soon after the page loads, so the scare itself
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
    draw(x, ui, 'ending', 'out', SCARE_AT + 0.1, 0); // a whole scare frame: face, flash and vignette
    x.getImageData(0, 0, 1, 1); // makes the browser really draw it now
  }, 1500);
}

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));

/** At the loss (main.js checkEnd). */
export function begin() {
  screamed = false;
  stung = false;
}

/** Every update while a lost level is ending. Returns true while the result card must wait. */
export function hold(endT) {
  if (!screamed && endT >= SCARE_AT) {
    screamed = true;
    NightSound.scream();
  }
  if (endT < RESULT_AT) return true;
  if (!stung) {
    stung = true;
    NightSound.lost();
  }
  return false;
}

/** Over the board and the top bar, under the cards. */
export function draw(ctx, ui, phase, endKind, endT, resultT) {
  if (!endKind || endKind === 'won') return;
  const { w, h } = ui;
  if (phase === 'result') {
    // the dark the face sank into lifts a little behind the LOST card
    ctx.fillStyle = `rgba(0,0,0,${0.82 - 0.4 * clamp01(resultT / 0.8)})`;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (phase !== 'ending') return;
  const s = endT - SCARE_AT;
  if (s < 0) {
    // the calm before: the candles seem to dim
    ctx.fillStyle = `rgba(0,0,0,${0.45 * clamp01(endT / SCARE_AT)})`;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (s >= FADE_END) {
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const fade = s < HOLD_END ? 1 : 1 - (s - HOLD_END) / (FADE_END - HOLD_END);
  ctx.fillStyle = `rgba(0,0,0,${0.45 + 0.5 * clamp01(s / 0.05)})`;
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
  const R = Math.min(w * (h > w ? 0.55 : 0.36), h * 0.4) * scale; // half the face's width

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((Math.random() * 2 - 1) * 0.02 * (s < 0.6 ? 1 : 0.3));
  ghoul(ctx, R, s);
  ctx.restore();
  if (fade < 1) {
    ctx.fillStyle = `rgba(0,0,0,${0.85 * (1 - fade)})`;
    ctx.fillRect(0, 0, w, h);
  }
  // red flash on the hit, two smaller ones after it
  const flash = 0.7 * Math.exp(-s / 0.09) + 0.3 * Math.exp(-Math.abs(s - 0.42) / 0.04) + 0.22 * Math.exp(-Math.abs(s - 0.68) / 0.035);
  if (flash > 0.01) {
    ctx.fillStyle = `rgba(190,14,10,${Math.min(0.8, flash) * fade})`;
    ctx.fillRect(0, 0, w, h);
  }
  // blood-dark edges
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(60,0,0,0)');
  v.addColorStop(1, `rgba(35,0,0,${0.8 * fade})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

/** The head's outline: high domed skull, sharp cheekbones, hollow cheeks, a long dropped jaw. */
function headPath(ctx, R, jaw) {
  const chin = R * (1.12 + jaw * 0.2);
  ctx.beginPath();
  ctx.moveTo(0, -R * 1.2);
  ctx.bezierCurveTo(R * 0.6, -R * 1.2, R * 0.86, -R * 0.85, R * 0.84, -R * 0.35);
  ctx.bezierCurveTo(R * 0.84, -R * 0.05, R * 0.82, R * 0.08, R * 0.7, R * 0.25);
  ctx.bezierCurveTo(R * 0.56, R * 0.45, R * 0.52, chin * 0.75, R * 0.3, chin * 0.95);
  ctx.quadraticCurveTo(0, chin * 1.05, -R * 0.3, chin * 0.95);
  ctx.bezierCurveTo(-R * 0.52, chin * 0.75, -R * 0.56, R * 0.45, -R * 0.7, R * 0.25);
  ctx.bezierCurveTo(-R * 0.82, R * 0.08, -R * 0.84, -R * 0.05, -R * 0.84, -R * 0.35);
  ctx.bezierCurveTo(-R * 0.86, -R * 0.85, -R * 0.6, -R * 1.2, 0, -R * 1.2);
  ctx.closePath();
}

/** The face, centred at (0, 0), R = half its width. s = seconds into the scare. */
function ghoul(ctx, R, s) {
  const jaw = clamp01(s / 0.5); // the mouth keeps opening
  const glow = 0.8 + 0.2 * Math.sin(s * 37) * Math.sin(s * 13);

  // long, wet black hair behind the head, hanging past it
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    ctx.strokeStyle = i % 5 ? '#0a0708' : '#241c1e';
    const side = i % 2 ? 1 : -1;
    const k = hash(i + 3);
    const x0 = side * R * (0.15 + k * 0.75);
    const sway = Math.sin(s * 3 + i) * R * 0.03;
    ctx.lineWidth = R * (0.03 + hash(i + 9) * 0.05);
    ctx.beginPath();
    ctx.moveTo(x0 * 0.6, -R * 1.1);
    ctx.bezierCurveTo(side * R * (0.95 + k * 0.2), -R * 0.6, side * R * (0.8 + k * 0.4) + sway, R * 0.6, side * R * (0.55 + k * 0.6) + sway, R * (1.5 + hash(i + 5) * 0.5));
    ctx.stroke();
  }

  // skin: grey-green, pale at the brow, rotting dark at the edges; lit from below by a candle
  const skin = ctx.createRadialGradient(0, -R * 0.45, R * 0.1, 0, R * 0.05, R * 1.25);
  skin.addColorStop(0, '#b9b59c');
  skin.addColorStop(0.45, '#7b7d68');
  skin.addColorStop(0.8, '#3d3f33');
  skin.addColorStop(1, '#16170f');
  ctx.fillStyle = skin;
  headPath(ctx, R, jaw);
  ctx.fill();

  ctx.save();
  headPath(ctx, R, jaw);
  ctx.clip();
  // black hair parted in the middle, hanging over the temples, with loose strands across the brow
  ctx.fillStyle = '#070506';
  ctx.beginPath();
  ctx.moveTo(-R * 1.1, -R * 1.4);
  ctx.lineTo(R * 1.1, -R * 1.4);
  ctx.lineTo(R * 1.1, R * 0.4);
  ctx.lineTo(R * 0.74, R * 0.3);
  ctx.bezierCurveTo(R * 0.62, -R * 0.3, R * 0.4, -R * 0.82, 0, -R * 0.95);
  ctx.bezierCurveTo(-R * 0.4, -R * 0.82, -R * 0.62, -R * 0.3, -R * 0.74, R * 0.3);
  ctx.lineTo(-R * 1.1, R * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#070506';
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const d = i % 2 ? 1 : -1;
    const k = hash(i + 100);
    const x0 = d * R * (0.05 + k * 0.4);
    const y0 = -R * (0.93 - k * k * 0.35);
    const len = R * (0.25 + hash(i + 110) * 0.35);
    ctx.lineWidth = R * (0.012 + hash(i + 120) * 0.018);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + d * R * 0.06, y0 + len * 0.5, x0 + d * R * (0.02 + k * 0.08), y0 + len);
    ctx.stroke();
  }
  // hollow cheeks and temples
  for (const d of [-1, 1]) {
    const c = ctx.createRadialGradient(d * R * 0.52, R * 0.38, R * 0.02, d * R * 0.52, R * 0.38, R * 0.38);
    c.addColorStop(0, 'rgba(8,10,6,0.75)');
    c.addColorStop(1, 'rgba(8,10,6,0)');
    ctx.fillStyle = c;
    ctx.fillRect(-R, -R, R * 2, R * 2.5);
  }
  // cracks in the skin
  ctx.strokeStyle = 'rgba(25,14,10,0.75)';
  ctx.lineWidth = Math.max(1, R * 0.012);
  for (let c = 0; c < 6; c++) {
    let x = (hash(c + 80) - 0.5) * R * 1.2;
    let y = (hash(c + 90) - 0.6) * R * 1.0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += (hash(c * 9 + k) - 0.5) * R * 0.22;
      y += (hash(c * 7 + k + 3) - 0.3) * R * 0.15;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // a frown carved into the brow, pressing down over the eyes
  const brow = ctx.createLinearGradient(0, -R * 0.62, 0, -R * 0.3);
  brow.addColorStop(0, 'rgba(10,8,6,0)');
  brow.addColorStop(1, 'rgba(10,8,6,0.55)');
  ctx.fillStyle = brow;
  ctx.fillRect(-R, -R * 0.62, R * 2, R * 0.32);
  ctx.restore();

  // eye sockets: deep, slanted inwards, black
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.translate(d * R * 0.33, -R * 0.24);
    ctx.rotate(d * 0.28);
    const e = ctx.createRadialGradient(0, 0, R * 0.02, 0, 0, R * 0.26);
    e.addColorStop(0, '#000');
    e.addColorStop(0.65, '#050302');
    e.addColorStop(1, 'rgba(20,14,10,0)');
    ctx.fillStyle = e;
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.26, R * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(0, R * 0.01, R * 0.18, R * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    // a red spark deep inside
    ctx.shadowColor = 'rgba(255,30,10,0.95)';
    ctx.shadowBlur = R * 0.12;
    ctx.fillStyle = `rgba(255,${60 + 60 * glow},40,1)`;
    ctx.beginPath();
    ctx.arc(-d * R * 0.02, R * 0.01, R * 0.028 * (0.85 + 0.3 * glow), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // cursed sand running out of the eyes, down the cheeks
  const colors = [SAND.R, SAND.R, SAND.N, SAND.W];
  const g = Math.max(1.5, R * 0.016);
  for (const d of [-1, 1]) {
    const x0 = d * R * 0.31;
    const y0 = -R * 0.12;
    const len = R * (0.4 + 1.2 * clamp01(s / 0.7));
    for (let i = 0; i < 70; i++) {
      const k = (hash(i + d * 50) + s * 1.6) % 1;
      const y = y0 + k * len;
      const x = x0 + d * k * R * 0.07 + (hash(i * 3 + d) - 0.5) * R * 0.035 * (1 + k * 2);
      ctx.globalAlpha = 1 - k * 0.6;
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(x - g / 2, y - g / 2, g, g);
    }
  }
  ctx.globalAlpha = 1;

  // nose: two dark slits
  ctx.fillStyle = '#0a0705';
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(d * R * 0.02, R * 0.02);
    ctx.quadraticCurveTo(d * R * 0.12, R * 0.12, d * R * 0.07, R * 0.2);
    ctx.lineTo(d * R * 0.02, R * 0.16);
    ctx.closePath();
    ctx.fill();
  }

  // the mouth: stretched wide open, a pit with broken teeth
  const mTop = R * 0.36;
  const mBot = R * (0.62 + 0.42 * jaw);
  const mW = R * (0.3 - 0.04 * jaw);
  const my = (mTop + mBot) / 2;
  const mh = (mBot - mTop) / 2;
  // stretched lips: a dark ring
  ctx.fillStyle = '#2a120e';
  ctx.beginPath();
  ctx.ellipse(0, my, mW * 1.12, mh * 1.1, 0, 0, Math.PI * 2);
  ctx.fill();
  const pit = ctx.createRadialGradient(0, my + mh * 0.2, R * 0.02, 0, my, mh * 1.05);
  pit.addColorStop(0, '#000');
  pit.addColorStop(0.7, '#120203');
  pit.addColorStop(1, '#3e0807');
  ctx.fillStyle = pit;
  ctx.beginPath();
  ctx.ellipse(0, my, mW, mh, 0, 0, Math.PI * 2);
  ctx.fill();
  // teeth: crooked, yellowed, some missing
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, my, mW, mh, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#c9be93';
  ctx.strokeStyle = '#2b2214';
  ctx.lineWidth = Math.max(1, R * 0.008);
  const n = 7;
  for (const row of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      if (hash(i * 5 + row * 11) < 0.2) continue; // a gap
      const x = -mW + ((i + 0.5) / n) * mW * 2;
      const edge = my + row * mh * Math.sqrt(Math.max(0, 1 - (x / mW) ** 2));
      const tw = (mW * 2) / n * 0.42;
      const tl = R * (0.07 + hash(i + row * 7 + 40) * 0.08) * (i === 1 || i === n - 2 ? 1.6 : 1);
      ctx.beginPath();
      ctx.moveTo(x - tw, edge + row * R * 0.04);
      ctx.lineTo(x + (hash(i + 3) - 0.5) * tw * 0.8, edge - row * tl);
      ctx.lineTo(x + tw, edge + row * R * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
  // threads of spit across the open jaw
  ctx.strokeStyle = 'rgba(180,170,150,0.35)';
  ctx.lineWidth = Math.max(1, R * 0.006);
  for (let i = 0; i < 3; i++) {
    const x = (hash(i + 60) - 0.5) * mW;
    ctx.beginPath();
    ctx.moveTo(x, mTop + mh * 0.25);
    ctx.quadraticCurveTo(x + R * 0.03, my + mh * 0.3 * (1 + jaw), x - R * 0.02, mBot - mh * 0.25);
    ctx.stroke();
  }

  // candle light from below, on the jaw and the cheekbones
  ctx.save();
  headPath(ctx, R, jaw);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  const warm = ctx.createRadialGradient(0, R * 1.4, R * 0.2, 0, R * 1.2, R * 1.3);
  warm.addColorStop(0, `rgba(255,110,30,${0.22 * glow})`);
  warm.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(-R, -R * 1.3, R * 2, R * 3);
  ctx.restore();
}
