// On-screen controls, drawn in the canvas (CSS px): round buttons, stars, the result card and the little bursts
// of sand when a level is sorted. Buttons are plain rects { id, x, y, w, h }; main.js hit-tests them.
import { COL } from './theme.js';

const FONT = 'system-ui, "Segoe UI", sans-serif';
export const unit = (ui) => Math.max(14, Math.min(26, Math.min(ui.w, ui.h) * 0.035));

export const hitButton = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

/** kind 'main' (orange) or 'soft' (cream). icon: 'undo' | 'retry' | 'next' | null. */
export function drawButton(ctx, b, label, { kind = 'main', icon = null, off = false, hot = false } = {}) {
  const main = kind === 'main';
  ctx.save();
  ctx.globalAlpha = off ? 0.4 : 1;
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
  const fs = Math.round(b.h * 0.42);
  ctx.font = `800 ${fs}px ${FONT}`;
  const tw = label ? ctx.measureText(label).width : 0;
  const is = icon ? b.h * 0.42 : 0;
  const gap = icon && label ? b.h * 0.18 : 0;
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

function drawIcon(ctx, icon, x, y, s, ink) {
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
    const ex = x + Math.cos(a1) * r;
    const ey = y + Math.sin(a1) * r;
    const t = a1 + Math.PI / 2; // direction of travel at the end
    const h = s * 0.36;
    const [tx, ty, nx, ny] = [Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t)];
    ctx.beginPath();
    ctx.moveTo(ex + tx * h * 0.6, ey + ty * h * 0.6);
    ctx.lineTo(ex - tx * h * 0.25 + nx * h * 0.6, ey - ty * h * 0.25 + ny * h * 0.6);
    ctx.lineTo(ex - tx * h * 0.25 - nx * h * 0.6, ey - ty * h * 0.25 - ny * h * 0.6);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'undo') {
    // a curved arrow turning back to the left
    const a0 = -Math.PI * 0.95;
    const a1 = Math.PI * 0.35;
    ctx.beginPath();
    ctx.arc(x, y, r, a0, a1);
    ctx.stroke();
    const ax = x + Math.cos(a0) * r;
    const ay = y + Math.sin(a0) * r;
    const t = a0 - Math.PI / 2; // tangent at the start, pointing backwards along the arc
    const h = s * 0.3;
    ctx.beginPath();
    ctx.moveTo(ax + Math.cos(t) * h * 0.2, ay + Math.sin(t) * h * 0.2);
    ctx.lineTo(ax + Math.cos(t + 2.4) * h, ay + Math.sin(t + 2.4) * h);
    ctx.lineTo(ax + Math.cos(t - 2.4) * h, ay + Math.sin(t - 2.4) * h);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'next') {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.9, y);
    ctx.lineTo(x + r * 0.9, y);
    ctx.moveTo(x + r * 0.2, y - r * 0.7);
    ctx.lineTo(x + r * 0.9, y);
    ctx.lineTo(x + r * 0.2, y + r * 0.7);
    ctx.stroke();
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

/**
 * The top bar: level name, moves left and a little star meter showing how many stars the moves so far still
 * allow. Returns its buttons.
 */
export function drawTopBar(ctx, ui, info, hot) {
  const u = unit(ui);
  const top = Math.max(10, Math.min(ui.h * 0.03, 22));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COL.text;
  ctx.font = `800 ${Math.round(u * 1.15)}px ${FONT}`;
  ctx.fillText(info.title, ui.w / 2, top);
  ctx.font = `700 ${Math.round(u * 0.85)}px ${FONT}`;
  ctx.fillStyle = info.left <= 3 ? COL.textBad : COL.textSoft;
  const line = `${info.movesLabel}: ${info.left}`;
  const lw = ctx.measureText(line).width;
  const ss = u * 0.42;
  const sx = ui.w / 2 - (lw + ss * 6.8) / 2;
  ctx.textAlign = 'left';
  ctx.fillText(line, sx, top + u * 1.6);
  for (let i = 0; i < 3; i++) drawStar(ctx, sx + lw + ss * 1.7 + i * ss * 2.3, top + u * 1.6 + u * 0.47, ss, i < info.stars ? 1 : 0);
  // undo at the top left, restart at the top right
  const bh = Math.round(Math.max(36, Math.min(52, u * 2)));
  const pad = Math.round(Math.max(10, u * 0.6));
  const undo = { id: 'undo', x: pad, y: top, w: Math.round(bh * 2.6), h: bh };
  const retry = { id: 'retry', x: ui.w - pad - bh, y: top, w: bh, h: bh };
  drawButton(ctx, undo, info.undoLabel, { kind: 'soft', icon: 'undo', off: !info.canUndo, hot: hot === 'undo' });
  drawButton(ctx, retry, '', { kind: 'soft', icon: 'retry', hot: hot === 'retry' });
  return [undo, retry];
}

/**
 * The card shown when a level ends. r = { won, title, info, stars, t } (t = seconds since it opened).
 * Returns its buttons.
 */
export function drawResult(ctx, ui, r, labels, hot) {
  const u = unit(ui);
  const a = Math.min(1, r.t / 0.25);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = COL.dim;
  ctx.fillRect(0, 0, ui.w, ui.h);
  const cw = Math.min(ui.w * 0.86, u * 19);
  const ch = u * (r.won ? 13.2 : 10.6);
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
  ctx.fillStyle = r.won ? COL.text : COL.textBad;
  ctx.font = `900 ${Math.round(u * 1.9)}px ${FONT}`;
  ctx.fillText(r.title, ui.w / 2, cy + u * 2.2);
  let y = cy + u * 4.3;
  if (r.won) {
    // stars pop in one after the other
    drawStars(ctx, ui.w / 2, y + u * 0.6, u * 1.35, Math.min(r.stars, Math.max(0, (r.t - 0.35) / 0.3)));
    y += u * 3;
  }
  ctx.fillStyle = COL.textSoft;
  ctx.font = `700 ${Math.round(u * 0.9)}px ${FONT}`;
  ctx.fillText(r.info, ui.w / 2, y);
  const bh = Math.round(Math.max(40, Math.min(58, u * 2.3)));
  const by = cy + ch - bh - u * 1.4;
  const buttons = [];
  if (r.won) {
    const bw = (cw - u * 3.4) / 2;
    buttons.push({ id: 'retry', x: cx + u * 1.2, y: by, w: bw, h: bh }, { id: 'next', x: cx + cw - u * 1.2 - bw, y: by, w: bw, h: bh });
    drawButton(ctx, buttons[0], labels.retry, { kind: 'soft', icon: 'retry', hot: hot === 'retry' });
    drawButton(ctx, buttons[1], labels.next, { icon: 'next', hot: hot === 'next' });
  } else {
    const bw = Math.min(cw - u * 2.4, u * 9);
    buttons.push({ id: 'retry', x: ui.w / 2 - bw / 2, y: by, w: bw, h: bh });
    drawButton(ctx, buttons[0], labels.retry, { icon: 'retry', hot: hot === 'retry' });
  }
  ctx.restore();
  return a >= 1 ? buttons : [];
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
