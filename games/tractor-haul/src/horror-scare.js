// Horror-only: the jump scare after a lost run. A short quiet moment after the crash / spill, then an evil
// jack-o'-lantern face lunges at the screen with a scream, a red flash and a hard shake, and fades to black;
// only then does the result screen ("LOST") come up. main.js calls step() and draw() through one-line
// `if (HORROR) ...` hooks, so the normal game never runs any of this. All drawing is in CSS pixels.

import * as NightSound from './horror-sound.js';

export const SCARE_AT = 0.4; // seconds after the run ended
const LUNGE = 0.14;
const HOLD_END = 1.0;
const FADE_END = 1.35;
const RESULT_AT = SCARE_AT + FADE_END + 0.05;

let run = null; // the game object of the current run
let screamed = false;
let stung = false;

const lostRun = (game) => game.status === 'crashed' || game.status === 'spilled';

/** Called every update; returns the state to use (holds the result screen back until the scare is over). */
export function step(state, game, endReal) {
  if (game !== run) {
    run = game;
    screamed = false;
    stung = false;
    NightSound.hush(false);
  }
  if (!lostRun(game)) return state;
  if (state === 'play' && !screamed && endReal >= SCARE_AT) {
    screamed = true;
    NightSound.scream();
  }
  if (state === 'result' && endReal < RESULT_AT) return 'play';
  if (state === 'result' && !stung) {
    stung = true;
    NightSound.lost();
  }
  return state;
}

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));

/** Over everything else, while the scare is on. */
export function draw(ctx, ui, game, endReal, state) {
  if (state !== 'play' || !lostRun(game)) return;
  const { w, h } = ui;
  const s = endReal - SCARE_AT;
  if (s < 0) {
    // the calm before: the screen darkens a little
    ctx.fillStyle = `rgba(0,0,0,${0.4 * clamp01(endReal / SCARE_AT)})`;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  if (s >= FADE_END) {
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const fade = s < HOLD_END ? 1 : 1 - (s - HOLD_END) / (FADE_END - HOLD_END);
  // black behind the face
  ctx.fillStyle = `rgba(0,0,0,${0.4 + 0.55 * clamp01(s / 0.05)})`;
  ctx.fillRect(0, 0, w, h);

  // lunge: from small to too big, a quick settle, then a slow push in
  let scale;
  if (s < LUNGE) {
    const k = s / LUNGE;
    scale = 0.3 + 0.9 * (1 - (1 - k) ** 3);
  } else if (s < LUNGE + 0.16) scale = 1.2 - 0.2 * ((s - LUNGE) / 0.16);
  else scale = 1 + (s - LUNGE - 0.16) * 0.09;
  // shake: hard at first, calming down
  const amp = Math.min(w, h) * 0.035 * (s < 0.6 ? 1 : Math.max(0.15, 1 - (s - 0.6) * 1.6));
  const cx = w / 2 + (Math.random() * 2 - 1) * amp;
  const cy = h * 0.52 + (Math.random() * 2 - 1) * amp;
  const R = Math.min(w * (h > w ? 0.62 : 0.44), h * 0.6) * scale; // upright phone: wider than the screen, the face still fits

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((Math.random() * 2 - 1) * 0.02 * (s < 0.6 ? 1 : 0.3));
  face(ctx, R, s);
  ctx.restore();
  // fading out: sinks into the dark
  if (fade < 1) {
    ctx.fillStyle = `rgba(0,0,0,${0.85 * (1 - fade)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // red flash on the hit, two smaller ones after it
  const flash = 0.7 * Math.exp(-s / 0.09) + 0.3 * Math.exp(-Math.abs(s - 0.42) / 0.04) + 0.22 * Math.exp(-Math.abs(s - 0.68) / 0.035);
  if (flash > 0.01) {
    ctx.fillStyle = `rgba(200,16,10,${Math.min(0.8, flash) * fade})`;
    ctx.fillRect(0, 0, w, h);
  }
  // blood-dark edges
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(60,0,0,0)');
  v.addColorStop(1, `rgba(40,0,0,${0.75 * fade})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

/** The face, centred at (0, 0), R = half its width. s = seconds into the scare. */
function face(ctx, R, s) {
  const glowK = 0.82 + 0.18 * Math.sin(s * 41) * Math.sin(s * 17); // the candle inside flickers
  // light spilling out around it
  const halo = ctx.createRadialGradient(0, 0, R * 0.7, 0, 0, R * 1.6);
  halo.addColorStop(0, `rgba(255,70,0,${0.28 * glowK})`);
  halo.addColorStop(1, 'rgba(255,40,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(-R * 1.7, -R * 1.7, R * 3.4, R * 3.4);

  // shell: five lobes, old and dark, only the middle catches some light
  const ry = R * 0.86;
  const body = ctx.createRadialGradient(-R * 0.15, -ry * 0.25, R * 0.05, 0, 0, R * 1.05);
  body.addColorStop(0, '#93400f');
  body.addColorStop(0.5, '#5a1f06');
  body.addColorStop(1, '#170502');
  ctx.fillStyle = body;
  for (const [x, rw] of [
    [-0.68, 0.34],
    [0.68, 0.34],
    [-0.35, 0.46],
    [0.35, 0.46],
    [0, 0.5],
  ]) {
    ctx.beginPath();
    ctx.ellipse(x * R, 0, rw * R, ry * (1 - Math.abs(x) * 0.12), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // grooves between the lobes
  ctx.strokeStyle = 'rgba(12,3,1,0.6)';
  ctx.lineWidth = R * 0.03;
  for (const x of [-0.52, -0.18, 0.18, 0.52]) {
    ctx.beginPath();
    ctx.moveTo(x * R * 0.9, -ry * 0.97);
    ctx.quadraticCurveTo(x * R * 1.25, 0, x * R * 0.9, ry * 0.97);
    ctx.stroke();
  }
  // twisted stem
  ctx.fillStyle = '#14130a';
  ctx.beginPath();
  ctx.moveTo(-R * 0.08, -ry * 0.88);
  ctx.quadraticCurveTo(-R * 0.12, -ry * 1.12, R * 0.05, -ry * 1.24);
  ctx.lineTo(R * 0.13, -ry * 1.15);
  ctx.quadraticCurveTo(R * 0.02, -ry * 1.06, R * 0.08, -ry * 0.88);
  ctx.closePath();
  ctx.fill();

  // carved holes: cut edge first (the shell's thickness), then the light inside
  const holes = carved(R);
  ctx.fillStyle = '#c4581c';
  for (const p of holes) {
    ctx.save();
    ctx.translate(0, R * 0.03);
    p(ctx);
    ctx.fill();
    ctx.restore();
  }
  const light = ctx.createRadialGradient(0, R * 0.1, R * 0.05, 0, R * 0.1, R * 0.85);
  light.addColorStop(0, `rgba(255,250,200,${glowK})`);
  light.addColorStop(0.3, `rgba(255,205,70,${glowK})`);
  light.addColorStop(0.7, '#ff5a00');
  light.addColorStop(1, '#8a1000');
  ctx.fillStyle = light;
  for (const p of holes) {
    p(ctx);
    ctx.fill();
  }
  // the mouth's light shines up onto the shell below the eyes and down the chin
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const spill = ctx.createRadialGradient(0, R * 0.45, R * 0.1, 0, R * 0.45, R * 0.9);
  spill.addColorStop(0, `rgba(255,80,0,${0.16 * glowK})`);
  spill.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = spill;
  ctx.fillRect(-R, -R * 0.45, R * 2, R * 1.8);
  ctx.restore();
  // juice running from the mouth, growing while the face holds
  ctx.fillStyle = '#6a0a02';
  for (let i = 0; i < 6; i++) {
    const x = (-0.5 + i * 0.2 + (hash(i + 40) - 0.5) * 0.06) * R;
    const len = R * (0.05 + hash(i + 50) * 0.18) * clamp01((s - 0.1) / 0.8);
    const top = mouthBottom(x / R) * R - R * 0.01;
    const wd = R * (0.014 + hash(i + 60) * 0.012);
    ctx.fillRect(x - wd / 2, top, wd, len);
    ctx.beginPath();
    ctx.arc(x, top + len, wd * 0.95, 0, Math.PI * 2);
    ctx.fill();
  }
}

// mouth edges (y / R) at x / R: a wide, deep grin
const mouthTop = (x) => 0.3 - 0.3 * x * x;
const mouthBottom = (x) => 0.7 - 0.72 * x * x;

/** The carved shapes as path builders (the mouth last). */
function carved(R) {
  // slanted, sharp eyes: the point at the nose side, the top edge falling towards it
  const eye = (d) => (ctx) => {
    ctx.beginPath();
    ctx.moveTo(d * R * 0.68, -R * 0.38);
    ctx.lineTo(d * R * 0.12, -R * 0.12);
    ctx.lineTo(d * R * 0.4, R * 0.0);
    ctx.quadraticCurveTo(d * R * 0.62, -R * 0.08, d * R * 0.68, -R * 0.38);
    ctx.closePath();
  };
  const nose = (ctx) => {
    ctx.beginPath();
    ctx.moveTo(0, R * 0.04);
    ctx.lineTo(R * 0.07, R * 0.17);
    ctx.lineTo(-R * 0.07, R * 0.17);
    ctx.closePath();
  };
  const mouth = (ctx) => {
    // upper edge left → right with teeth hanging down, lower edge back with teeth pointing up (interlocking)
    const X = 0.78;
    const n = 6;
    ctx.beginPath();
    ctx.moveTo(-R * X, R * mouthTop(-X));
    for (let i = 0; i < n; i++) {
      const a = -X + (2 * X * i) / n;
      const b = -X + (2 * X * (i + 1)) / n;
      const m = (a + b) / 2;
      const fang = i === 1 || i === n - 2 ? 0.24 : 0.11 + hash(i + 20) * 0.04;
      ctx.lineTo(R * m, R * (mouthTop(m) + fang));
      ctx.lineTo(R * b, R * mouthTop(b));
    }
    const Y = 0.72;
    const k = n - 1;
    ctx.lineTo(R * Y, R * mouthBottom(Y));
    for (let i = 0; i < k; i++) {
      const a = Y - (2 * Y * i) / k;
      const b = Y - (2 * Y * (i + 1)) / k;
      const m = (a + b) / 2;
      const fang = i === 2 ? 0.2 : 0.1 + hash(i + 30) * 0.04;
      ctx.lineTo(R * m, R * (mouthBottom(m) - fang));
      ctx.lineTo(R * b, R * mouthBottom(b));
    }
    ctx.closePath();
  };
  return [eye(-1), eye(1), nose, mouth];
}
