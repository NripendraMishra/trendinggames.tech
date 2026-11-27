// On-screen controls and screens, drawn in the canvas (CSS px): buttons, stars, the top bar, cards (result and
// pause), the title and the level select, and the little bursts of sand when a level is sorted.
// Buttons are plain rects { id, x, y, w, h }; every draw function returns the buttons it drew and main.js
// hit-tests them.
import { COL, SAND, HORROR } from './theme.js';
import * as NightUI from './horror-ui.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';
export const unit = (ui) => Math.max(14, Math.min(26, Math.min(ui.w, ui.h) * 0.035));

export const hitButton = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

/** kind 'main' (orange) or 'soft' (cream). icon: 'undo' | 'retry' | 'next' | 'pause' | 'play' | 'grid' | 'home' | null. */
export function drawButton(ctx, b, label, { kind = 'main', icon = null, off = false, hot = false } = {}) {
  const main = kind === 'main';
  ctx.save();
  ctx.globalAlpha *= off ? 0.4 : 1;
  const r = Math.min(b.h / 2, b.w / 2);
  const press = hot && !off ? 1 : 0;
  // a darker edge under the button gives it some depth
  ctx.fillStyle = main ? COL.buttonLine : COL.buttonSoftLine;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y + b.h * 0.08, b.w, b.h, r);
  ctx.fill();
  ctx.fillStyle = main ? COL.button : COL.buttonSoft;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y + press * b.h * 0.05, b.w, b.h * (1 - press * 0.03), r);
  ctx.fill();
  ctx.strokeStyle = main ? COL.buttonLine : COL.buttonSoftLine;
  ctx.lineWidth = Math.max(1.5, b.h * 0.05);
  ctx.stroke();
  const ink = main ? COL.buttonText : COL.buttonSoftText;
  let fs = Math.round(b.h * 0.42);
  ctx.font = `800 ${fs}px ${FONT}`;
  const is = icon ? b.h * 0.42 : 0;
  const gap = icon && label ? b.h * 0.18 : 0;
  let tw = label ? ctx.measureText(label).width : 0;
  const room = b.w - b.h * 0.6 - is - gap;
  if (label && tw > room) {
    fs = Math.max(9, Math.floor((fs * room) / tw));
    ctx.font = `800 ${fs}px ${FONT}`;
    tw = ctx.measureText(label).width;
  }
  let x = b.x + b.w / 2 - (tw + is + gap) / 2;
  const cy = b.y + b.h / 2 + press * b.h * 0.04;
  if (icon) {
    drawIcon(ctx, icon, x + is / 2, cy, is, ink);
    x += is + gap;
  }
  if (label) {
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, cy + fs * 0.04);
  }
  ctx.restore();
}

function arrowHead(ctx, ex, ey, t, h) {
  const [tx, ty, nx, ny] = [Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t)];
  ctx.beginPath();
  ctx.moveTo(ex + tx * h * 0.6, ey + ty * h * 0.6);
  ctx.lineTo(ex - tx * h * 0.25 + nx * h * 0.6, ey - ty * h * 0.25 + ny * h * 0.6);
  ctx.lineTo(ex - tx * h * 0.25 - nx * h * 0.6, ey - ty * h * 0.25 - ny * h * 0.6);
  ctx.closePath();
  ctx.fill();
}

export function drawIcon(ctx, icon, x, y, s, ink) {
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = Math.max(2, s * 0.17);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = s * 0.42;
  if (icon === 'retry') {
    // round arrow, clockwise, with a gap at the top right and the head at its end
    const a0 = -Math.PI / 2 + 0.35;
    const a1 = a0 + Math.PI * 2 - 1.1;
    ctx.beginPath();
    ctx.arc(x, y, r, a0, a1);
    ctx.stroke();
    arrowHead(ctx, x + Math.cos(a1) * r, y + Math.sin(a1) * r, a1 + Math.PI / 2, s * 0.36);
  } else if (icon === 'undo') {
    // a curved arrow turning back to the left
    const a0 = -Math.PI * 0.95;
    const a1 = Math.PI * 0.35;
    ctx.beginPath();
    ctx.arc(x, y, r, a0, a1);
    ctx.stroke();
    arrowHead(ctx, x + Math.cos(a0) * r, y + Math.sin(a0) * r, a0 - Math.PI / 2, s * 0.36);
  } else if (icon === 'next') {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.9, y);
    ctx.lineTo(x + r * 0.9, y);
    ctx.moveTo(x + r * 0.2, y - r * 0.7);
    ctx.lineTo(x + r * 0.9, y);
    ctx.lineTo(x + r * 0.2, y + r * 0.7);
    ctx.stroke();
  } else if (icon === 'pause') {
    ctx.fillRect(x - r * 0.75, y - r * 0.9, r * 0.5, r * 1.8);
    ctx.fillRect(x + r * 0.25, y - r * 0.9, r * 0.5, r * 1.8);
  } else if (icon === 'play') {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.6, y - r * 0.95);
    ctx.lineTo(x + r * 0.95, y);
    ctx.lineTo(x - r * 0.6, y + r * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (icon === 'grid') {
    const c = r * 0.78;
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(x + dx * c * 0.62 - c * 0.48, y + dy * c * 0.62 - c * 0.48, c * 0.96, c * 0.96, c * 0.2);
      ctx.fill();
    }
  } else if (icon === 'home') {
    ctx.beginPath();
    ctx.moveTo(x - r, y - r * 0.05);
    ctx.lineTo(x, y - r);
    ctx.lineTo(x + r, y - r * 0.05);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(x - r * 0.68, y - r * 0.2, r * 1.36, r * 1.15, r * 0.12);
    ctx.fill();
  } else if (icon === 'sound' || icon === 'mute') {
    // a speaker, with waves or crossed out
    ctx.beginPath();
    ctx.moveTo(x - r * 0.95, y - r * 0.32);
    ctx.lineTo(x - r * 0.5, y - r * 0.32);
    ctx.lineTo(x - r * 0.02, y - r * 0.8);
    ctx.lineTo(x - r * 0.02, y + r * 0.8);
    ctx.lineTo(x - r * 0.5, y + r * 0.32);
    ctx.lineTo(x - r * 0.95, y + r * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, s * 0.12);
    if (icon === 'sound') {
      ctx.beginPath();
      ctx.arc(x + r * 0.1, y, r * 0.45, -0.8, 0.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + r * 0.1, y, r * 0.85, -0.8, 0.8);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(x + r * 0.3, y - r * 0.4);
      ctx.lineTo(x + r * 1.0, y + r * 0.4);
      ctx.moveTo(x + r * 1.0, y - r * 0.4);
      ctx.lineTo(x + r * 0.3, y + r * 0.4);
      ctx.stroke();
    }
  } else if (icon === 'lock') {
    ctx.lineWidth = Math.max(1.5, s * 0.13);
    ctx.beginPath();
    ctx.arc(x, y - r * 0.15, r * 0.55, Math.PI, 0);
    ctx.lineTo(x + r * 0.55, y + r * 0.1);
    ctx.moveTo(x - r * 0.55, y + r * 0.1);
    ctx.lineTo(x - r * 0.55, y - r * 0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(x - r * 0.85, y + r * 0.05, r * 1.7, r * 1.2, r * 0.25);
    ctx.fill();
  }
  ctx.restore();
}

/** A five-point star; lit = 0..1 (pops in with a little overshoot), off stars are drawn faint. */
export function drawStar(ctx, x, y, size, lit) {
  const k = lit > 0 ? 1 + Math.sin(Math.min(1, lit) * Math.PI) * 0.35 * (1 - Math.min(1, lit) * 0.4) : 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? size * 0.42 : size;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  if (lit > 0) {
    ctx.fillStyle = COL.star;
    ctx.fill();
    ctx.strokeStyle = COL.starLine;
    ctx.lineWidth = Math.max(1.5, size * 0.12);
    ctx.stroke();
  } else {
    ctx.fillStyle = COL.starOff;
    ctx.fill();
  }
  ctx.restore();
}

/** Three stars in a row, centred on x. lit = number of stars (fractions animate the last one). */
export function drawStars(ctx, x, y, size, lit) {
  for (let i = 0; i < 3; i++) drawStar(ctx, x + (i - 1) * size * 2.3, y, size, Math.max(0, Math.min(1, lit - i)));
}

/** A rounded corner button size for the current screen. */
const buttonH = (u) => Math.round(Math.max(36, Math.min(52, u * 2)));

/** Safe-area insets (notch, rounded corners, home bar) in CSS px; main.js keeps ui.safe up to date. */
const safeOf = (ui) => ui.safe || { top: 0, right: 0, bottom: 0, left: 0 };
/** y of the row of buttons at the top of every screen. */
const topY = (ui) => safeOf(ui).top + Math.max(10, Math.min(ui.h * 0.03, 22));
const sidePad = (u) => Math.round(Math.max(10, u * 0.6));

/**
 * Where the top bar's text goes: between the buttons when it fits, else on its own lines under them (upright
 * phones). Returns { y, bottom }: the y of the level name and the bottom of the whole bar.
 */
export function topBarText(ctx, ui, title, movesLine) {
  const u = unit(ui);
  const S = safeOf(ui);
  const top = topY(ui);
  const bh = buttonH(u);
  const pad = sidePad(u);
  const left = S.left + pad + Math.round(bh * 2.6); // undo's right edge
  const right = ui.w - S.right - pad - bh * 3 - pad * 1.2; // mute's left edge
  const free = Math.min(ui.w / 2 - left, right - ui.w / 2) - u * 0.4;
  ctx.save();
  ctx.font = `800 ${Math.round(u * 1.15)}px ${FONT}`;
  let need = ctx.measureText(title).width;
  ctx.font = `700 ${Math.round(u * 0.85)}px ${FONT}`;
  need = Math.max(need, ctx.measureText(movesLine).width + u * 0.42 * 6.8);
  ctx.restore();
  const y = need / 2 <= free ? top : top + bh + u * 0.5;
  return { y, bottom: y + u * 2.5 };
}

/**
 * The top bar while playing: level name, moves left and a little star meter showing how many stars the moves
 * so far still allow; undo at the top left, restart and pause at the top right. Returns its buttons.
 */
export function drawTopBar(ctx, ui, info, hot) {
  const u = unit(ui);
  const S = safeOf(ui);
  const top = topY(ui);
  const line = `${info.movesLabel}: ${info.left}`;
  const ty = topBarText(ctx, ui, info.title, line).y;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COL.text;
  ctx.font = `800 ${Math.round(u * 1.15)}px ${FONT}`;
  ctx.fillText(info.title, ui.w / 2, ty);
  ctx.font = `700 ${Math.round(u * 0.85)}px ${FONT}`;
  ctx.fillStyle = info.left <= 3 ? COL.textBad : COL.textSoft;
  const lw = ctx.measureText(line).width;
  const ss = u * 0.42;
  const sx = ui.w / 2 - (lw + ss * 6.8) / 2;
  ctx.textAlign = 'left';
  ctx.fillText(line, sx, ty + u * 1.6);
  for (let i = 0; i < 3; i++) drawStar(ctx, sx + lw + ss * 1.7 + i * ss * 2.3, ty + u * 1.6 + u * 0.47, ss, i < info.stars ? 1 : 0);
  const bh = buttonH(u);
  const pad = sidePad(u);
  const undo = { id: 'undo', x: S.left + pad, y: top, w: Math.round(bh * 2.6), h: bh };
  const pause = { id: 'pause', x: ui.w - S.right - pad - bh, y: top, w: bh, h: bh };
  const retry = { id: 'retry', x: pause.x - bh - pad * 0.6, y: top, w: bh, h: bh };
  const mute = { id: 'mute', x: retry.x - bh - pad * 0.6, y: top, w: bh, h: bh };
  drawButton(ctx, mute, '', { kind: 'soft', icon: info.muted ? 'mute' : 'sound', hot: hot === 'mute' });
  drawButton(ctx, undo, info.undoLabel, { kind: 'soft', icon: 'undo', off: !info.canUndo, hot: hot === 'undo' });
  drawButton(ctx, retry, '', { kind: 'soft', icon: 'retry', hot: hot === 'retry' });
  drawButton(ctx, pause, '', { kind: 'soft', icon: 'pause', hot: hot === 'pause' });
  return [undo, mute, retry, pause];
}

/**
 * A card in the middle of a dimmed screen (result, pause). c = { title, bad, sub, stars, info, badge,
 * buttons: [{ id, label, icon, kind }], t } — t = seconds since it opened; stars = null for no stars.
 * Buttons with no label are small squares; the others share the rest of the row. Returns its buttons.
 */
export function drawCard(ctx, ui, c, hot) {
  const u = unit(ui);
  const a = Math.min(1, c.t / 0.22);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = COL.dim;
  ctx.fillRect(0, 0, ui.w, ui.h);
  const bh = Math.round(Math.max(40, Math.min(58, u * 2.3)));
  const cw = Math.min(ui.w * 0.9, u * 20);
  const hasStars = c.stars !== null && c.stars !== undefined;
  const ch = u * 4.2 + (c.sub ? u * 1.4 : 0) + (hasStars ? u * 3.2 : 0) + (c.info ? u * 1.6 : 0) + (c.badge ? u * 1.5 : 0) + bh + u * 2.6;
  const cx = ui.w / 2 - cw / 2;
  const cy = ui.h / 2 - ch / 2 + (1 - a) * u * 2;
  ctx.fillStyle = COL.panel;
  ctx.strokeStyle = COL.panelLine;
  ctx.lineWidth = Math.max(2, u * 0.15);
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, ch, u * 1.1);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = c.bad ? COL.textBad : COL.text;
  ctx.font = `900 ${Math.round(u * 1.9)}px ${FONT}`;
  let y = cy + u * 2.3;
  if (HORROR) NightUI.cardTitle(ctx, c, ui.w / 2, y, u);
  ctx.fillText(c.title, ui.w / 2, y);
  y += u * 1.9;
  if (c.sub) {
    ctx.fillStyle = COL.textSoft;
    ctx.font = `700 ${Math.round(u * 0.85)}px ${FONT}`;
    ctx.fillText(c.sub, ui.w / 2, y - u * 0.3);
    y += u * 1.4;
  }
  if (hasStars) {
    // stars pop in one after the other
    drawStars(ctx, ui.w / 2, y + u * 1.1, u * 1.35, Math.min(c.stars, Math.max(0, (c.t - 0.35) / 0.3)));
    y += u * 3.2;
  }
  if (c.info) {
    ctx.fillStyle = COL.textSoft;
    ctx.font = `700 ${Math.round(u * 0.9)}px ${FONT}`;
    ctx.fillText(c.info, ui.w / 2, y + u * 0.3);
    y += u * 1.6;
  }
  if (c.badge) {
    // "New best!" pops in after the stars
    const k = Math.max(0, Math.min(1, (c.t - 1.3) / 0.25));
    ctx.save();
    ctx.globalAlpha *= k;
    ctx.translate(ui.w / 2, y + u * 0.35);
    ctx.scale(0.6 + k * 0.4, 0.6 + k * 0.4);
    ctx.fillStyle = COL.button;
    ctx.font = `900 ${Math.round(u * 0.95)}px ${FONT}`;
    ctx.fillText(c.badge, 0, 0);
    ctx.restore();
    y += u * 1.5;
  }
  // buttons: squares for icon-only ones, the rest share the width
  const pad = u * 1.2;
  const gap = u * 0.7;
  const list = c.buttons;
  const squares = list.filter((b) => !b.label).length;
  const wide = list.length - squares;
  const rowW = cw - pad * 2;
  const ww = wide ? (rowW - squares * bh - (list.length - 1) * gap) / wide : 0;
  const by = cy + ch - bh - u * 1.5;
  let x = cx + pad + (wide ? 0 : (rowW - squares * bh - (list.length - 1) * gap) / 2);
  const out = [];
  for (const b of list) {
    const r = { id: b.id, x, y: by, w: b.label ? ww : bh, h: bh };
    drawButton(ctx, r, b.label, { kind: b.kind || 'soft', icon: b.icon, hot: hot === b.id });
    out.push(r);
    x += r.w + gap;
  }
  ctx.restore();
  return a >= 0.6 ? out : [];
}

/** The game's name in sand: stripes of sand colours inside the letters. */
function drawSandTitle(ctx, text, x, y, size) {
  if (HORROR) return NightUI.title(ctx, text, x, y, size);
  ctx.save();
  ctx.font = `900 ${Math.round(size)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.fillStyle = COL.titleShadow;
  ctx.fillText(text, x, y + size * 0.07);
  const g = ctx.createLinearGradient(0, y - size * 0.42, 0, y + size * 0.42);
  const bands = COL.titleBands.map((k) => SAND[k]);
  bands.forEach((c, i) => {
    g.addColorStop(i / bands.length, c);
    g.addColorStop((i + 1) / bands.length - 0.001, c);
  });
  ctx.strokeStyle = COL.titleLine;
  ctx.lineWidth = size * 0.1;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Title screen (the demo bottles are drawn behind it by main.js). Returns its buttons. */
export function drawTitle(ctx, ui, t, info, hot) {
  const u = unit(ui);
  const size = Math.min(ui.w * 0.13, ui.h * 0.13, 110);
  const ty = safeOf(ui).top + Math.max(size * 0.75, ui.h * 0.13);
  drawSandTitle(ctx, t.title, ui.w / 2, ty, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.textSoft;
  ctx.font = `700 ${Math.round(u * 0.95)}px ${FONT}`;
  ctx.fillText(t.tagline, ui.w / 2, ty + size * 0.62);
  const bh = Math.round(Math.max(44, Math.min(62, u * 2.5)));
  const bw = Math.min(ui.w * 0.38, u * 9);
  const by = ty + size * 0.62 + u * 1.6;
  const gap = u * 0.8;
  const play = { id: 'play', x: ui.w / 2 - bw - gap / 2, y: by, w: bw, h: bh };
  const levels = { id: 'levels', x: ui.w / 2 + gap / 2, y: by, w: bw, h: bh };
  drawButton(ctx, play, t.play, { icon: 'play', hot: hot === 'play' });
  drawButton(ctx, levels, t.levels, { kind: 'soft', icon: 'grid', hot: hot === 'levels' });
  if (info.total > 0) {
    const ss = u * 0.5;
    ctx.font = `800 ${Math.round(u * 0.85)}px ${FONT}`;
    const line = `${info.total} / ${info.max}`;
    const lw = ctx.measureText(line).width;
    const lx = ui.w / 2 - (lw + ss * 2.6) / 2;
    const ly = by + bh + u * 1.3;
    drawStar(ctx, lx + ss, ly, ss, 1);
    ctx.fillStyle = COL.textSoft;
    ctx.textAlign = 'left';
    ctx.fillText(line, lx + ss * 2.6, ly + u * 0.05);
  }
  const sb = buttonH(u);
  const mute = { id: 'mute', x: ui.w - safeOf(ui).right - sidePad(u) - sb, y: topY(ui), w: sb, h: sb };
  drawButton(ctx, mute, '', { kind: 'soft', icon: info.muted ? 'mute' : 'sound', hot: hot === 'mute' });
  return [play, levels, mute];
}

/** Where the title's demo bottles go: below the buttons. */
export function titleDemoArea(ui) {
  const u = unit(ui);
  const S = safeOf(ui);
  const size = Math.min(ui.w * 0.13, ui.h * 0.13, 110);
  const ty = S.top + Math.max(size * 0.75, ui.h * 0.13);
  const top = ty + size * 0.62 + u * 1.6 + Math.max(44, Math.min(62, u * 2.5)) + u * 2.2;
  const w = ui.w - S.left - S.right;
  return { x: S.left + w * 0.08, y: top, w: w * 0.84, h: Math.max(60, ui.h - S.bottom - top - ui.h * 0.03) };
}

/**
 * Level select: a grid of tiles with the level number and its stars; locked ones show a lock.
 * s = { stars[], unlocked, total, max, current, t }. Returns its buttons (tiles are 'level:<i>').
 */
export function drawSelect(ctx, ui, t, s, hot) {
  const u = unit(ui);
  const S = safeOf(ui);
  const top = topY(ui);
  const bh = buttonH(u);
  const pad = sidePad(u);
  const back = { id: 'back', x: S.left + pad, y: top, w: bh, h: bh };
  drawButton(ctx, back, '', { kind: 'soft', icon: 'home', hot: hot === 'back' });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.text;
  ctx.font = `900 ${Math.round(u * 1.5)}px ${FONT}`;
  ctx.fillText(t.chooseLevel, ui.w / 2, top + bh / 2);
  // total stars at the top right
  const ss = u * 0.55;
  ctx.font = `800 ${Math.round(u * 0.9)}px ${FONT}`;
  const line = `${s.total} / ${s.max}`;
  const lw = ctx.measureText(line).width;
  ctx.textAlign = 'right';
  ctx.fillStyle = COL.textSoft;
  ctx.fillText(line, ui.w - S.right - pad, top + bh / 2);
  drawStar(ctx, ui.w - S.right - pad - lw - ss * 1.4, top + bh / 2, ss, 1);

  const n = s.stars.length;
  const cols = ui.w >= ui.h ? 5 : 4;
  const rows = Math.ceil(n / cols);
  const areaY = top + bh + u * 1.2;
  const areaH = ui.h - S.bottom - areaY - u * 1.2;
  const areaW = Math.min(ui.w - S.left - S.right - pad * 2, u * 40);
  const gap = u * 0.7;
  const tile = Math.min((areaW - gap * (cols - 1)) / cols, (areaH - gap * (rows - 1)) / rows, u * 6.5);
  const gx = S.left + (ui.w - S.left - S.right) / 2 - (cols * tile + (cols - 1) * gap) / 2;
  const gy = areaY + (areaH - (rows * tile + (rows - 1) * gap)) / 2;
  const out = [back];
  for (let i = 0; i < n; i++) {
    const r = { id: `level:${i}`, x: gx + (i % cols) * (tile + gap), y: gy + Math.floor(i / cols) * (tile + gap), w: tile, h: tile };
    const open = i < s.unlocked;
    // tiles pop in row by row
    const k = Math.max(0, Math.min(1, (s.t - Math.floor(i / cols) * 0.05) / 0.2));
    ctx.save();
    ctx.globalAlpha *= k;
    const cxm = r.x + tile / 2;
    const cym = r.y + tile / 2;
    ctx.translate(cxm, cym);
    const sc = 0.85 + 0.15 * k - (hot === r.id && open ? 0.04 : 0);
    ctx.scale(sc, sc);
    ctx.translate(-cxm, -cym);
    if (HORROR && NightUI.coffin(ctx, r, i, { open, current: i === s.current, hot: hot === r.id, stars: s.stars[i] }, drawStar, drawIcon)) { ctx.restore(); out.push(r); continue; }
    ctx.fillStyle = open ? COL.tileShadow : COL.tileLockedShadow;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y + tile * 0.05, tile, tile, tile * 0.2);
    ctx.fill();
    ctx.fillStyle = open ? COL.tile : COL.tileLocked;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, tile, tile, tile * 0.2);
    ctx.fill();
    ctx.strokeStyle = i === s.current && open ? COL.button : open ? COL.tileLine : COL.tileLockedLine;
    ctx.lineWidth = i === s.current && open ? Math.max(3, tile * 0.05) : Math.max(1.5, tile * 0.025);
    ctx.stroke();
    if (open) {
      ctx.fillStyle = COL.text;
      ctx.font = `900 ${Math.round(tile * 0.36)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), cxm, r.y + tile * 0.42);
      for (let k2 = 0; k2 < 3; k2++) drawStar(ctx, cxm + (k2 - 1) * tile * 0.22, r.y + tile * 0.76, tile * 0.09, k2 < s.stars[i] ? 1 : 0);
    } else {
      drawIcon(ctx, 'lock', cxm, cym - tile * 0.04, tile * 0.34, COL.tileLockedLine);
    }
    ctx.restore();
    out.push(r);
  }
  return out;
}

// ---------- bursts of sand grains ----------
export function createFx() {
  return [];
}

/** n grains shoot up from (x, y) in the confetti colours. */
export function burst(fx, x, y, n, size) {
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
    const v = 260 + Math.random() * 420;
    fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: COL.confetti[(Math.random() * COL.confetti.length) | 0], s: size * (0.7 + Math.random() * 0.8), life: 1.2 + Math.random() * 0.8, t: 0 });
  }
}

export function updateFx(fx, dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const p = fx[i];
    p.t += dt;
    p.vy += 1500 * dt;
    p.vx *= 1 - dt * 0.8;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.t >= p.life) fx.splice(i, 1);
  }
}

export function drawFx(ctx, fx) {
  for (const p of fx) {
    ctx.globalAlpha = Math.max(0, Math.min(1, (p.life - p.t) / 0.4));
    ctx.fillStyle = p.c;
    ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
  }
  ctx.globalAlpha = 1;
}
