// Screens and HUD for Tractor Haul. All sizes are CSS pixels (the caller sets the dpr transform).

import { COL, TXT, HORROR } from './theme.js';
import * as NightUI from './horror-ui.js';

export const UI = {
  text: COL.uiText,
  gold: COL.uiGold,
  ink: COL.uiInk,
  panel: `rgba(${COL.shadeRgb},0.8)`,
  red: COL.uiRed,
  pumpkin: COL.uiPumpkin,
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Set ctx.font at `size`, shrunk (to 10 px at least) so `text` fits in maxW. */
function fitFont(ctx, text, weight, size, maxW) {
  ctx.font = `${weight} ${Math.round(size)}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width;
  if (w > maxW) ctx.font = `${weight} ${Math.max(10, Math.floor((size * maxW) / w))}px system-ui, sans-serif`;
}

/** Unit for text and buttons: grows with the screen, stays readable on phones. */
export const unit = (ui) => Math.max(14, Math.min(ui.w / 34, ui.h / 20));

/** One star; fill 0 (empty), 0.5 (left half gold) or 1. */
export function drawStar(ctx, cx, cy, r, fill) {
  const path = () => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 ? r * 0.46 : r;
      ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    ctx.closePath();
  };
  const full = fill >= 1;
  path();
  ctx.fillStyle = full ? UI.gold : `rgba(${COL.creamRgb},0.16)`;
  ctx.fill();
  if (fill > 0 && !full) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - r * 1.2, cy - r * 1.2, r * 1.2, r * 2.4);
    ctx.clip();
    path();
    ctx.fillStyle = UI.gold;
    ctx.fill();
    ctx.restore();
    path();
  }
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = fill > 0 ? COL.starLine : `rgba(${COL.creamRgb},0.35)`;
  ctx.stroke();
}

/** How much of star number i (0-based) a score of `stars` (in halves) fills. */
const starFill = (stars, i) => Math.max(0, Math.min(1, stars - i));

/** Where a panel's buttons start (fraction of the height): just below the title, stars and text lines. */
export function buttonsTop(ui, opts) {
  const u = unit(ui);
  let y = ui.h * (opts.titleY ?? 0.22) + u * (opts.titleSize ?? 2.6) * 0.95;
  if (opts.stars != null) y += u * 4.5;
  const lines = opts.sub ? (Array.isArray(opts.sub) ? opts.sub.length : 1) : 0;
  y += lines * u * 1.4 + u * 0.5;
  return y / ui.h;
}

/** Stacked buttons, centred, starting at fraction `top` of the screen height. */
export function layoutButtons(ui, items, top) {
  const u = unit(ui);
  const w = Math.min(ui.w * 0.8, u * 12);
  // finger-sized, but shrink (down to 40 px) so every button fits above the bottom edge
  const room = ui.h * (1 - top) - u * 0.6;
  const stackH = Math.max(40, Math.min(Math.max(44, u * 1.8), room / (items.length * 1.25)));
  if (items.length > 1 && items.length * stackH * 1.25 > room) {
    // short screen (phone held sideways): one row of buttons, side by side
    const gap = u * 0.6;
    const bw = Math.min(u * 8, (ui.w * 0.92 - gap * (items.length - 1)) / items.length);
    const h = Math.max(40, Math.min(48, room - u * 0.3));
    const x0 = (ui.w - (bw * items.length + gap * (items.length - 1))) / 2;
    return items.map((it, i) => ({ ...it, x: x0 + i * (bw + gap), y: ui.h * top, w: bw, h }));
  }
  const h = stackH;
  const gap = h * 0.25;
  return items.map((it, i) => ({ ...it, x: (ui.w - w) / 2, y: ui.h * top + i * (h + gap), w, h }));
}

function drawButtons(ctx, buttons, hover) {
  if (HORROR) return NightUI.drawButtons(ctx, buttons, hover);
  for (const b of buttons) {
    const hot = hover && hover.action === b.action && hover.arg === b.arg;
    ctx.fillStyle = b.primary ? (hot ? COL.uiGoldHot : UI.gold) : hot ? `rgba(${COL.creamRgb},0.28)` : `rgba(${COL.creamRgb},0.16)`;
    rr(ctx, b.x, b.y, b.w, b.h, b.h * 0.3);
    ctx.fill();
    ctx.fillStyle = b.primary ? UI.ink : UI.text;
    ctx.font = `800 ${Math.round(b.h * 0.4)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
}

/**
 * Full-screen dimmed panel.
 * opts = { title, titleColor, titleSize, sub: string|string[], stars: 0..3|null, buttons, footer, hover, time }
 */
export function drawPanel(ctx, ui, opts) {
  const u = unit(ui);
  const cx = ui.w / 2;
  ctx.fillStyle = opts.dim ?? UI.panel;
  ctx.fillRect(0, 0, ui.w, ui.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let ts = Math.round(u * (opts.titleSize ?? 2.6));
  ctx.font = `900 ${ts}px system-ui, sans-serif`;
  const fit = (ui.w * 0.88) / ctx.measureText(opts.title).width;
  if (fit < 1) {
    ts = Math.floor(ts * fit);
    ctx.font = `900 ${ts}px system-ui, sans-serif`;
  }
  const ty = ui.h * (opts.titleY ?? 0.22);
  ctx.save();
  ctx.translate(cx, ty);
  if (opts.time) ctx.rotate(Math.sin(opts.time * 2) * 0.025);
  if (HORROR) ctx.globalAlpha = NightUI.panelTitle(ctx, opts, ts);
  ctx.lineWidth = Math.max(3, ts * 0.12);
  ctx.strokeStyle = COL.titleStroke;
  ctx.strokeText(opts.title, 0, 0);
  ctx.fillStyle = opts.titleColor ?? UI.text;
  ctx.fillText(opts.title, 0, 0);
  ctx.restore();

  let y = ty + ts * 0.95;
  if (opts.stars != null) {
    const r = u * 1.5;
    for (let i = 0; i < 3; i++) drawStar(ctx, cx + (i - 1) * r * 2.4, y + r * (i === 1 ? 0.6 : 1), r, starFill(opts.stars, i));
    y += r * 3;
  }
  if (opts.sub) {
    ctx.fillStyle = `rgba(${COL.creamRgb},0.88)`;
    const lines = Array.isArray(opts.sub) ? opts.sub : [opts.sub];
    lines.forEach((line, i) => {
      fitFont(ctx, line, 600, u * 0.95, ui.w * 0.94);
      ctx.fillText(line, cx, y + i * u * 1.4);
    });
  }
  drawButtons(ctx, opts.buttons ?? [], opts.hover);
  if (opts.footer) {
    ctx.fillStyle = `rgba(${COL.creamRgb},0.6)`;
    fitFont(ctx, opts.footer, 600, u * 0.75, ui.w * 0.94);
    ctx.fillText(opts.footer, cx, ui.h - u * 1.4);
  }
}

/** Level select grid: 5 columns on wide screens, 4 on narrow ones. Returns tiles + the back button. */
export function layoutLevels(ui, count) {
  const u = unit(ui);
  const cols = ui.w / ui.h < 0.8 ? 4 : 5;
  const rows = Math.ceil(count / cols);
  const top = u * 5;
  const back = Math.max(44, u * 2.2);
  const availH = ui.h - top - back - u * 3;
  const size = Math.min((ui.w * 0.9) / cols, availH / rows, u * 5.5);
  const gap = size * 0.14;
  const tile = size - gap;
  const x0 = (ui.w - cols * size) / 2 + gap / 2;
  const tiles = [];
  for (let i = 0; i < count; i++) {
    tiles.push({ action: 'level', arg: i, x: x0 + (i % cols) * size, y: top + Math.floor(i / cols) * size, w: tile, h: tile });
  }
  const bw = Math.min(ui.w * 0.6, u * 9);
  const backBtn = { action: 'title', label: 'Back', x: (ui.w - bw) / 2, y: top + rows * size + u * 0.8, w: bw, h: back };
  return { tiles, back: backBtn, cols };
}

export function drawLevels(ctx, ui, { tiles, back }, { stars, unlocked, totalStars, maxStars, hover, sel }) {
  const u = unit(ui);
  ctx.fillStyle = `rgba(${COL.shadeRgb},0.86)`;
  ctx.fillRect(0, 0, ui.w, ui.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = UI.text;
  ctx.font = `900 ${Math.round(u * 1.8)}px system-ui, sans-serif`;
  ctx.fillText(TXT.chooseLevel, ui.w / 2, u * 2);
  ctx.font = `700 ${Math.round(u * 0.9)}px system-ui, sans-serif`;
  ctx.fillStyle = UI.gold;
  ctx.fillText(`★ ${totalStars} / ${maxStars}`, ui.w / 2, u * 3.5);

  for (const t of tiles) {
    const i = t.arg;
    const open = i < unlocked;
    const hot = (hover && hover.action === 'level' && hover.arg === i) || sel === i;
    if (HORROR && NightUI.tombstone(ctx, t, { open, hot, picked: sel === i, stars: stars[i] }, drawStar, starFill)) continue;
    ctx.fillStyle = !open ? `rgba(${COL.creamRgb},0.07)` : hot ? COL.tileHot : `rgba(${COL.creamRgb},0.15)`;
    rr(ctx, t.x, t.y, t.w, t.h, t.w * 0.16);
    ctx.fill();
    if (sel === i) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = UI.gold;
      ctx.stroke();
    }
    const cx = t.x + t.w / 2;
    if (!open) {
      // padlock
      const s = t.w * 0.18;
      const cy = t.y + t.h * 0.48;
      ctx.strokeStyle = `rgba(${COL.creamRgb},0.35)`;
      ctx.lineWidth = s * 0.28;
      ctx.beginPath();
      ctx.arc(cx, cy - s * 0.2, s * 0.6, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = `rgba(${COL.creamRgb},0.35)`;
      rr(ctx, cx - s, cy - s * 0.2, s * 2, s * 1.5, s * 0.25);
      ctx.fill();
      continue;
    }
    ctx.fillStyle = UI.text;
    ctx.font = `900 ${Math.round(t.h * 0.34)}px system-ui, sans-serif`;
    ctx.fillText(String(i + 1), cx, t.y + t.h * 0.4);
    const r = t.w * 0.1;
    for (let k = 0; k < 3; k++) drawStar(ctx, cx + (k - 1) * r * 2.3, t.y + t.h * 0.76, r, starFill(stars[i], k));
  }

  if (HORROR) return NightUI.drawButtons(ctx, [back], hover);
  const hotBack = hover && hover.action === 'title';
  ctx.fillStyle = hotBack ? `rgba(${COL.creamRgb},0.28)` : `rgba(${COL.creamRgb},0.16)`;
  rr(ctx, back.x, back.y, back.w, back.h, back.h * 0.3);
  ctx.fill();
  ctx.fillStyle = UI.text;
  ctx.font = `800 ${Math.round(back.h * 0.4)}px system-ui, sans-serif`;
  ctx.fillText(back.label, back.x + back.w / 2, back.y + back.h / 2 + 1);
}

/** Pause + mute icons in the top-right corner. */
export function layoutIcons(ui, inset = { top: 0, right: 0 }) {
  const s = Math.max(40, unit(ui) * 2.2);
  const m = s * 0.25;
  return {
    mute: { action: 'mute', x: ui.w - inset.right - m - s, y: inset.top + m, w: s, h: s },
    pause: { action: 'pause', x: ui.w - inset.right - 2 * (m + s), y: inset.top + m, w: s, h: s },
  };
}

export function drawIcons(ctx, icons, { muted, showPause }) {
  const draw = (b, fn) => {
    ctx.fillStyle = `rgba(${COL.shadeRgb},0.45)`;
    rr(ctx, b.x, b.y, b.w, b.h, b.w * 0.25);
    ctx.fill();
    ctx.fillStyle = UI.text;
    ctx.strokeStyle = UI.text;
    fn(b.x + b.w / 2, b.y + b.h / 2, b.w);
  };
  if (showPause) {
    draw(icons.pause, (cx, cy, s) => {
      ctx.fillRect(cx - s * 0.2, cy - s * 0.22, s * 0.13, s * 0.44);
      ctx.fillRect(cx + s * 0.07, cy - s * 0.22, s * 0.13, s * 0.44);
    });
  }
  draw(icons.mute, (cx, cy, s) => {
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.28, cy - s * 0.09);
    ctx.lineTo(cx - s * 0.15, cy - s * 0.09);
    ctx.lineTo(cx, cy - s * 0.24);
    ctx.lineTo(cx, cy + s * 0.24);
    ctx.lineTo(cx - s * 0.15, cy + s * 0.09);
    ctx.lineTo(cx - s * 0.28, cy + s * 0.09);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, s * 0.07);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (muted) {
      ctx.moveTo(cx + s * 0.08, cy - s * 0.12);
      ctx.lineTo(cx + s * 0.3, cy + s * 0.12);
      ctx.moveTo(cx + s * 0.3, cy - s * 0.12);
      ctx.lineTo(cx + s * 0.08, cy + s * 0.12);
    } else {
      ctx.arc(cx + s * 0.02, cy, s * 0.14, -0.9, 0.9);
      ctx.moveTo(cx + s * 0.02 + Math.cos(-0.9) * s * 0.26, cy + Math.sin(-0.9) * s * 0.26);
      ctx.arc(cx + s * 0.02, cy, s * 0.26, -0.9, 0.9);
    }
    ctx.stroke();
    ctx.lineCap = 'butt';
  });
}

function pumpkinIcon(ctx, x, y, r, state, flash = 0) {
  // state: 'ok' | 'cracked' | 'lost' (fell out); flash 1 → 0 right after it was lost
  if (HORROR) return NightUI.pumpkinIcon(ctx, x, y, r, state, flash);
  if (flash > 0) {
    ctx.fillStyle = `rgba(${COL.lostFlashRgb},${0.75 * flash})`;
    ctx.beginPath();
    ctx.arc(x, y, r * (1.2 + 0.6 * (1 - flash)), 0, Math.PI * 2);
    ctx.fill();
    r *= 1 + 0.35 * flash;
  }
  const fills = { ok: UI.pumpkin, cracked: COL.iconCracked, lost: `rgba(${COL.creamRgb},0.18)` };
  ctx.fillStyle = fills[state];
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = state === 'ok' ? COL.pumpkinLine : state === 'cracked' ? COL.iconCrackedLine : `rgba(${COL.creamRgb},0.3)`;
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.42, r * 0.82, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (state === 'cracked') {
    // a jagged dark split down the middle
    ctx.strokeStyle = COL.iconSplit;
    ctx.lineWidth = Math.max(1.5, r * 0.2);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.1, y - r * 0.95);
    ctx.lineTo(x + r * 0.25, y - r * 0.4);
    ctx.lineTo(x - r * 0.2, y + r * 0.05);
    ctx.lineTo(x + r * 0.2, y + r * 0.5);
    ctx.lineTo(x - r * 0.05, y + r * 0.95);
    ctx.stroke();
  }
  if (state === 'ok') {
    ctx.strokeStyle = COL.vine;
    ctx.lineWidth = Math.max(1.5, r * 0.22);
    ctx.beginPath();
    ctx.moveTo(x, y - r * 0.7);
    ctx.lineTo(x + r * 0.15, y - r * 1.1);
    ctx.stroke();
  }
}

/**
 * Top-left HUD: level name, pumpkin icons (with a mark at the "need" count), progress bar, timer vs par.
 * hud = { level, name, left, total, need, progress 0..1, time, par, icons? [{ state, flash }] }
 */
export function drawHud(ctx, ui, hud, inset = { top: 0, left: 0 }) {
  const u = unit(ui);
  const x = inset.left + u * 0.8;
  let y = inset.top + u * 1.1;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const shadowText = (t, tx, ty, color = UI.text) => {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillText(t, tx + 1, ty + 1.5);
    ctx.fillStyle = color;
    ctx.fillText(t, tx, ty);
  };
  ctx.font = `800 ${Math.round(u * 0.95)}px system-ui, sans-serif`;
  shadowText(`${hud.level}. ${hud.name}`, x, y);

  // pumpkins: kept ones first, lost ones greyed out; a small tick under the "need" one
  y += u * 1.6;
  const r = u * 0.55;
  const step = r * 2.5;
  for (let i = 0; i < hud.total; i++) {
    const ic = hud.icons?.[i] ?? { state: i < hud.left ? 'ok' : 'lost', flash: 0 };
    pumpkinIcon(ctx, x + r + i * step, y, r, ic.state, ic.flash);
  }
  const nx = x + r + (hud.need - 1) * step;
  ctx.fillStyle = hud.left < hud.need + 1 ? UI.red : `rgba(${COL.creamRgb},0.7)`;
  ctx.beginPath();
  ctx.moveTo(nx - r * 0.45, y + r * 1.75);
  ctx.lineTo(nx + r * 0.45, y + r * 1.75);
  ctx.lineTo(nx, y + r * 1.2);
  ctx.fill();

  // progress to the flag
  y += u * 1.6;
  const bw = Math.min(ui.w * 0.35, u * 11);
  const bh = Math.max(6, u * 0.35);
  ctx.fillStyle = `rgba(${COL.shadeRgb},0.35)`;
  rr(ctx, x, y - bh / 2, bw, bh, bh / 2);
  ctx.fill();
  ctx.fillStyle = UI.gold;
  rr(ctx, x, y - bh / 2, Math.max(bh, bw * hud.progress), bh, bh / 2);
  ctx.fill();

  // timer: gold while under par, light once over it
  y += u * 1.3;
  ctx.font = `700 ${Math.round(u * 0.85)}px system-ui, sans-serif`;
  shadowText(`${hud.time.toFixed(1)} s`, x, y, hud.time <= hud.par ? UI.gold : UI.text);
  const tw = ctx.measureText(`${hud.time.toFixed(1)} s`).width;
  ctx.font = `600 ${Math.round(u * 0.7)}px system-ui, sans-serif`;
  shadowText(`  par ${hud.par} s`, x + tw, y, `rgba(${COL.creamRgb},0.75)`);
}

/** Short hint line at the bottom (first level only). */
export function drawHint(ctx, ui, text, alpha, cy = null) {
  if (alpha <= 0) return;
  const u = unit(ui);
  ctx.globalAlpha = Math.min(1, alpha);
  // shrink the text to fit narrow (upright phone) screens
  let size = Math.round(u * 0.9);
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  const maxW = ui.w * 0.92 - u * 2;
  const tw = ctx.measureText(text).width;
  if (tw > maxW) {
    size = Math.max(11, Math.floor((size * maxW) / tw));
    ctx.font = `700 ${size}px system-ui, sans-serif`;
  }
  const w = ctx.measureText(text).width + u * 2;
  const h = Math.max(size * 2.2, u * 1.6);
  const y = cy ?? ui.h - h / 2 - u * 1.2;
  ctx.fillStyle = `rgba(${COL.shadeRgb},0.6)`;
  rr(ctx, (ui.w - w) / 2, y - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = UI.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, ui.w / 2, y + 1);
  ctx.globalAlpha = 1;
}

/**
 * Touch pedals. Each zone is half the screen (left = brake, right = gas); the visible pedal sits
 * in its bottom corner. pedals = [{ name, x, y, w, h, px, py, pw, ph }] (p* = the drawn pedal).
 */
export function layoutPedals(ui, safe) {
  const u = unit(ui);
  const pw = Math.max(76, Math.min(u * 4.6, ui.w * 0.2));
  const ph = pw * 1.25;
  const m = Math.max(12, u * 0.8);
  const top = safe.top + Math.max(64, u * 5.5); // below the HUD and the icons
  const py = ui.h - safe.bottom - m - ph;
  const half = ui.w / 2;
  return [
    { name: 'brake', x: 0, y: top, w: half, h: ui.h - top, px: safe.left + m, py, pw, ph },
    { name: 'gas', x: half, y: top, w: ui.w - half, h: ui.h - top, px: ui.w - safe.right - m - pw, py, pw, ph },
  ];
}

export function drawPedals(ctx, pedals, held) {
  for (const p of pedals) {
    const down = held[p.name];
    const gas = p.name === 'gas';
    const sink = down ? p.ph * 0.04 : 0;
    ctx.globalAlpha = down ? 0.95 : 0.7;
    // pedal plate with grip ridges
    ctx.fillStyle = 'rgba(20,14,8,0.45)';
    rr(ctx, p.px, p.py + p.ph * 0.06, p.pw, p.ph, p.pw * 0.2);
    ctx.fill();
    ctx.fillStyle = gas ? (down ? '#7fd05a' : '#5fb444') : down ? '#ff6b5e' : '#e0473a';
    rr(ctx, p.px, p.py + sink, p.pw, p.ph - p.ph * 0.02, p.pw * 0.2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = Math.max(2, p.pw * 0.05);
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const y = p.py + sink + p.ph * (0.52 + i * 0.12);
      ctx.beginPath();
      ctx.moveTo(p.px + p.pw * 0.22, y);
      ctx.lineTo(p.px + p.pw * 0.78, y);
      ctx.stroke();
    }
    // arrow + label
    const cx = p.px + p.pw / 2;
    const cy = p.py + sink + p.ph * 0.2;
    const a = p.pw * 0.13;
    ctx.fillStyle = '#fff6e6';
    ctx.beginPath();
    if (gas) {
      ctx.moveTo(cx - a * 0.7, cy - a);
      ctx.lineTo(cx + a, cy);
      ctx.lineTo(cx - a * 0.7, cy + a);
    } else {
      ctx.moveTo(cx + a * 0.7, cy - a);
      ctx.lineTo(cx - a, cy);
      ctx.lineTo(cx + a * 0.7, cy + a);
    }
    ctx.fill();
    ctx.font = `900 ${Math.round(p.pw * 0.17)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(gas ? 'GAS' : 'BRAKE', cx, p.py + sink + p.ph * 0.33 + a * 0.4);
    ctx.globalAlpha = 1;
  }
}
