// All canvas drawing. Art is drawn in code (flat cartoon style), no image files.
import { DIRS, isHorizontal } from './level.js';

export const COLORS = {
  bg: '#f4c95d',
  tileA: '#4a4f5c',
  tileB: '#454a56',
  kerb: '#e8e2d0',
  text: '#2b2118',
  heart: '#e23d4b',
  heartEmpty: 'rgba(43,33,24,0.2)',
  roof: '#262626',
  glass: '#bfe3f2',
  light: '#fff6c2',
  overlay: 'rgba(30,22,14,0.55)',
  panel: '#fff8e6',
  button: '#2fa84f',
  buttonText: '#ffffff',
  star: '#f7b500',
};

export const BODY_COLORS = ['#2fa84f', '#f2b705', '#1f8ac0', '#e4572e', '#8e5bd1', '#e83f8a', '#16a596', '#f08a24'];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function heartPath(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.35);
  ctx.bezierCurveTo(cx - s * 0.9, cy - s * 0.25, cx - s * 0.45, cy - s * 0.95, cx, cy - s * 0.45);
  ctx.bezierCurveTo(cx + s * 0.45, cy - s * 0.95, cx + s * 0.9, cy - s * 0.25, cx, cy + s * 0.35);
  ctx.closePath();
}

export function drawBackground(ctx, view) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, view.w, view.h);
}

export function drawBoard(ctx, layout, size) {
  const { boardX: bx, boardY: by, cell, boardSize: bs } = layout;
  const kerb = Math.max(4, cell * 0.12);
  ctx.fillStyle = COLORS.kerb;
  rr(ctx, bx - kerb, by - kerb, bs + kerb * 2, bs + kerb * 2, kerb * 1.5);
  ctx.fill();
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      ctx.fillStyle = (r + c) % 2 ? COLORS.tileA : COLORS.tileB;
      ctx.fillRect(bx + c * cell, by + r * cell, cell, cell);
    }
  }
}

/**
 * Top-down auto-rickshaw. Drawn facing +x, then rotated to its direction.
 * v.offset = cells moved along its direction (animation), v.shake / v.flash = hit feedback.
 */
export function drawVehicle(ctx, v, layout) {
  const { cell, boardX, boardY } = layout;
  const d = DIRS[v.dir];
  const horiz = isHorizontal(v.dir);
  let cx = boardX + (v.col + (horiz ? v.len : 1) / 2) * cell + d.dx * v.offset * cell;
  let cy = boardY + (v.row + (horiz ? 1 : v.len) / 2) * cell + d.dy * v.offset * cell;
  if (v.shake > 0) {
    const s = Math.sin(v.shakeT * 70) * v.shake * cell * 0.07;
    if (horiz) cy += s;
    else cx += s;
  }

  const L = v.len * cell - cell * 0.18; // length along the driving axis
  const W = cell * 0.7; // width
  const x0 = -L / 2;
  const y0 = -W / 2;

  ctx.save();
  ctx.globalAlpha = v.alpha ?? 1;
  ctx.translate(cx, cy);
  ctx.rotate(d.angle);

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  rr(ctx, x0 + cell * 0.03, y0 + cell * 0.07, L, W, W * 0.34);
  ctx.fill();

  // body
  ctx.fillStyle = v.color;
  rr(ctx, x0, y0, L, W, W * 0.34);
  ctx.fill();

  // canopy roof over the rear ~60%
  ctx.fillStyle = COLORS.roof;
  rr(ctx, x0 + L * 0.05, y0 + W * 0.1, L * 0.6, W * 0.8, W * 0.22);
  ctx.fill();

  // direction chevron on the roof (so the way it drives reads at a glance)
  const ax = x0 + L * 0.35;
  const as = W * 0.22;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(2, W * 0.08);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(ax - as * 0.5, -as);
  ctx.lineTo(ax + as * 0.5, 0);
  ctx.lineTo(ax - as * 0.5, as);
  ctx.stroke();

  // windshield
  ctx.fillStyle = COLORS.glass;
  rr(ctx, x0 + L * 0.7, y0 + W * 0.17, L * 0.09, W * 0.66, W * 0.08);
  ctx.fill();

  // headlight at the nose
  ctx.fillStyle = COLORS.light;
  ctx.beginPath();
  ctx.arc(x0 + L - W * 0.15, 0, W * 0.1, 0, Math.PI * 2);
  ctx.fill();

  // red flash when it crashes
  if (v.flash > 0) {
    ctx.fillStyle = `rgba(255,50,50,${v.flash * 0.55})`;
    rr(ctx, x0, y0, L, W, W * 0.34);
    ctx.fill();
  }
  ctx.restore();
}

function starPath(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r * 0.45 : r;
    ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
  }
  ctx.closePath();
}

function drawSpeaker(ctx, b, muted) {
  const { x, y, w: s } = b;
  ctx.fillStyle = 'rgba(43,33,24,0.12)';
  ctx.beginPath();
  ctx.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2);
  ctx.fill();
  const cx = x + s * 0.42;
  const cy = y + s / 2;
  const u = s * 0.12;
  ctx.fillStyle = COLORS.text;
  ctx.beginPath();
  ctx.moveTo(cx - u * 2, cy - u);
  ctx.lineTo(cx - u * 0.7, cy - u);
  ctx.lineTo(cx + u * 0.8, cy - u * 2.2);
  ctx.lineTo(cx + u * 0.8, cy + u * 2.2);
  ctx.lineTo(cx - u * 0.7, cy + u);
  ctx.lineTo(cx - u * 2, cy + u);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.text;
  ctx.lineWidth = Math.max(1.5, s * 0.06);
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (muted) {
    ctx.moveTo(cx + u * 1.8, cy - u * 1.1);
    ctx.lineTo(cx + u * 3.6, cy + u * 1.1);
    ctx.moveTo(cx + u * 3.6, cy - u * 1.1);
    ctx.lineTo(cx + u * 1.8, cy + u * 1.1);
  } else {
    ctx.arc(cx + u, cy, u * 1.7, -0.8, 0.8);
    ctx.moveTo(cx + u + Math.cos(-0.8) * u * 2.9, cy + Math.sin(-0.8) * u * 2.9);
    ctx.arc(cx + u, cy, u * 2.9, -0.8, 0.8);
  }
  ctx.stroke();
}

/** Mute button rect in the HUD (left end of the HUD row). */
export function muteButtonRect(layout) {
  const s = Math.round(layout.hudH * 0.46);
  return { x: layout.hudX, y: Math.round(layout.hudH * 0.55 - s / 2), w: s, h: s };
}

export function drawHud(ctx, view, layout, hud) {
  const { hudH, hudX, hudW } = layout;
  const midY = hudH * 0.55;
  const mb = muteButtonRect(layout);
  drawSpeaker(ctx, mb, hud.muted);

  ctx.fillStyle = COLORS.text;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `700 ${Math.round(hudH * 0.3)}px system-ui, sans-serif`;
  const levelX = hudX + mb.w + hudH * 0.15;
  const levelText = `Level ${hud.level}`;
  ctx.fillText(levelText, levelX, midY);
  const leftEnd = levelX + ctx.measureText(levelText).width;

  // hearts, right-aligned to the HUD edge; the one just lost "pops"
  const s = hudH * 0.25;
  const gap = s * 2.2;
  const heartsStart = hudX + hudW - s - (hud.maxHearts - 1) * gap - s;
  for (let i = 0; i < hud.maxHearts; i++) {
    const hx = hudX + hudW - s - (hud.maxHearts - 1 - i) * gap;
    const full = i < hud.hearts;
    let scale = 1;
    if (i === hud.hearts && hud.heartPop > 0) scale = 1 + hud.heartPop * 0.6;
    heartPath(ctx, hx, midY + s * 0.2, s * scale);
    ctx.fillStyle = full ? COLORS.heart : COLORS.heartEmpty;
    ctx.fill();
  }

  // title: in the HUD row if it fits between the left group and the hearts,
  // otherwise in the free band between HUD and board (portrait phones), otherwise hidden
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'center';
  let size = Math.round(hudH * 0.36);
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  const tw = ctx.measureText('Rickshaw Jam').width;
  const margin = hudH * 0.3;
  if (view.w / 2 - tw / 2 > leftEnd + margin && view.w / 2 + tw / 2 < heartsStart - margin) {
    ctx.fillText('Rickshaw Jam', view.w / 2, midY);
  } else {
    const band = layout.boardY - hudH;
    size = Math.round(Math.min(hudH * 0.5, band * 0.45));
    if (size >= 18) {
      ctx.font = `800 ${size}px system-ui, sans-serif`;
      ctx.fillText('Rickshaw Jam', view.w / 2, hudH + band * 0.45);
    }
  }
}

/**
 * Level-1 tutorial: a pulsing ring + tapping finger on a free auto, and a speech bubble.
 * (x, y) = centre of the target auto, t = seconds since the hint appeared.
 */
export function drawHint(ctx, view, layout, x, y, t, text) {
  const c = layout.cell;
  const pulse = (t * 1.4) % 1;

  ctx.strokeStyle = `rgba(255,255,255,${0.9 * (1 - pulse)})`;
  ctx.lineWidth = Math.max(3, c * 0.05);
  ctx.beginPath();
  ctx.arc(x, y, c * (0.35 + pulse * 0.45), 0, Math.PI * 2);
  ctx.stroke();

  // finger: a rounded "fingertip" that presses down every pulse
  const press = Math.sin(Math.min(1, pulse * 2) * Math.PI) * c * 0.08;
  const fx = x + c * 0.18;
  const fy = y + c * 0.22 + press;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = COLORS.text;
  ctx.lineWidth = Math.max(2, c * 0.03);
  rr(ctx, fx - c * 0.1, fy - c * 0.05, c * 0.2, c * 0.45, c * 0.1);
  ctx.fill();
  ctx.stroke();

  // bubble above the auto (or below it if there is no room on top)
  ctx.font = `700 ${Math.round(Math.max(14, c * 0.17))}px system-ui, sans-serif`;
  const tw = ctx.measureText(text).width;
  const bw = tw + c * 0.4;
  const bh = Math.max(30, c * 0.34);
  let by = y - c * 0.95 - bh;
  if (by < layout.boardY - bh * 0.4) by = y + c * 0.95;
  const bx = Math.min(Math.max(x - bw / 2, 8), view.w - bw - 8);
  ctx.fillStyle = COLORS.panel;
  rr(ctx, bx, by, bw, bh, bh / 2);
  ctx.fill();
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + bw / 2, by + bh / 2 + 1);
}

/** Panel + button rects for the overlay, sized to the board (used for drawing and hit-testing). */
export function overlayLayout(view, layout) {
  const pw = Math.min(view.w * 0.9, Math.max(300, layout.boardSize * 0.78));
  const ph = Math.min(view.h * 0.85, pw * 0.72);
  const px = (view.w - pw) / 2;
  const py = layout.boardY + (layout.boardSize - ph) / 2;
  const bw = pw * 0.6;
  const bh = Math.max(48, ph * 0.19);
  return {
    panel: { x: px, y: py, w: pw, h: ph },
    button: { x: px + (pw - bw) / 2, y: py + ph - bh - ph * 0.1, w: bw, h: bh },
  };
}

const easeOutBack = (p) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2;

/**
 * Win / lose panel. stars = 0..3 or null (no star row); t = seconds since it appeared
 * (drives the pop-in and the stars filling one by one: star i lands at STAR_TIMES[i]).
 */
export const STAR_TIMES = [0.3, 0.5, 0.7];

export function drawOverlay(ctx, view, layout, { title, subtitle, buttonLabel, stars = null, t = 1 }) {
  const { panel: p, button: b } = overlayLayout(view, layout);
  ctx.fillStyle = COLORS.overlay;
  ctx.globalAlpha = Math.min(1, t / 0.15);
  ctx.fillRect(0, 0, view.w, view.h);

  // pop-in around the panel centre
  const s = 0.8 + 0.2 * easeOutBack(Math.min(1, t / 0.28));
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
  ctx.scale(s, s);
  ctx.translate(-(p.x + p.w / 2), -(p.y + p.h / 2));

  ctx.fillStyle = COLORS.panel;
  rr(ctx, p.x, p.y, p.w, p.h, Math.max(16, p.h * 0.08));
  ctx.fill();

  const cx = p.x + p.w / 2;
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.round(p.h * 0.11)}px system-ui, sans-serif`;
  ctx.fillText(title, cx, p.y + p.h * 0.17);

  let subY = p.y + p.h * 0.42; // no star row: centre the line between title and button
  if (stars !== null) {
    const r = p.h * 0.085;
    const gap = r * 2.6;
    for (let i = 0; i < 3; i++) {
      const sx = cx + (i - 1) * gap;
      const sy = p.y + p.h * 0.36 + (i === 1 ? -r * 0.25 : 0);
      starPath(ctx, sx, sy, r);
      ctx.fillStyle = COLORS.heartEmpty;
      ctx.fill();
      const lt = t - STAR_TIMES[i];
      if (i < stars && lt > 0) {
        const k = Math.min(1, lt / 0.2);
        starPath(ctx, sx, sy, r * (k < 1 ? 1.6 - 0.6 * k : 1));
        ctx.fillStyle = COLORS.star;
        ctx.fill();
      }
    }
    subY = p.y + p.h * 0.53;
  }
  if (subtitle) {
    ctx.fillStyle = COLORS.text;
    ctx.font = `500 ${Math.round(p.h * 0.065)}px system-ui, sans-serif`;
    ctx.fillText(subtitle, cx, subY);
  }

  ctx.fillStyle = COLORS.button;
  rr(ctx, b.x, b.y, b.w, b.h, b.h / 2);
  ctx.fill();
  ctx.fillStyle = COLORS.buttonText;
  ctx.font = `800 ${Math.round(b.h * 0.42)}px system-ui, sans-serif`;
  ctx.fillText(buttonLabel, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.restore();
  ctx.globalAlpha = 1;
}
