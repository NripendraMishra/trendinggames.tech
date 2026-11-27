// Horror-only screens and HUD: glowing / dripping titles, ember buttons, tombstones on the level select,
// little jack-o'-lanterns in the HUD and a shaky "CRACK!". Called from ui.js / fx.js through one-line
// `if (HORROR) ...` hooks, so the normal game never runs any of this. Sizes are CSS pixels.

import { COL, TXT } from './theme.js';
import { time } from './horror.js';

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const easeOut = (k) => 1 - (1 - k) ** 3;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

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
    const h = hash(i * 7.3 + seed);
    if (text[i] !== ' ' && h > 0.35) {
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

let lostStart = 0;
let lastDraw = -1;

/**
 * Panel title (ctx is already moved to the title's centre, font set). Returns 0: the hook uses it as the
 * alpha for the normal title drawing that follows, so that stays invisible.
 */
export function panelTitle(ctx, opts, ts) {
  const T = time();
  const title = opts.title;
  ctx.lineJoin = 'round';
  if (title === TXT.crashed || title === TXT.spilled) {
    // "LOST": blood red, bursts in, then drips
    if (T - lastDraw > 0.15) lostStart = T;
    lastDraw = T;
    const t = T - lostStart;
    const pop = t < 0.18 ? 1.35 - 0.35 * easeOut(t / 0.18) : 1;
    const j = t < 0.3 ? ts * 0.03 : ts * 0.004;
    ctx.translate((Math.random() * 2 - 1) * j, (Math.random() * 2 - 1) * j);
    ctx.scale(pop, pop);
    const g = ctx.createLinearGradient(0, -ts * 0.4, 0, ts * 0.4);
    g.addColorStop(0, '#ff3a24');
    g.addColorStop(1, '#7a0000');
    ctx.fillStyle = g;
    ctx.save();
    ctx.shadowColor = 'rgba(255,0,0,0.55)';
    ctx.shadowBlur = ts * 0.35;
    ctx.fillText(title, 0, 0);
    ctx.restore();
    ctx.lineWidth = Math.max(3, ts * 0.08);
    ctx.strokeStyle = '#140000';
    ctx.strokeText(title, 0, 0);
    ctx.fillText(title, 0, 0);
    ctx.fillStyle = '#8a0202';
    textDrips(ctx, title, ts, 1, clamp01((t - 0.15) / 1.6), 0.62, t - 1.75);
    return 0;
  }
  // other titles: lit from below by an ember glow, with a candle-like flicker
  const f = 0.78 + 0.22 * noise(T * 9) * noise(T * 3.1 + 5);
  const color = opts.titleColor ?? COL.uiText;
  ctx.save();
  ctx.globalAlpha = 0.75 + 0.25 * f;
  ctx.shadowColor = color === COL.uiText ? 'rgba(160,190,255,0.35)' : 'rgba(255,90,0,0.7)';
  ctx.shadowBlur = ts * 0.4 * f;
  ctx.lineWidth = Math.max(3, ts * 0.12);
  ctx.strokeStyle = COL.titleStroke;
  ctx.strokeText(opts.title, 0, 0);
  ctx.restore();
  ctx.globalAlpha = 0.8 + 0.2 * f;
  const g = ctx.createLinearGradient(0, -ts * 0.4, 0, ts * 0.4);
  if (color === COL.uiText) {
    g.addColorStop(0, '#f2ecdd');
    g.addColorStop(1, '#9d968a');
  } else {
    g.addColorStop(0, '#ffc25a');
    g.addColorStop(0.6, color);
    g.addColorStop(1, '#9a2a04');
  }
  ctx.fillStyle = g;
  ctx.fillText(opts.title, 0, 0);
  if (opts.time) {
    // the main title drips a little
    ctx.fillStyle = '#9a2a04';
    textDrips(ctx, opts.title, ts, 7, 1, 0.45, opts.time);
  }
  return 0;
}

/** Ember buttons: the main one glows orange, the others are dark with a thin bone edge. */
export function drawButtons(ctx, buttons, hover) {
  for (const b of buttons) {
    const hot = hover && hover.action === b.action && hover.arg === b.arg;
    ctx.save();
    rr(ctx, b.x, b.y, b.w, b.h, b.h * 0.22);
    if (b.primary) {
      const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      g.addColorStop(0, hot ? '#ffb24a' : '#ff8a1e');
      g.addColorStop(1, hot ? '#d0520e' : '#a83604');
      ctx.fillStyle = g;
      ctx.shadowColor = 'rgba(255,100,10,0.6)';
      ctx.shadowBlur = hot ? b.h * 0.6 : b.h * 0.35;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#3a0e00';
      ctx.stroke();
    } else {
      ctx.fillStyle = hot ? 'rgba(40,18,14,0.92)' : 'rgba(14,8,8,0.82)';
      ctx.fill();
      ctx.lineWidth = hot ? 2 : 1.5;
      ctx.strokeStyle = hot ? 'rgba(255,138,30,0.85)' : `rgba(${COL.creamRgb},0.3)`;
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = b.primary ? COL.uiInk : COL.uiText;
    ctx.font = `800 ${Math.round(b.h * 0.4)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
}

/** A level tile as a crooked tombstone. Returns true (the hook then skips the normal tile). */
export function tombstone(ctx, t, { open, hot, picked, stars }, drawStar, starFill) {
  const i = t.arg;
  const cx = t.x + t.w / 2;
  const hw = t.w * 0.4;
  const top = t.y + t.h * 0.04;
  const bottom = t.y + t.h * 0.93;
  ctx.save();
  // crooked: each stone leans a little, around its foot
  ctx.translate(cx, bottom);
  ctx.rotate((hash(i + 2) - 0.5) * 0.12);
  ctx.translate(-cx, -bottom);
  // earth mound at its foot
  ctx.fillStyle = '#0d0907';
  ctx.beginPath();
  ctx.ellipse(cx, bottom, t.w * 0.52, t.h * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  const stone = () => {
    ctx.beginPath();
    ctx.moveTo(cx - hw, bottom);
    ctx.lineTo(cx - hw, top + hw);
    ctx.arc(cx, top + hw, hw, Math.PI, 0);
    ctx.lineTo(cx + hw, bottom);
    ctx.closePath();
  };
  const g = ctx.createLinearGradient(cx - hw, 0, cx + hw, 0);
  if (open) {
    g.addColorStop(0, hot ? '#7a7678' : '#5d5e66');
    g.addColorStop(0.5, hot ? '#5a5658' : '#44454d');
    g.addColorStop(1, '#25262b');
  } else {
    g.addColorStop(0, '#303036');
    g.addColorStop(1, '#141418');
  }
  stone();
  if (hot) {
    ctx.shadowColor = 'rgba(255,120,20,0.75)';
    ctx.shadowBlur = t.w * 0.25;
  }
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = picked ? 3 : Math.max(1.5, t.w * 0.025);
  ctx.strokeStyle = picked ? COL.uiGold : '#0c0c10';
  ctx.stroke();
  // a crack and some moss
  ctx.save();
  stone();
  ctx.clip();
  if (hash(i + 5) > 0.45) {
    ctx.strokeStyle = 'rgba(10,10,14,0.8)';
    ctx.lineWidth = Math.max(1, t.w * 0.015);
    ctx.beginPath();
    let x = cx + (hash(i + 6) - 0.5) * hw;
    let y = top;
    ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += (hash(i * 3 + k) - 0.5) * hw * 0.5;
      y += t.h * 0.09;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(40,60,28,0.7)';
  for (let k = 0; k < 4; k++) {
    ctx.beginPath();
    ctx.ellipse(cx - hw + (k + hash(i + k)) * hw * 0.5, bottom - t.h * 0.02, hw * 0.22, t.h * (0.03 + hash(i + k + 9) * 0.04), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (!open) {
    // rusty padlock
    const s = t.w * 0.15;
    const cy = t.y + t.h * 0.52;
    ctx.strokeStyle = 'rgba(120,70,40,0.7)';
    ctx.lineWidth = s * 0.28;
    ctx.beginPath();
    ctx.arc(cx, cy - s * 0.2, s * 0.6, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = 'rgba(110,60,34,0.8)';
    rr(ctx, cx - s, cy - s * 0.2, s * 2, s * 1.5, s * 0.25);
    ctx.fill();
    ctx.restore();
    return true;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // carved letters: a light lower edge under dark text
  const carve = (text, y, size) => {
    ctx.font = `900 ${Math.round(size)}px system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillText(text, cx, y + Math.max(1, size * 0.05));
    ctx.fillStyle = '#141418';
    ctx.fillText(text, cx, y);
  };
  carve('R.I.P.', top + hw * 0.62, t.h * 0.1);
  carve(String(i + 1), t.y + t.h * 0.5, t.h * 0.3);
  const r = t.w * 0.085;
  for (let k = 0; k < 3; k++) drawStar(ctx, cx + (k - 1) * r * 2.3, t.y + t.h * 0.76, r, starFill(stars, k));
  ctx.restore();
  return true;
}

/** HUD pumpkin: a glowing little jack-o'-lantern, a dark smashed one, or a faint outline when it fell out. */
export function pumpkinIcon(ctx, x, y, r, state, flash = 0) {
  const T = time();
  if (flash > 0) {
    ctx.fillStyle = `rgba(${COL.lostFlashRgb},${0.75 * flash})`;
    ctx.beginPath();
    ctx.arc(x, y, r * (1.2 + 0.6 * (1 - flash)), 0, Math.PI * 2);
    ctx.fill();
    r *= 1 + 0.35 * flash;
  }
  if (state === 'lost') {
    ctx.strokeStyle = `rgba(${COL.creamRgb},0.28)`;
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.setLineDash([r * 0.3, r * 0.25]);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    return;
  }
  const ok = state === 'ok';
  const f = 0.75 + 0.25 * noise(T * 6 + x * 0.37);
  if (ok) {
    const g = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 1.9);
    g.addColorStop(0, `rgba(255,130,20,${0.45 * f})`);
    g.addColorStop(1, 'rgba(255,100,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
  }
  const body = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r * 1.05);
  body.addColorStop(0, ok ? '#ff9a3a' : '#5a2a10');
  body.addColorStop(1, ok ? '#b8460a' : '#2a1006');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ok ? COL.pumpkinLine : COL.iconCrackedLine;
  ctx.lineWidth = Math.max(1, r * 0.12);
  ctx.stroke();
  ctx.lineWidth = Math.max(2, r * 0.15);
  ctx.strokeStyle = COL.stem;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.75);
  ctx.lineTo(x + r * 0.18, y - r * 1.1);
  ctx.stroke();
  if (ok) {
    // tiny glowing face
    ctx.fillStyle = `rgba(255,${200 + 40 * f},90,${0.75 + 0.25 * f})`;
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + d * r * 0.62, y - r * 0.34);
      ctx.lineTo(x + d * r * 0.14, y - r * 0.18);
      ctx.lineTo(x + d * r * 0.32, y + r * 0.02);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(x - r * 0.62, y + r * 0.18);
    ctx.lineTo(x - r * 0.3, y + r * 0.3);
    ctx.lineTo(x - r * 0.15, y + r * 0.2);
    ctx.lineTo(x, y + r * 0.32);
    ctx.lineTo(x + r * 0.15, y + r * 0.2);
    ctx.lineTo(x + r * 0.3, y + r * 0.3);
    ctx.lineTo(x + r * 0.62, y + r * 0.18);
    ctx.quadraticCurveTo(x, y + r * 0.85, x - r * 0.62, y + r * 0.18);
    ctx.fill();
  } else {
    // smashed: a jagged split, the light gone out
    ctx.strokeStyle = COL.iconSplit;
    ctx.lineWidth = Math.max(1.5, r * 0.22);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.1, y - r * 0.95);
    ctx.lineTo(x + r * 0.25, y - r * 0.4);
    ctx.lineTo(x - r * 0.2, y + r * 0.05);
    ctx.lineTo(x + r * 0.2, y + r * 0.5);
    ctx.lineTo(x - r * 0.05, y + r * 0.95);
    ctx.stroke();
  }
}

/** "CRACK!" pop-ups: shaky, ember red, dripping. */
export function drawPops(ctx, fx, toScreen, u) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const p of fx.pops) {
    const t = p.age / p.life;
    const s = toScreen(p.x, p.y);
    const grow = t < 0.15 ? 0.6 + (t / 0.15) * 0.6 : 1.2 - Math.min(0.1, (t - 0.15) * 0.4);
    const size = Math.round(u * 1.15 * grow);
    const shake = t < 0.4 ? u * 0.07 : u * 0.015;
    ctx.save();
    ctx.globalAlpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    ctx.translate(s.x + (Math.random() * 2 - 1) * shake, s.y - u * 1.2 - t * u * 1.6 + (Math.random() * 2 - 1) * shake);
    ctx.rotate((hash(p.x) - 0.5) * 0.25);
    ctx.font = `900 ${size}px system-ui, sans-serif`;
    const text = p.count > 1 ? `${TXT.crack} ×${p.count}` : TXT.crack;
    ctx.fillStyle = '#7a0a00';
    textDrips(ctx, text, size, 3, clamp01(t / 0.6), 0.7, null);
    ctx.lineWidth = Math.max(3, u * 0.26);
    ctx.strokeStyle = COL.popLine;
    ctx.shadowColor = 'rgba(255,40,0,0.7)';
    ctx.shadowBlur = u * 0.5;
    ctx.strokeText(text, 0, 0);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COL.popFill;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
