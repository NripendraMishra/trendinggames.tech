// Horror-only screens: the title in rotten pumpkin letters lit by a flickering candle glow with a bloody "HORROR"
// scrawled after it, card titles glowing like candlelight (a dripping, blood-red "LOST" when the patch takes you),
// and gravestones instead of tiles on the level select ("Choose your grave"). Called from ui.js through one-line
// `if (HORROR) ...` hooks, so the normal game never runs any of this. Sizes are CSS pixels.

import { COL } from './theme.js';
import { flicker } from './horror.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';
const TAU = Math.PI * 2;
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
          ctx.arc(dx, y0 + len + wd * 1.6 + fall, wd * 0.8, 0, TAU);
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

/** One line of the name in rotten pumpkin letters, lit by the candle glow f, centred at (x, y). */
function pumpkinLine(ctx, text, x, y, size, f) {
  ctx.save();
  ctx.shadowColor = `rgba(255,110,20,${0.35 + 0.3 * f})`;
  ctx.shadowBlur = size * 0.45;
  ctx.fillStyle = COL.titleShadow;
  ctx.fillText(text, x, y + size * 0.09);
  ctx.restore();
  ctx.strokeStyle = COL.titleLine;
  ctx.lineWidth = size * 0.13;
  ctx.strokeText(text, x, y);
  const g = ctx.createLinearGradient(0, y - size * 0.42, 0, y + size * 0.42);
  g.addColorStop(0, COL.titleLight);
  g.addColorStop(0.45, COL.titleFill);
  g.addColorStop(1, COL.titleDark);
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
  // the letters are only as bright as the candlelight
  ctx.fillStyle = `rgba(0,0,0,${0.36 - 0.26 * f})`;
  ctx.fillText(text, x, y);
}

/**
 * The game's name (lines as ui.js split them): rotten pumpkin letters glowing with candlelight, the last word
 * ("Horror") scrawled in blood after the rest of the last line, dripping. Replaces the normal title.
 */
export function title(ctx, lines, x, y, size) {
  const T = now();
  const f = flicker(T * 0.7, 3);
  const last = lines[lines.length - 1];
  const cut = last.lastIndexOf(' ');
  const rest = cut > 0 ? last.slice(0, cut) : '';
  const tag = (cut > 0 ? last.slice(cut + 1) : last).toUpperCase();
  ctx.save();
  ctx.font = `900 ${Math.round(size)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (let i = 0; i < lines.length - 1; i++) pumpkinLine(ctx, lines[i], x, y + i * size * 1.02, size, f);
  const ly = y + (lines.length - 1) * size * 1.02;
  const ts = size * (rest ? 0.62 : 0.8);
  let tx = x;
  if (rest) {
    const wr = ctx.measureText(rest).width;
    ctx.font = `900 ${Math.round(ts)}px ${FONT}`;
    const wt = ctx.measureText(tag).width;
    ctx.font = `900 ${Math.round(size)}px ${FONT}`;
    const gap = size * 0.28;
    const x0 = x - (wr + gap + wt) / 2;
    pumpkinLine(ctx, rest, x0 + wr / 2, ly, size, f);
    tx = x0 + wr + gap + wt / 2;
  }
  ctx.translate(tx, ly - size * 0.06);
  ctx.rotate(-0.1);
  ctx.font = `900 ${Math.round(ts)}px ${FONT}`;
  ctx.fillStyle = '#7a0202';
  textDrips(ctx, tag, ts, 5, 1, 0.6, T);
  bloodText(ctx, tag, ts);
  ctx.restore();
}

let lostStart = 0;
let lastLost = -1;

/**
 * A card's title (ctx font and alignment already set by drawCard). "LOST" bursts in in blood and drips; other
 * titles glow like candlelight. Afterwards the fill is made clear, so the normal title drawn after the hook
 * leaves no mark.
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
    textDrips(ctx, c.title, ts, 1, clamp01((t - 0.15) / 1.6), 0.5, t - 1.75);
    bloodText(ctx, c.title, ts);
  } else {
    const f = flicker(T, 7);
    ctx.shadowColor = `rgba(255,120,30,${0.4 + 0.35 * f})`;
    ctx.shadowBlur = u * (0.8 + 0.6 * f);
    const g = ctx.createLinearGradient(0, -u, 0, u);
    g.addColorStop(0, '#ffd890');
    g.addColorStop(1, '#d9772a');
    ctx.fillStyle = g;
    ctx.fillText(c.title, 0, 0);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,0)';
}

/** A gravestone's outline in a tile: straight sides, a round top. */
function stonePath(ctx, cx, top, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, top + h);
  ctx.lineTo(cx - w / 2, top + w / 2);
  ctx.arc(cx, top + w / 2, w / 2, Math.PI, 0);
  ctx.lineTo(cx + w / 2, top + h);
  ctx.closePath();
}

/**
 * A level tile as a gravestone in a mound of soil: open ones are pale stone with the number carved in and the
 * stars below, the current one has a candle burning at its foot, locked ones are dark, sunken, cracked and
 * cobwebbed with a rusty lock. ctx is already scaled for the pop-in. Returns true.
 */
export function tile(ctx, r, i, { open, current, hot, stars }, drawStar, drawIcon) {
  const T = now();
  const cx = r.x + r.w / 2;
  const w = r.w * 0.74;
  const h = r.h * 0.86;
  const top = r.y + r.h * 0.04;
  const lean = open ? (hash(i + 3) - 0.5) * 0.05 : (hash(i + 3) - 0.5) * 0.16;
  ctx.save();
  // the mound
  ctx.fillStyle = COL.mound;
  ctx.beginPath();
  ctx.ellipse(cx, top + h, r.w * 0.47, r.h * 0.09, 0, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, top + h);
  ctx.rotate(lean);
  ctx.translate(-cx, -(top + h));
  const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  if (open) {
    g.addColorStop(0, hot ? '#8a8c8e' : '#75777a');
    g.addColorStop(0.6, hot ? '#606264' : '#505255');
    g.addColorStop(1, '#2c2d2f');
  } else {
    g.addColorStop(0, '#36373a');
    g.addColorStop(1, '#16171a');
  }
  stonePath(ctx, cx, top, w, h);
  if (open && (current || hot)) {
    ctx.shadowColor = current ? `rgba(255,130,30,${0.6 + 0.3 * flicker(T, i)})` : 'rgba(255,170,80,0.5)';
    ctx.shadowBlur = r.w * 0.22;
  }
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = current && open ? Math.max(3, r.w * 0.04) : Math.max(1.5, r.w * 0.025);
  ctx.strokeStyle = current && open ? '#e2701e' : '#111214';
  ctx.stroke();
  // a crack, speckles and moss at the foot
  ctx.save();
  stonePath(ctx, cx, top, w, h);
  ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let k = 0; k < 10; k++) ctx.fillRect(cx + (hash(i * 13 + k) - 0.5) * w, top + hash(i * 17 + k) * h, r.w * 0.02, r.w * 0.02);
  ctx.strokeStyle = 'rgba(10,10,12,0.7)';
  ctx.lineWidth = Math.max(1, r.w * 0.015);
  ctx.beginPath();
  let x = cx + (hash(i + 7) - 0.5) * w * 0.5;
  let y = top;
  ctx.moveTo(x, y);
  for (let k = 0; k < 4; k++) {
    x += (hash(i * 5 + k) - 0.5) * w * 0.3;
    y += h * (open ? 0.08 : 0.2);
    ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = COL.moss;
  ctx.beginPath();
  ctx.ellipse(cx - w * 0.25, top + h, w * 0.32, h * 0.08, 0, 0, TAU);
  ctx.ellipse(cx + w * 0.3, top + h, w * 0.2, h * 0.05, 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  if (!open) {
    // cobweb across the top corner, and a rusty lock
    ctx.strokeStyle = 'rgba(210,210,220,0.3)';
    ctx.lineWidth = 1;
    const ox = cx + w / 2 - w * 0.08;
    const oy = top + w * 0.2;
    for (let k = 0; k < 5; k++) {
      const a = Math.PI * (0.5 + k * 0.125);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(a) * w * 0.45, oy + Math.sin(a) * w * 0.45);
      ctx.stroke();
    }
    for (let ring = 1; ring <= 3; ring++) {
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = Math.PI * (0.5 + k * 0.125);
        const rr = w * 0.13 * ring;
        if (k) ctx.lineTo(ox + Math.cos(a) * rr, oy + Math.sin(a) * rr);
        else ctx.moveTo(ox + Math.cos(a) * rr, oy + Math.sin(a) * rr);
      }
      ctx.stroke();
    }
    drawIcon(ctx, 'lock', cx, top + h * 0.52, r.w * 0.3, 'rgba(150,85,45,0.95)');
    ctx.restore();
    ctx.restore();
    return true;
  }
  // the number carved into the stone: a light lower edge under dark, cut figures
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const size = Math.round(r.h * 0.3);
  ctx.font = `900 ${size}px ${FONT}`;
  const ny = top + h * 0.42;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillText(String(i + 1), cx, ny + Math.max(1, size * 0.05));
  ctx.fillStyle = '#1c1d20';
  ctx.fillText(String(i + 1), cx, ny);
  for (let k = 0; k < 3; k++) drawStar(ctx, cx + (k - 1) * w * 0.27, top + h * 0.75, r.w * 0.075, k < stars ? 1 : 0);
  ctx.restore();
  if (current) {
    // a candle burning at the foot of the grave
    const f = flicker(T, i + 2);
    const kx = cx + r.w * 0.36;
    const ky = top + h + r.h * 0.02;
    const kw = r.w * 0.07;
    const kh = r.h * 0.15;
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(kx - kw / 2, ky - kh, kw, kh);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gl = ctx.createRadialGradient(kx, ky - kh - kw, 0, kx, ky - kh - kw, r.w * 0.3);
    gl.addColorStop(0, `rgba(255,170,60,${0.5 * f})`);
    gl.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(kx - r.w * 0.3, ky - kh - kw - r.w * 0.3, r.w * 0.6, r.w * 0.6);
    ctx.restore();
    ctx.fillStyle = `rgba(255,${190 + 50 * f},90,1)`;
    ctx.beginPath();
    ctx.ellipse(kx, ky - kh - kw * 0.9, kw * 0.4, kw * (0.8 + 0.3 * f), 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  return true;
}
