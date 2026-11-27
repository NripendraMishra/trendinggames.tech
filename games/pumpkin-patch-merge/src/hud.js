// Things around the patch: the seed bag, order cards, coins and the end banner.
import { COL } from './theme.js';
import { drawItem } from './items.js';
import { drawText } from './render.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';
const TAU = Math.PI * 2;

/**
 * The seed bag, standing on the ground at (x, y), `size` tall.
 * due = 0…1 how close the next rain drop is (null = no seed rain), squash = 0…1 bounce after a drop,
 * shake = 0…1 wobble, danger = the patch is almost full (the badge pulses red).
 */
export function drawSack(ctx, x, y, size, due, t, squash = 0, shake = 0, danger = false) {
  const S = size;
  ctx.save();
  ctx.translate(x + Math.sin(t * 55) * S * 0.05 * shake, y);
  ctx.scale(1 + 0.12 * squash, 1 - 0.12 * squash);
  // shadow
  ctx.fillStyle = COL.itemShadow;
  ctx.beginPath();
  ctx.ellipse(0, 0, S * 0.42, S * 0.08, 0, 0, TAU);
  ctx.fill();
  const top = -S * 0.72;
  const n = S * 0.15;
  // ruffled top above the tie
  ctx.beginPath();
  ctx.moveTo(-n, top);
  ctx.lineTo(-S * 0.25, top - S * 0.2);
  for (let i = 1; i <= 6; i++) ctx.lineTo(-S * 0.25 + (S * 0.5 * i) / 6, top - S * (i % 2 ? 0.15 : 0.23));
  ctx.lineTo(n, top);
  ctx.closePath();
  ctx.fillStyle = COL.sackLight;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, S * 0.025);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = COL.sackLine;
  ctx.stroke();
  // body
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-n, top);
    ctx.bezierCurveTo(-S * 0.58, -S * 0.5, -S * 0.46, -S * 0.02, 0, -S * 0.02);
    ctx.bezierCurveTo(S * 0.46, -S * 0.02, S * 0.58, -S * 0.5, n, top);
    ctx.closePath();
  };
  body();
  const g = ctx.createLinearGradient(-S * 0.4, 0, S * 0.4, 0);
  g.addColorStop(0, COL.sackLight);
  g.addColorStop(0.45, COL.sack);
  g.addColorStop(1, COL.sack);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // burlap weave
  ctx.strokeStyle = COL.sackDark;
  ctx.lineWidth = Math.max(1, S * 0.012);
  ctx.beginPath();
  for (let k = -6; k <= 6; k++) {
    ctx.moveTo(k * S * 0.07, top);
    ctx.lineTo(k * S * 0.07 + S * 0.03, 0);
  }
  for (let k = 0; k < 10; k++) {
    ctx.moveTo(-S * 0.5, top + k * S * 0.075);
    ctx.lineTo(S * 0.5, top + k * S * 0.075 + S * 0.02);
  }
  ctx.stroke();
  ctx.restore();
  body();
  ctx.lineWidth = Math.max(1.5, S * 0.03);
  ctx.strokeStyle = COL.sackLine;
  ctx.stroke();
  // a pumpkin stamped on the front
  ctx.fillStyle = COL.sackPrint;
  ctx.beginPath();
  ctx.ellipse(0, -S * 0.3, S * 0.13, S * 0.1, 0, 0, TAU);
  ctx.fill();
  ctx.fillRect(-S * 0.015, -S * 0.43, S * 0.03, S * 0.05);
  ctx.strokeStyle = COL.sack;
  ctx.lineWidth = Math.max(1, S * 0.015);
  ctx.beginPath();
  ctx.ellipse(0, -S * 0.3, S * 0.05, S * 0.1, 0, 0, TAU);
  ctx.stroke();
  // rope tie
  ctx.strokeStyle = COL.rope;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, S * 0.05);
  ctx.beginPath();
  ctx.moveTo(-n * 1.1, top + S * 0.01);
  ctx.lineTo(n * 1.1, top + S * 0.01);
  ctx.moveTo(n * 0.4, top + S * 0.02);
  ctx.quadraticCurveTo(n * 1.2, top + S * 0.12, n * 0.9, top + S * 0.2);
  ctx.moveTo(n * 0.4, top + S * 0.02);
  ctx.quadraticCurveTo(n * 0.2, top + S * 0.14, n * 0.5, top + S * 0.22);
  ctx.stroke();
  ctx.restore();
  // rain timer: a clock face that fills up until the next seed falls
  if (due === null) return;
  const bx = x + S * 0.34;
  const by = y - S * 0.62;
  const br = S * 0.17;
  const hot = danger ? 0.5 + 0.5 * Math.sin(t * 10) : 0;
  ctx.fillStyle = danger ? COL.badgeDanger : COL.badge;
  ctx.beginPath();
  ctx.arc(bx, by, br * (1 + 0.12 * hot), 0, TAU);
  ctx.fill();
  ctx.fillStyle = COL.badgeRing;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.arc(bx, by, br * 0.72, -Math.PI / 2, -Math.PI / 2 + Math.max(0, Math.min(1, due)) * TAU);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = Math.max(2, br * 0.16);
  ctx.strokeStyle = COL.badgeText;
  ctx.beginPath();
  ctx.arc(bx, by, br * (1 + 0.12 * hot), 0, TAU);
  ctx.stroke();
}

/** Bag hit area for a bag drawn at (x, y) with height `size`. */
export const sackHit = (x, y, size, px, py) => Math.abs(px - x) < size * 0.5 && py > y - size * 0.98 && py < y + size * 0.1;

/**
 * One order card. o = { tier, need, got }. a = 0…1 how far it has slid in, glow = a matching plant is being
 * dragged, over = the plant is right over this card, bump = 0…1 after a delivery.
 */
export function drawOrderCard(ctx, r, o, { a = 1, glow = false, over = false, bump = 0, t = 0 } = {}) {
  const done = o.got >= o.need;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  const k = 1 + 0.08 * bump + (over ? 0.06 : 0);
  ctx.translate(r.x + r.w / 2, r.y + r.h / 2 - (1 - a) * r.h * 0.6);
  ctx.scale(k, k);
  const x = -r.w / 2;
  const y = -r.h / 2;
  const rad = r.h * 0.16;
  ctx.fillStyle = COL.itemShadow;
  ctx.beginPath();
  ctx.roundRect(x + r.h * 0.03, y + r.h * 0.06, r.w, r.h, rad);
  ctx.fill();
  ctx.fillStyle = done ? COL.cardDone : COL.card;
  ctx.beginPath();
  ctx.roundRect(x, y, r.w, r.h, rad);
  ctx.fill();
  ctx.lineWidth = Math.max(2, r.h * 0.045);
  ctx.strokeStyle = COL.cardLine;
  ctx.stroke();
  if (glow || over) {
    ctx.lineWidth = Math.max(3, r.h * (over ? 0.08 : 0.05));
    ctx.strokeStyle = COL.cardGlow;
    ctx.globalAlpha *= over ? 1 : 0.55 + 0.45 * Math.sin(t * 6);
    ctx.stroke();
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
  }
  drawItem(ctx, o.tier, x + r.h * 0.5, y + r.h * 0.48, r.h * 0.82, t, o.tier);
  const left = o.need - o.got;
  if (done) {
    ctx.strokeStyle = COL.check;
    ctx.lineWidth = r.h * 0.11;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x + r.w * 0.6, y + r.h * 0.5);
    ctx.lineTo(x + r.w * 0.71, y + r.h * 0.66);
    ctx.lineTo(x + r.w * 0.88, y + r.h * 0.32);
    ctx.stroke();
  } else {
    ctx.fillStyle = COL.text;
    ctx.font = `900 ${Math.round(r.h * 0.36)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`×${left}`, x + r.w * 0.74, y + r.h * 0.52);
  }
  ctx.restore();
}

export function drawCoin(ctx, x, y, r) {
  ctx.fillStyle = COL.coinDark;
  ctx.beginPath();
  ctx.arc(x, y + r * 0.12, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COL.coin;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = COL.coinDark;
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.66, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = COL.coinLight;
  ctx.beginPath();
  ctx.ellipse(x - r * 0.3, y - r * 0.35, r * 0.18, r * 0.1, -0.6, 0, TAU);
  ctx.fill();
}

/** Split text into lines that fit `maxW` in the current font. */
function wrap(ctx, text, maxW) {
  const out = [];
  let line = '';
  for (const word of text.split(' ')) {
    const tryLine = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(tryLine).width > maxW) {
      out.push(line);
      line = word;
    } else line = tryLine;
  }
  if (line) out.push(line);
  return out;
}

/** Step 2 end banner (the real result card comes in step 4). The last line is drawn soft. */
export function drawBanner(ctx, ui, a, title, lines, bad) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = COL.dim;
  ctx.fillRect(0, 0, ui.w, ui.h);
  const w = Math.min(ui.w * 0.86, 460);
  const fs = Math.max(16, Math.min(w * 0.06, 24));
  ctx.font = `800 ${Math.round(fs * 0.9)}px ${FONT}`;
  const rows = [];
  lines.forEach((l, i) => wrap(ctx, l, w - fs * 2).forEach((r) => rows.push([r, i === lines.length - 1])));
  const h = fs * (4.2 + rows.length * 1.35);
  const x = (ui.w - w) / 2;
  const y = (ui.h - h) / 2;
  ctx.fillStyle = COL.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, fs * 0.8);
  ctx.fill();
  ctx.lineWidth = Math.max(3, fs * 0.2);
  ctx.strokeStyle = COL.panelLine;
  ctx.stroke();
  ctx.font = `900 ${Math.round(fs * 1.8)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = bad ? COL.textBad : COL.text;
  ctx.fillText(title, ui.w / 2, y + fs * 1.1);
  rows.forEach(([r, soft], i) => drawText(ctx, r, ui.w / 2, y + fs * (3.5 + i * 1.35), fs * 0.9, 'center', soft));
  ctx.restore();
}

/** Pointing hand for the tutorial; the fingertip is at (x, y). press = 0…1 squeezes it a little. */
export function drawHand(ctx, x, y, s, press = 0, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(-0.4);
  ctx.scale(1 - 0.1 * press, 1 - 0.1 * press);
  ctx.fillStyle = COL.hand;
  ctx.strokeStyle = COL.handLine;
  ctx.lineWidth = Math.max(2, s * 0.035);
  ctx.lineJoin = 'round';
  const part = (fn) => {
    ctx.beginPath();
    fn();
    ctx.fill();
    ctx.stroke();
  };
  // shadow
  ctx.save();
  ctx.fillStyle = COL.itemShadow;
  ctx.beginPath();
  ctx.roundRect(-s * 0.06, s * 0.36, s * 0.44, s * 0.4, s * 0.13);
  ctx.fill();
  ctx.restore();
  part(() => ctx.ellipse(-s * 0.14, s * 0.48, s * 0.07, s * 0.13, -0.5, 0, TAU)); // thumb
  part(() => ctx.roundRect(-s * 0.12, s * 0.3, s * 0.42, s * 0.4, s * 0.13)); // palm
  for (let k = 0; k < 3; k++) part(() => ctx.roundRect(s * (0.06 + k * 0.08), s * 0.24, s * 0.1, s * 0.18, s * 0.05)); // curled fingers
  part(() => ctx.roundRect(-s * 0.09, 0, s * 0.17, s * 0.44, s * 0.085)); // index finger
  ctx.restore();
}

/** Expanding ring where the hand taps. u = 0…1. */
export function drawRipple(ctx, x, y, r, u) {
  ctx.save();
  ctx.globalAlpha = (1 - u) * 0.9;
  ctx.strokeStyle = COL.ripple;
  ctx.lineWidth = Math.max(2, r * 0.12 * (1 - u));
  ctx.beginPath();
  ctx.arc(x, y, r * (0.3 + u), 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** The tip / guide line in a pill, centred at x with its middle at y. */
export function drawTip(ctx, ui, text, x, y, fs) {
  ctx.save();
  ctx.font = `800 ${Math.round(fs)}px ${FONT}`;
  const maxW = ui.w * 0.92;
  let size = fs;
  while (ctx.measureText(text).width + size * 2 > maxW && size > 10) {
    size -= 1;
    ctx.font = `800 ${Math.round(size)}px ${FONT}`;
  }
  const w = ctx.measureText(text).width + size * 2;
  const h = size * 2;
  ctx.fillStyle = COL.tip;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.lineWidth = Math.max(2, size * 0.12);
  ctx.strokeStyle = COL.tipLine;
  ctx.stroke();
  ctx.fillStyle = COL.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + size * 0.05);
  ctx.restore();
}
