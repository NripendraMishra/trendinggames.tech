// Horror-only screens: the title in cursed sand with a bloody "HORROR" scrawled over it, card titles lit by a
// flickering candle (a dripping, blood-red "LOST" when a level is lost), and coffins instead of tiles on the
// level select. Called from ui.js through one-line `if (HORROR) ...` hooks, so the normal game never runs any
// of this. Sizes are CSS pixels.

import { COL, SAND } from './theme.js';
import { flicker } from './horror.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';
const now = () => performance.now() / 1000;
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeOut = (k) => 1 - (1 - k) ** 3;

/** One drip hanging from (x, y): a thin run of liquid with a round drop at its end. */
function drip(ctx, x, y, wd, len) {
  if (len <= 0) return;
  ctx.beginPath();
  ctx.moveTo(x - wd * 1.4, y);
  ctx.quadraticCurveTo(x - wd * 0.5, y + wd, x - wd * 0.5, y + Math.min(len, wd * 2));
  ctx.lineTo(x - wd * 0.5, y + len);
  ctx.arc(x, y + len, wd * 0.9, Math.PI, 0, true);
  ctx.lineTo(x + wd * 0.5, y + Math.min(len, wd * 2));
  ctx.quadraticCurveTo(x + wd * 0.5, y + wd, x + wd * 1.4, y);
  ctx.closePath();
  ctx.fill();
}

/** Drips under the letters of `text` (centred at 0, baseline middle). grow 0..1, `since` seconds for falling drops. */
function textDrips(ctx, text, ts, seed, grow, maxLen, since) {
  const W = ctx.measureText(text).width;
  let x = -W / 2;
  for (let i = 0; i < text.length; i++) {
    const cw = ctx.measureText(text[i]).width;
    if (text[i] !== ' ' && hash(i * 7.3 + seed) > 0.35) {
      const dx = x + cw * (0.3 + hash(i + seed * 3) * 0.4);
      const wd = ts * (0.035 + hash(i + 9 + seed) * 0.03);
      const full = ts * maxLen * (0.35 + hash(i + 17 + seed) * 0.65);
      const delay = hash(i + 23 + seed) * 0.5;
      const len = full * easeOut(clamp01((grow - delay) / (1 - delay + 1e-6)));
      const y0 = ts * 0.3;
      drip(ctx, dx, y0, wd, len);
      // now and then a drop falls off the end
      if (since != null && grow >= 1) {
        const period = 1.8 + hash(i + 31 + seed) * 2.2;
        const k = (since + hash(i + 41) * period) % period;
        const fall = 0.5 * 900 * k * k * (ts / 100);
        if (k < 0.7) {
          ctx.save();
          ctx.globalAlpha *= 1 - k / 0.7;
          ctx.beginPath();
          ctx.arc(dx, y0 + len + wd * 1.6 + fall, wd * 0.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }
    x += cw;
  }
}

/** Blood-red text with a dark edge and a red glow, centred at (0, 0). */
function bloodText(ctx, text, ts) {
  const g = ctx.createLinearGradient(0, -ts * 0.4, 0, ts * 0.4);
  g.addColorStop(0, '#ff3a24');
  g.addColorStop(1, '#7a0000');
  ctx.save();
  ctx.shadowColor = 'rgba(255,0,0,0.55)';
  ctx.shadowBlur = ts * 0.35;
  ctx.fillStyle = g;
  ctx.fillText(text, 0, 0);
  ctx.restore();
  ctx.lineWidth = Math.max(3, ts * 0.08);
  ctx.strokeStyle = '#140000';
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = g;
  ctx.fillText(text, 0, 0);
}

/**
 * The game's name: all words but the last in stripes of cursed sand (lit by a flickering candle glow), the last
 * word ("Horror") scrawled in blood across the top right, dripping over the letters. Replaces the normal title.
 */
export function title(ctx, text, x, y, size) {
  const T = now();
  const cut = text.lastIndexOf(' ');
  const name = cut > 0 ? text.slice(0, cut) : text;
  const tag = cut > 0 ? text.slice(cut + 1).toUpperCase() : '';
  const f = flicker(T * 0.7, 3);
  ctx.save();
  ctx.font = `900 ${Math.round(size)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  // the glow of the candles behind it
  ctx.save();
  ctx.shadowColor = `rgba(255,90,20,${0.35 + 0.25 * f})`;
  ctx.shadowBlur = size * 0.45;
  ctx.fillStyle = COL.titleShadow;
  ctx.fillText(name, x, y + size * 0.07);
  ctx.restore();
  const g = ctx.createLinearGradient(0, y - size * 0.42, 0, y + size * 0.42);
  const bands = COL.titleBands.map((k) => SAND[k]);
  bands.forEach((c, i) => {
    g.addColorStop(i / bands.length, c);
    g.addColorStop((i + 1) / bands.length - 0.001, c);
  });
  ctx.strokeStyle = COL.titleLine;
  ctx.lineWidth = size * 0.1;
  ctx.strokeText(name, x, y);
  ctx.fillStyle = g;
  ctx.fillText(name, x, y);
  // the letters are only as bright as the candlelight
  ctx.fillStyle = `rgba(0,0,0,${0.32 - 0.22 * f})`;
  ctx.fillText(name, x, y);
  const W = ctx.measureText(name).width;
  if (tag) {
    const ts = size * 0.44;
    ctx.translate(x + W * 0.3, y - size * 0.5);
    ctx.rotate(-0.12);
    ctx.font = `900 ${Math.round(ts)}px ${FONT}`;
    ctx.fillStyle = '#7a0202';
    textDrips(ctx, tag, ts, 5, 1, 1.1, T);
    bloodText(ctx, tag, ts);
  }
  ctx.restore();
}

let lostStart = 0;
let lastLost = -1;

/**
 * A card's title (ctx font and alignment already set by drawCard). "LOST" bursts in in blood and drips; other
 * titles glow like bone in candlelight. Afterwards the fill is made clear, so the normal title drawn after the
 * hook leaves no mark.
 */
export function cardTitle(ctx, c, x, y, u) {
  const T = now();
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  if (c.bad) {
    if (T - lastLost > 0.15) lostStart = T;
    lastLost = T;
    const t = T - lostStart;
    const ts = u * 2.6;
    ctx.font = `900 ${Math.round(ts)}px ${FONT}`;
    const pop = t < 0.18 ? 1.35 - 0.35 * easeOut(t / 0.18) : 1;
    const j = t < 0.3 ? ts * 0.03 : ts * 0.004;
    ctx.translate((Math.random() * 2 - 1) * j, (Math.random() * 2 - 1) * j);
    ctx.scale(pop, pop);
    ctx.fillStyle = '#b00c08';
    textDrips(ctx, c.title, ts, 1, clamp01((t - 0.15) / 1.6), 0.62, t - 1.75);
    bloodText(ctx, c.title, ts);
  } else {
    const f = flicker(T, 7);
    ctx.shadowColor = `rgba(255,120,30,${0.4 + 0.35 * f})`;
    ctx.shadowBlur = u * (0.8 + 0.6 * f);
    const g = ctx.createLinearGradient(0, -u, 0, u);
    g.addColorStop(0, '#f4ead2');
    g.addColorStop(1, '#a8957a');
    ctx.fillStyle = g;
    ctx.fillText(c.title, 0, 0);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,0)';
}

/** The coffin's outline in a tile: narrow head, wide shoulders, narrow foot. */
function coffinPath(ctx, cx, top, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.2, top);
  ctx.lineTo(cx + w * 0.2, top);
  ctx.lineTo(cx + w * 0.37, top + h * 0.28);
  ctx.lineTo(cx + w * 0.25, top + h);
  ctx.lineTo(cx - w * 0.25, top + h);
  ctx.lineTo(cx - w * 0.37, top + h * 0.28);
  ctx.closePath();
}

/**
 * A level tile as a coffin standing on end: open ones are old wood with the number burnt in and the stars below,
 * the current one glows red, locked ones are chained shut. ctx is already scaled for the pop-in. Returns true.
 */
export function coffin(ctx, r, i, { open, current, hot, stars }, drawStar, drawIcon) {
  const cx = r.x + r.w / 2;
  const top = r.y + r.h * 0.02;
  const h = r.h * 0.96;
  const w = r.w;
  ctx.save();
  // shadow on the floor
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(cx, top + h, w * 0.34, h * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(cx - w * 0.37, 0, cx + w * 0.37, 0);
  if (open) {
    g.addColorStop(0, hot ? '#6e4a34' : '#553826');
    g.addColorStop(0.5, hot ? '#4c3122' : '#3c271a');
    g.addColorStop(1, '#1c120c');
  } else {
    g.addColorStop(0, '#2b211c');
    g.addColorStop(1, '#100c0a');
  }
  coffinPath(ctx, cx, top, w, h);
  if (open && (current || hot)) {
    ctx.shadowColor = current ? 'rgba(220,30,20,0.8)' : 'rgba(255,120,30,0.7)';
    ctx.shadowBlur = w * 0.22;
  }
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = current && open ? Math.max(3, w * 0.04) : Math.max(1.5, w * 0.025);
  ctx.strokeStyle = current && open ? '#b3231c' : '#0b0806';
  ctx.stroke();
  // wood grain, and the lid's inner edge
  ctx.save();
  coffinPath(ctx, cx, top, w, h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = Math.max(1, w * 0.01);
  for (let k = 0; k < 6; k++) {
    const x = cx + (k - 2.5) * w * 0.11 + (hash(i * 7 + k) - 0.5) * w * 0.04;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.bezierCurveTo(x + w * 0.03, top + h * 0.3, x - w * 0.03, top + h * 0.6, x + w * 0.01, top + h);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.translate(cx, top + h / 2);
  ctx.scale(0.84, 0.9);
  ctx.translate(-cx, -(top + h / 2));
  coffinPath(ctx, cx, top, w, h);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,220,180,0.1)';
  ctx.lineWidth = Math.max(1, w * 0.015);
  ctx.stroke();

  if (!open) {
    // chains across it and a rusty padlock
    ctx.strokeStyle = 'rgba(120,110,100,0.55)';
    ctx.lineWidth = Math.max(2, w * 0.035);
    ctx.setLineDash([w * 0.05, w * 0.025]);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.36, top + h * 0.3);
    ctx.lineTo(cx + w * 0.27, top + h * 0.85);
    ctx.moveTo(cx + w * 0.36, top + h * 0.3);
    ctx.lineTo(cx - w * 0.27, top + h * 0.85);
    ctx.stroke();
    ctx.setLineDash([]);
    drawIcon(ctx, 'lock', cx, top + h * 0.52, w * 0.3, 'rgba(150,85,45,0.95)');
    ctx.restore();
    return true;
  }
  // the number burnt into the wood: a faint light edge under dark, charred figures
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const size = Math.round(r.h * 0.32);
  ctx.font = `900 ${size}px ${FONT}`;
  const ny = r.y + r.h * 0.42;
  ctx.fillStyle = 'rgba(255,210,160,0.16)';
  ctx.fillText(String(i + 1), cx, ny + Math.max(1, size * 0.05));
  ctx.fillStyle = current ? '#e0c9a0' : '#d4c3a3';
  ctx.fillText(String(i + 1), cx, ny);
  for (let k = 0; k < 3; k++) drawStar(ctx, cx + (k - 1) * w * 0.17, r.y + r.h * 0.74, w * 0.068, k < stars ? 1 : 0);
  ctx.restore();
  return true;
}
