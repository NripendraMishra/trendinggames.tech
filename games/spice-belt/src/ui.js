// Screens and HUD for Spice Belt. All sizes are CSS pixels (the caller sets the dpr transform).
import { drawJar } from './render.js';

export const UI = {
  text: '#fff3dc',
  gold: '#ffd36e',
  ink: '#2a1d14',
  panel: 'rgba(28,18,10,0.8)',
  red: '#ff6b5a',
};

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Set ctx.font at `size`, shrunk (to 10 px at least) so `text` fits in maxW. */
export function fitFont(ctx, text, weight, size, maxW) {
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
  ctx.fillStyle = full ? UI.gold : 'rgba(255,243,220,0.16)';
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
  ctx.strokeStyle = fill > 0 ? '#a8741a' : 'rgba(255,243,220,0.35)';
  ctx.stroke();
}

/** How much of star number i (0-based) a score of `stars` (in halves) fills. */
export const starFill = (stars, i) => Math.max(0, Math.min(1, stars - i));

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
  for (const b of buttons) {
    const hot = hover && hover.action === b.action && hover.arg === b.arg;
    ctx.fillStyle = b.primary ? (hot ? '#ffe08f' : UI.gold) : hot ? 'rgba(255,243,220,0.28)' : 'rgba(255,243,220,0.16)';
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
  ctx.lineWidth = Math.max(3, ts * 0.12);
  ctx.strokeStyle = '#3a2412';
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
    ctx.fillStyle = 'rgba(255,243,220,0.88)';
    const lines = Array.isArray(opts.sub) ? opts.sub : [opts.sub];
    lines.forEach((line, i) => {
      fitFont(ctx, line, 600, u * 0.95, ui.w * 0.94);
      ctx.fillText(line, cx, y + i * u * 1.4);
    });
  }
  drawButtons(ctx, opts.buttons ?? [], opts.hover);
  if (opts.footer) {
    ctx.fillStyle = 'rgba(255,243,220,0.6)';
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
  ctx.fillStyle = 'rgba(28,18,10,0.86)';
  ctx.fillRect(0, 0, ui.w, ui.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = UI.text;
  ctx.font = `900 ${Math.round(u * 1.8)}px system-ui, sans-serif`;
  ctx.fillText('Choose a level', ui.w / 2, u * 2);
  ctx.font = `700 ${Math.round(u * 0.9)}px system-ui, sans-serif`;
  ctx.fillStyle = UI.gold;
  ctx.fillText(`★ ${totalStars} / ${maxStars}`, ui.w / 2, u * 3.5);

  for (const t of tiles) {
    const i = t.arg;
    const open = i < unlocked;
    const hot = (hover && hover.action === 'level' && hover.arg === i) || sel === i;
    ctx.fillStyle = !open ? 'rgba(255,243,220,0.07)' : hot ? 'rgba(255,211,110,0.35)' : 'rgba(255,243,220,0.15)';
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
      ctx.strokeStyle = 'rgba(255,243,220,0.35)';
      ctx.lineWidth = s * 0.28;
      ctx.beginPath();
      ctx.arc(cx, cy - s * 0.2, s * 0.6, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,243,220,0.35)';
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

  const hotBack = hover && hover.action === 'title';
  ctx.fillStyle = hotBack ? 'rgba(255,243,220,0.28)' : 'rgba(255,243,220,0.16)';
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
    ctx.fillStyle = 'rgba(28,18,10,0.45)';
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
  ctx.fillStyle = 'rgba(28,18,10,0.6)';
  rr(ctx, (ui.w - w) / 2, y - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = UI.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, ui.w / 2, y + 1);
  ctx.globalAlpha = 1;
}

// ---------- in-game HUD: rounded pills along the top, icons (pause / mute) at the right ----------

/** Height of the HUD strip (the board is laid out below it). Narrow screens get a second row. */
export function hudLayout(ui, inset = { top: 0, left: 0, right: 0 }) {
  const s = Math.max(40, unit(ui) * 2.2); // same size as the icons
  const m = s * 0.25;
  const twoRows = ui.w < s * 16;
  return { s, m, twoRows, bottom: inset.top + m + s + (twoRows ? m + s : 0) + m * 0.5 };
}

function pill(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(28,18,10,0.55)';
  rr(ctx, x, y, w, h, h * 0.3);
  ctx.fill();
}

/**
 * hud = { level, name, done, total, bad, maxMiss, next: [colour], missFlash 0..1 }
 * Left: level + jars sorted. Right (before the icons): one ring per allowed broken jar.
 * Centre (or second row on narrow screens): the next jars in the chute.
 */
export function drawHud(ctx, ui, hud, inset = { top: 0, left: 0, right: 0 }) {
  const { s, m, twoRows } = hudLayout(ui, inset);
  const y = inset.top + m;
  ctx.textBaseline = 'middle';

  // misses, just left of the two icons
  const r = s * 0.2;
  const mw = hud.maxMiss * r * 2.6 + r * 1.2;
  const mx = ui.w - inset.right - 2 * (m + s) - m - mw;
  pill(ctx, mx, y, mw, s);
  for (let i = 0; i < hud.maxMiss; i++) {
    const cx = mx + r * 1.9 + i * r * 2.6;
    const cy = y + s / 2;
    const used = i < hud.bad;
    const flash = used && i === hud.bad - 1 ? hud.missFlash : 0;
    ctx.beginPath();
    ctx.arc(cx, cy, r * (1 + flash * 0.5), 0, Math.PI * 2);
    ctx.fillStyle = used ? UI.red : 'rgba(255,243,220,0.12)';
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.18);
    ctx.strokeStyle = UI.text;
    ctx.stroke();
    if (used) {
      const k = r * 0.45;
      ctx.beginPath();
      ctx.moveTo(cx - k, cy - k);
      ctx.lineTo(cx + k, cy + k);
      ctx.moveTo(cx + k, cy - k);
      ctx.lineTo(cx - k, cy + k);
      ctx.stroke();
    }
  }

  // level name + progress
  const lx = inset.left + m;
  const lw = Math.max(s * 3, Math.min(s * 6.5, mx - lx - m - (twoRows ? 0 : s * 5.2)));
  pill(ctx, lx, y, lw, s);
  ctx.textAlign = 'left';
  ctx.fillStyle = UI.text;
  fitFont(ctx, `${hud.level}. ${hud.name}`, 800, s * 0.34, lw - s * 0.5);
  ctx.fillText(`${hud.level}. ${hud.name}`, lx + s * 0.25, y + s * 0.34);
  ctx.fillStyle = 'rgba(255,243,220,0.7)';
  ctx.font = `600 ${Math.round(s * 0.26)}px system-ui, sans-serif`;
  ctx.fillText(`${hud.done} / ${hud.total} jars`, lx + s * 0.25, y + s * 0.72);

  // next jars
  if (hud.next.length) {
    const jw = s * 0.62;
    const nw = s * 1.3 + hud.next.length * jw;
    const nx = twoRows ? lx : (lx + lw + mx) / 2 - nw / 2;
    const ny = twoRows ? y + s + m : y;
    pill(ctx, nx, ny, nw, s);
    ctx.fillStyle = 'rgba(255,243,220,0.75)';
    ctx.font = `700 ${Math.round(s * 0.28)}px system-ui, sans-serif`;
    ctx.fillText('Next', nx + s * 0.22, ny + s / 2);
    hud.next.forEach((c, i) => drawJar(ctx, nx + s * 1.25 + i * jw + jw / 2, ny + s / 2, s * (i === 0 ? 1.15 : 0.95), c));
  }
}
