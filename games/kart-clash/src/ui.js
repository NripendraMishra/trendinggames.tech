// The screens, drawn in the canvas (CSS px): buttons and icons, the title, the arena select, the garage, the results
// card, the pause card and the pause button in the HUD. Buttons are plain rects { id, x, y, w, h }; every draw
// function returns the buttons it drew and main.js hit-tests them.
import { COL, TXT, HORROR } from './theme.js';
import * as NightUI from './horror-ui.js';
import { ARENAS } from './arena.js';
import { createWorld } from './sim.js';
import { WIN_PLACES } from './match.js';
import { drawGround, drawShadows, drawObstacles, drawCones } from './render.js';
import { drawBoxes } from './pickups.js';
import { drawKart, kartColor } from './kart.js';
import { PAINTS, DECALS, paintOf } from './garage.js';

const TAU = Math.PI * 2;
const FONT = 'system-ui, "Segoe UI", sans-serif';
export const unit = (ui) => Math.max(14, Math.min(26, Math.min(ui.w, ui.h) * 0.035));
export const hitButton = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
export const fill = (s, vals) => s.replace(/\{(\w+)\}/g, (_, k) => vals[k]);
const topY = (ui) => Math.max(10, Math.min(ui.h * 0.03, 22)) + (ui.safe ? ui.safe.top : 0);
const sidePad = (u) => Math.round(Math.max(10, u * 0.6));
const buttonH = (u) => Math.round(Math.max(36, Math.min(52, u * 2)));
const ease = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

function label(ctx, s, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = `${weight} ${Math.round(size)}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.textShadow;
  ctx.fillText(s, x + size * 0.05, y + size * 0.07);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

// ---------- buttons and icons ----------
/** kind 'main' (yellow) or 'soft' (dark). icon: see drawIcon. badge: a small red bubble at the top right. */
export function drawButton(ctx, b, text, { kind = 'main', icon = null, off = false, hot = false, badge = null } = {}) {
  const main = kind === 'main';
  ctx.save();
  ctx.globalAlpha *= off ? 0.45 : 1;
  const r = Math.min(b.h / 2, b.w / 2, b.h * 0.32);
  const press = hot && !off ? 1 : 0;
  ctx.fillStyle = main ? COL.buttonLine : COL.buttonSoftLine;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y + b.h * 0.09, b.w, b.h, r);
  ctx.fill();
  ctx.fillStyle = main ? COL.button : COL.buttonSoft;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y + press * b.h * 0.06, b.w, b.h * (1 - press * 0.03), r);
  ctx.fill();
  ctx.strokeStyle = main ? COL.buttonLine : COL.buttonSoftLine;
  ctx.lineWidth = Math.max(1.5, b.h * 0.05);
  ctx.stroke();
  if (hot && !off) {
    ctx.strokeStyle = main ? COL.buttonText : COL.tileHot;
    ctx.globalAlpha *= 0.5;
    ctx.lineWidth = Math.max(2, b.h * 0.06);
    ctx.stroke();
    ctx.globalAlpha /= 0.5;
  }
  const ink = main ? COL.buttonText : COL.buttonSoftText;
  let fs = Math.round(b.h * 0.4);
  ctx.font = `900 ${fs}px ${FONT}`;
  const is = icon ? b.h * 0.44 : 0;
  const gap = icon && text ? b.h * 0.2 : 0;
  let tw = text ? ctx.measureText(text).width : 0;
  const room = b.w - b.h * 0.6 - is - gap;
  if (text && tw > room) {
    fs = Math.max(9, Math.floor((fs * room) / tw));
    ctx.font = `900 ${fs}px ${FONT}`;
    tw = ctx.measureText(text).width;
  }
  let x = b.x + b.w / 2 - (tw + is + gap) / 2;
  const cy = b.y + b.h / 2 + press * b.h * 0.05;
  if (icon) {
    drawIcon(ctx, icon, x + is / 2, cy, is, ink);
    x += is + gap;
  }
  if (text) {
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, cy + fs * 0.04);
  }
  if (badge) {
    ctx.font = `900 ${Math.round(b.h * 0.3)}px ${FONT}`;
    const bw = Math.max(b.h * 0.42, ctx.measureText(badge).width + b.h * 0.26);
    const bx = b.x + b.w - bw * 0.7, by = b.y - b.h * 0.18;
    ctx.fillStyle = COL.badge;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, b.h * 0.42, b.h * 0.21);
    ctx.fill();
    ctx.fillStyle = COL.badgeText;
    ctx.textAlign = 'center';
    ctx.fillText(badge, bx + bw / 2, by + b.h * 0.22);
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

/** icon: 'play' | 'next' | 'retry' | 'pause' | 'home' | 'grid' | 'garage' | 'lock' | 'check' | 'coin' | 'sound' | 'mute'. */
export function drawIcon(ctx, icon, x, y, s, ink) {
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = Math.max(2, s * 0.17);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = s * 0.42;
  if (icon === 'play') {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.6, y - r * 0.95);
    ctx.lineTo(x + r * 0.95, y);
    ctx.lineTo(x - r * 0.6, y + r * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (icon === 'next') {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.9, y);
    ctx.lineTo(x + r * 0.9, y);
    ctx.moveTo(x + r * 0.2, y - r * 0.7);
    ctx.lineTo(x + r * 0.9, y);
    ctx.lineTo(x + r * 0.2, y + r * 0.7);
    ctx.stroke();
  } else if (icon === 'retry') {
    const a0 = -Math.PI / 2 + 0.35, a1 = a0 + TAU - 1.1;
    ctx.beginPath();
    ctx.arc(x, y, r, a0, a1);
    ctx.stroke();
    arrowHead(ctx, x + Math.cos(a1) * r, y + Math.sin(a1) * r, a1 + Math.PI / 2, s * 0.36);
  } else if (icon === 'pause') {
    ctx.fillRect(x - r * 0.75, y - r * 0.9, r * 0.5, r * 1.8);
    ctx.fillRect(x + r * 0.25, y - r * 0.9, r * 0.5, r * 1.8);
  } else if (icon === 'home') {
    ctx.beginPath();
    ctx.moveTo(x - r, y - r * 0.05);
    ctx.lineTo(x, y - r);
    ctx.lineTo(x + r, y - r * 0.05);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(x - r * 0.68, y - r * 0.2, r * 1.36, r * 1.15, r * 0.12);
    ctx.fill();
  } else if (icon === 'grid') {
    const c = r * 0.78;
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) {
        ctx.beginPath();
        ctx.roundRect(x + dx * c * 0.62 - c * 0.48, y + dy * c * 0.62 - c * 0.48, c * 0.96, c * 0.96, c * 0.2);
        ctx.fill();
      }
  } else if (icon === 'garage') {
    // a spanner
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 4);
    ctx.lineWidth = r * 0.5;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.35);
    ctx.lineTo(0, r * 1.05);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -r * 0.55, r * 0.55, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillRect(-r * 0.18, -r * 1.2, r * 0.36, r * 0.75);
    ctx.restore();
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
  } else if (icon === 'check') {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.85, y + r * 0.05);
    ctx.lineTo(x - r * 0.2, y + r * 0.7);
    ctx.lineTo(x + r * 0.9, y - r * 0.65);
    ctx.stroke();
  } else if (icon === 'coin') {
    drawCoin(ctx, x, y, r * 1.05);
  } else if (icon === 'sound' || icon === 'mute') {
    // a speaker, with sound waves or a cross
    const sx = x - r * 0.35;
    ctx.beginPath();
    ctx.moveTo(sx - r * 0.65, y - r * 0.32);
    ctx.lineTo(sx - r * 0.25, y - r * 0.32);
    ctx.lineTo(sx + r * 0.25, y - r * 0.8);
    ctx.lineTo(sx + r * 0.25, y + r * 0.8);
    ctx.lineTo(sx - r * 0.25, y + r * 0.32);
    ctx.lineTo(sx - r * 0.65, y + r * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, s * 0.12);
    if (icon === 'sound') {
      for (const rr of [0.45, 0.85]) {
        ctx.beginPath();
        ctx.arc(sx + r * 0.3, y, r * rr, -0.8, 0.8);
        ctx.stroke();
      }
    } else {
      const cx = x + r * 0.6, c = r * 0.32;
      ctx.beginPath();
      ctx.moveTo(cx - c, y - c);
      ctx.lineTo(cx + c, y + c);
      ctx.moveTo(cx + c, y - c);
      ctx.lineTo(cx - c, y + c);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawCoin(ctx, x, y, r) {
  ctx.save();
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
  ctx.fillStyle = COL.coinShine;
  ctx.beginPath();
  ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.12, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A coin and a number; align 'left' | 'right' | 'center'. Returns its width. */
export function drawCoins(ctx, x, y, u, n, align = 'left', color = COL.text) {
  ctx.save();
  ctx.font = `900 ${Math.round(u)}px ${FONT}`;
  const s = String(n);
  const r = u * 0.52;
  const w = r * 2.5 + ctx.measureText(s).width;
  const x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  drawCoin(ctx, x0 + r, y, r);
  label(ctx, s, x0 + r * 2.5, y + u * 0.04, u, color, 'left', 900);
  ctx.restore();
  return w;
}

/** A medal for a best place (1st gold, 2nd silver, 3rd bronze) with the number on it. */
function drawMedal(ctx, x, y, r, place) {
  ctx.save();
  ctx.fillStyle = COL.medalLine;
  ctx.beginPath();
  ctx.arc(x, y + r * 0.12, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COL.medal[place - 1];
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COL.buttonText;
  ctx.font = `900 ${Math.round(r * 1.2)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(place), x, y + r * 0.06);
  ctx.restore();
}

function cardBox(ctx, x, y, w, h, u) {
  ctx.fillStyle = COL.card;
  ctx.strokeStyle = COL.cardLine;
  ctx.lineWidth = Math.max(2, u * 0.12);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, u * 1.0);
  ctx.fill();
  ctx.stroke();
}

/** The top bar of the menus: a home button at the left, a heading in the middle, the coins at the right. */
function topBar(ctx, ui, u, heading, coins, hot) {
  const top = topY(ui), bh = buttonH(u), pad = sidePad(u);
  const S = ui.safe || { left: 0, right: 0 };
  const back = { id: 'back', x: pad + S.left, y: top, w: bh, h: bh };
  drawButton(ctx, back, '', { kind: 'soft', icon: 'home', hot: hot === 'back' });
  label(ctx, heading, ui.w / 2, top + bh / 2, u * 1.45, COL.text, 'center', 900);
  drawCoins(ctx, ui.w - pad - S.right, top + bh / 2, u * 1.1, coins, 'right');
  return { back, bottom: top + bh };
}

// ---------- a kart for the screens ----------
/** The player's kart at (x, y), `size` px long, turned by a (radians), wheels rolling with t. */
export function drawShowKart(ctx, x, y, size, a, look, t, steer = 0) {
  const s = size / 70;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  drawKart(ctx, { x: 0, y: 0, a, steer, color: 0, paint: look.paint, metal: look.metal, decal: look.decal, num: 1, boost: 0, boostMax: 1, roll: t * 40 }, t);
  ctx.restore();
}

/** The garage look { paint: colour, metal, decal } for paint and decal ids. */
export const lookOf = (paintId, decalId) => ({ paint: COL.paints[paintId] || COL.paints.red, metal: !!paintOf(paintId).metal, decal: decalId });

// ---------- title ----------
/** The name in chunky racing letters, leaning forward, on a checkered band. */
function drawTitleName(ctx, text, x, y, size, maxW) {
  ctx.save();
  ctx.font = `italic 900 ${Math.round(size)}px ${FONT}`;
  const tw = Math.min(maxW, ctx.measureText(text).width);
  const k = Math.min(1, maxW / ctx.measureText(text).width);
  // checkered band behind the name
  const bw = tw + size * 1.4, bh = size * 0.5, q = bh / 2;
  ctx.save();
  ctx.translate(x, y + size * 0.05);
  ctx.transform(1, 0, -0.18, 1, 0, 0);
  ctx.beginPath();
  ctx.rect(-bw / 2, -bh / 2, bw, bh);
  ctx.clip();
  for (let i = 0; i * q < bw; i++)
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? COL.checkA : COL.checkB;
      ctx.fillRect(-bw / 2 + i * q, -bh / 2 + j * q, q + 0.5, q + 0.5);
    }
  ctx.restore();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.fillStyle = COL.titleShadow;
  ctx.fillText(text, size * 0.04, size * 0.1);
  ctx.strokeStyle = COL.titleLine;
  ctx.lineWidth = size * 0.16;
  ctx.strokeText(text, 0, 0);
  const g = ctx.createLinearGradient(0, -size * 0.42, 0, size * 0.42);
  g.addColorStop(0, COL.titleLight);
  g.addColorStop(0.45, COL.titleFill);
  g.addColorStop(1, COL.titleDark);
  ctx.fillStyle = g;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/**
 * Title screen over the running demo match: the name, a line about the game, Play (the arena it starts),
 * Arenas and Garage, and the coins and arenas won. info = { arena, coins, won, t }. Returns its buttons.
 */
export function drawTitle(ctx, ui, info, time, hot) {
  const u = unit(ui);
  const g = ctx.createLinearGradient(0, 0, 0, ui.h);
  g.addColorStop(0, COL.dimDeep);
  g.addColorStop(0.55, COL.dim);
  g.addColorStop(1, COL.dimDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ui.w, ui.h);
  if (HORROR) NightUI.webs(ctx, ui);
  const a = ease(info.t / 0.5);
  const size = Math.min(ui.w * 0.11, ui.h * 0.13, 110);
  const bh = Math.round(Math.max(48, Math.min(66, u * 2.6)));
  const stackH = size + u * 1.6 + u * 2.2 + bh * 2 + u * 1.0 + u * 2.4;
  const y0 = Math.max(u, (ui.h - stackH) * 0.42);
  const ty = y0 + size * 0.5 - (1 - a) * u * 2;
  ctx.globalAlpha = a;
  if (HORROR) NightUI.title(ctx, TXT.title, ui.w / 2, ty, size, ui.w * 0.9);
  else drawTitleName(ctx, TXT.title, ui.w / 2, ty, size, ui.w * 0.9);
  label(ctx, TXT.tagline, ui.w / 2, ty + size * 0.5 + u * 1.5, u * 0.95, COL.text, 'center', 800);
  // Play is big; Arenas and Garage share the row under it
  const bw = Math.min(ui.w * 0.8, u * 15);
  const py = ty + size * 0.5 + u * 3.2;
  const play = { id: 'play', x: ui.w / 2 - bw / 2, y: py, w: bw, h: bh };
  const gap = u * 0.7;
  const sh = Math.round(bh * 0.82);
  const arenas = { id: 'arenas', x: play.x, y: py + bh + u * 1.0, w: (bw - gap) / 2, h: sh };
  const garage = { id: 'garage', x: play.x + (bw + gap) / 2, y: arenas.y, w: (bw - gap) / 2, h: sh };
  const pulse = 1 + 0.025 * Math.sin(time * 4);
  ctx.save();
  ctx.translate(ui.w / 2, py + bh / 2);
  ctx.scale(pulse, pulse);
  ctx.translate(-ui.w / 2, -(py + bh / 2));
  drawButton(ctx, play, `${TXT.play} · ${TXT.arena} ${info.arena + 1}`, { icon: 'play', hot: hot === 'play' });
  ctx.restore();
  drawButton(ctx, arenas, TXT.arenas, { kind: 'soft', icon: 'grid', hot: hot === 'arenas' });
  drawButton(ctx, garage, TXT.garage, { kind: 'soft', icon: 'garage', hot: hot === 'garage', badge: info.canBuy ? '!' : null });
  // coins and arenas won
  const ly = arenas.y + sh + u * 1.6;
  ctx.font = `900 ${Math.round(u)}px ${FONT}`;
  const wonS = `${info.won} / ${ARENAS.length}`;
  const ww = u * 1.3 + ctx.measureText(wonS).width;
  const cw = u * 0.52 * 2.5 + ctx.measureText(String(info.coins)).width;
  const x0 = ui.w / 2 - (ww + u * 2 + cw) / 2;
  drawMedal(ctx, x0 + u * 0.5, ly, u * 0.5, 1);
  label(ctx, wonS, x0 + u * 1.3, ly + u * 0.04, u, COL.text, 'left', 900);
  drawCoins(ctx, x0 + ww + u * 2, ly, u, info.coins);
  // sound on / off in the top right corner
  const mb = buttonH(u);
  const mute = { id: 'mute', x: ui.w - sidePad(u) - mb - (ui.safe ? ui.safe.right : 0), y: topY(ui), w: mb, h: mb };
  drawButton(ctx, mute, '', { kind: 'soft', icon: info.muted ? 'mute' : 'sound', hot: hot === 'mute' });
  ctx.globalAlpha = 1;
  return a > 0.5 ? [play, arenas, garage, mute] : [];
}

// ---------- arena select ----------
const thumbs = new Map();
/** A picture of arena i from above (cached), fitted into w x h CSS px. */
function arenaThumb(i, w, h, dpr) {
  const key = `${i}:${Math.round(w)}x${Math.round(h)}@${dpr}`;
  if (thumbs.has(key)) return thumbs.get(key);
  const a = ARENAS[i];
  const c = document.createElement('canvas');
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const g = c.getContext('2d');
  const m = 90;
  const s = Math.max((w * dpr) / (a.w + 2 * m), (h * dpr) / (a.h + 2 * m)); // fill the box; the arena's edges may crop a bit
  const fit = Math.min((w * dpr) / (a.w + 2 * m), (h * dpr) / (a.h + 2 * m));
  const z = Math.min(s, fit * 1.18);
  g.setTransform(z, 0, 0, z, c.width / 2 - (a.w / 2) * z, c.height / 2 - (a.h / 2) * z);
  const view = { x0: a.w / 2 - c.width / 2 / z, y0: a.h / 2 - c.height / 2 / z, x1: a.w / 2 + c.width / 2 / z, y1: a.h / 2 + c.height / 2 / z };
  const world = createWorld(a, 1);
  drawGround(g, a, view, 0);
  drawShadows(g, a);
  drawObstacles(g, world, 0);
  drawBoxes(g, world, 0);
  drawCones(g, world.cones);
  thumbs.set(key, c);
  return c;
}

/** How hard an arena's bots are, 1..5 pips (from its skill mix). */
export function arenaPips(a) {
  const s = a.skill.reduce((n, x) => n + (x === 'hard' ? 2 : x === 'normal' ? 1 : 0), 0) / 14;
  return Math.max(1, Math.min(5, 1 + Math.round(s * 5.6)));
}

/**
 * Arena select: a grid of tiles (picture, number and name, difficulty, best place); locked ones show a lock.
 * s = { best[], open, sel, coins, t, dpr }. Returns its buttons (tiles are 'arena:<i>').
 */
export function drawArenas(ctx, ui, s, hot) {
  const u = unit(ui);
  ctx.fillStyle = COL.dimDeep;
  ctx.fillRect(0, 0, ui.w, ui.h);
  if (HORROR) NightUI.webs(ctx, ui);
  const bar = topBar(ctx, ui, u, TXT.chooseArena, s.coins, hot);
  const out = [bar.back];
  const n = ARENAS.length;
  const cols = ui.w >= ui.h ? 4 : 2;
  const rows = Math.ceil(n / cols);
  const pad = sidePad(u);
  const areaY = bar.bottom + u * 1.0, areaH = ui.h - areaY - u * 1.0 - (ui.safe ? ui.safe.bottom : 0);
  const areaW = Math.min(ui.w - pad * 2 - (ui.safe ? ui.safe.left + ui.safe.right : 0), u * 46);
  const gap = u * 0.7;
  const tw = Math.min((areaW - gap * (cols - 1)) / cols, ((areaH - gap * (rows - 1)) / rows) * 1.25);
  const th = tw * 0.8;
  const gx = ui.w / 2 - (cols * tw + (cols - 1) * gap) / 2;
  const gy = areaY + (areaH - (rows * th + (rows - 1) * gap)) / 2;
  const fs = Math.max(11, Math.min(u * 0.8, tw * 0.075));
  for (let i = 0; i < n; i++) {
    const a = ARENAS[i];
    const r = { id: `arena:${i}`, x: gx + (i % cols) * (tw + gap), y: gy + Math.floor(i / cols) * (th + gap), w: tw, h: th };
    const open = i < s.open;
    const k = ease((s.t - i * 0.035) / 0.25);
    const on = (hot === r.id || s.sel === i) && open;
    ctx.save();
    ctx.globalAlpha *= k;
    const cx = r.x + tw / 2, cy = r.y + th / 2;
    ctx.translate(cx, cy);
    const sc = (0.9 + 0.1 * k) * (on ? 1.03 : 1);
    ctx.scale(sc, sc);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = open ? COL.tile : COL.tileLocked;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, tw, th, u * 0.6);
    ctx.fill();
    // the picture
    const ip = Math.max(4, u * 0.3);
    const iw = tw - ip * 2, ih = th * 0.62;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(r.x + ip, r.y + ip, iw, ih, u * 0.4);
    ctx.clip();
    ctx.drawImage(arenaThumb(i, iw, ih, s.dpr), r.x + ip, r.y + ip, iw, ih);
    if (!open) {
      ctx.fillStyle = COL.dimDeep;
      ctx.fillRect(r.x, r.y, tw, th);
    }
    ctx.restore();
    // number, name, pips, best
    const ty = r.y + ip + ih + (th - ip - ih) * 0.34;
    label(ctx, `${i + 1}  ${a.name}`, r.x + ip * 1.6, ty, fs * 1.08, open ? COL.text : COL.textDim, 'left', 900);
    const by = r.y + ip + ih + (th - ip - ih) * 0.74;
    if (open) {
      const pr = fs * 0.28;
      for (let j = 0; j < 5; j++) {
        ctx.fillStyle = j < arenaPips(a) ? COL.pip : COL.pipOff;
        ctx.beginPath();
        ctx.arc(r.x + ip * 1.6 + pr + j * pr * 2.7, by, pr, 0, TAU);
        ctx.fill();
      }
      const b = s.best[i];
      if (b >= 1 && b <= WIN_PLACES) {
        drawMedal(ctx, r.x + tw - ip * 1.6 - fs * 0.62, by - fs * 0.1, fs * 0.62, b);
        label(ctx, TXT.best, r.x + tw - ip * 1.6 - fs * 1.5, by, fs * 0.82, COL.textDim, 'right', 700);
      } else
        label(ctx, b ? `${TXT.best} ${TXT.place[b - 1]}` : TXT.notPlayed, r.x + tw - ip * 1.6, by, fs * 0.82, COL.textDim, 'right', 700);
    } else {
      label(ctx, fill(TXT.locked, { n: i }), r.x + ip * 1.6, by, fs * 0.82, COL.textDim, 'left', 700);
      drawIcon(ctx, 'lock', r.x + tw / 2, r.y + ip + ih / 2, Math.min(ih * 0.4, u * 2), COL.lockInk);
    }
    ctx.strokeStyle = on ? COL.tileHot : COL.tileLine;
    ctx.lineWidth = on ? Math.max(3, u * 0.18) : 1.5;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, tw, th, u * 0.6);
    ctx.stroke();
    if (HORROR) NightUI.tile(ctx, r, i, open, u);
    ctx.restore();
    out.push(r);
  }
  return out;
}

// ---------- garage ----------
/**
 * The garage: the kart on a turntable, a row of paint swatches and a row of decals, and one button that buys or
 * puts on the chosen one. g = { prog, row ('paint' | 'decal'), paint, decal (the ids being tried), t }.
 * Returns its buttons (swatches 'paint:<id>', decals 'decal:<id>', 'action').
 */
export function drawGarage(ctx, ui, g, time, hot) {
  const u = unit(ui);
  const p = g.prog;
  ctx.fillStyle = COL.dimDeep;
  ctx.fillRect(0, 0, ui.w, ui.h);
  if (HORROR) NightUI.webs(ctx, ui);
  const bar = topBar(ctx, ui, u, TXT.garage, p.coins, hot);
  const out = [bar.back];
  const S = ui.safe || { left: 0, right: 0, bottom: 0 };
  const pad = sidePad(u) * 2;
  const wide = ui.w >= ui.h * 1.1;
  const top = bar.bottom + u * 1.0, bottom = ui.h - u * 1.0 - S.bottom;
  // where the kart and the lists go
  const kartBox = wide
    ? { x: pad + S.left, y: top, w: (ui.w - S.left - S.right - pad * 3) * 0.44, h: bottom - top }
    : { x: pad + S.left, y: top, w: ui.w - S.left - S.right - pad * 2, h: (bottom - top) * 0.36 };
  const listBox = wide
    ? { x: kartBox.x + kartBox.w + pad, y: top, w: ui.w - S.left - S.right - kartBox.w - pad * 3, h: bottom - top }
    : { x: pad + S.left, y: kartBox.y + kartBox.h + u * 0.6, w: ui.w - S.left - S.right - pad * 2, h: bottom - kartBox.y - kartBox.h - u * 0.6 };

  // the kart on a turntable, turning slowly
  const kx = kartBox.x + kartBox.w / 2, ky = kartBox.y + kartBox.h * 0.46;
  const ks = Math.min(kartBox.w * 0.62, kartBox.h * 0.7);
  ctx.fillStyle = COL.tile;
  ctx.beginPath();
  ctx.ellipse(kx, ky + ks * 0.05, ks * 0.62, ks * 0.62, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = COL.tileLine;
  ctx.lineWidth = Math.max(2, u * 0.15);
  ctx.setLineDash([u * 0.6, u * 0.5]);
  ctx.lineDashOffset = -time * u * 2;
  ctx.stroke();
  ctx.setLineDash([]);
  drawShowKart(ctx, kx, ky, ks, -Math.PI / 2 + time * 0.6, lookOf(g.paint, g.decal), time, Math.sin(time * 0.8) * 0.6);
  const names = `${TXT.paintNames[g.paint]} · ${TXT.decalNames[g.decal]}`;
  label(ctx, names, kx, Math.min(kartBox.y + kartBox.h - u * 0.6, ky + ks * 0.72 + u * 0.8), u * 0.95, COL.text, 'center', 800);

  // the lists
  const lw = Math.min(listBox.w, u * 24);
  const lx = listBox.x + (listBox.w - lw) / 2;
  const bh = Math.round(Math.max(44, Math.min(60, u * 2.4)));
  const head = u * 1.6;
  // paints: 6 per row, 2 rows; decals: 3 per row, 2 rows (wide tiles, the kart side on so the decal reads)
  const pc = 6, dc = 3;
  const gapP = u * 0.5;
  let sw = (lw - gapP * (pc - 1)) / pc;
  let dw = (lw - gapP * (dc - 1)) / dc, dh = dw * 0.5;
  // shrink both rows together if they do not fit the height
  const need = head * 2 + sw * 2 + dh * 2 + gapP * 2 + u * 2.6 + bh;
  const k = Math.min(1, listBox.h / need);
  sw *= k;
  dw *= k;
  dh *= k;
  const lx2 = lx + (lw - (sw * pc + gapP * (pc - 1))) / 2;
  const blockH = head + sw * 2 + gapP + u * 1.2 + head + dh * 2 + gapP + u * 1.4 + bh;
  let y = listBox.y + Math.max(0, (listBox.h - blockH) / 2);
  label(ctx, TXT.paint, lx2, y + head * 0.4, u * 1.0, g.row === 'paint' ? COL.you : COL.textDim, 'left', 900);
  y += head;
  PAINTS.forEach((it, i) => {
    const r = { id: `paint:${it.id}`, x: lx2 + (i % pc) * (sw + gapP), y: y + Math.floor(i / pc) * (sw + gapP), w: sw, h: sw };
    const sel = g.paint === it.id, owned = p.paints.includes(it.id), used = p.paint === it.id;
    ctx.fillStyle = COL.tile;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, sw, sw, sw * 0.22);
    ctx.fill();
    const cr = sw * 0.3;
    ctx.fillStyle = COL.paints[it.id];
    ctx.beginPath();
    ctx.arc(r.x + sw / 2, r.y + sw * 0.4, cr, 0, TAU);
    ctx.fill();
    if (it.metal) {
      ctx.fillStyle = COL.metalShine;
      ctx.beginPath();
      ctx.ellipse(r.x + sw / 2 - cr * 0.3, r.y + sw * 0.4 - cr * 0.35, cr * 0.42, cr * 0.2, -0.6, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = COL.medalLine;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(r.x + sw / 2, r.y + sw * 0.4, cr, 0, TAU);
    ctx.stroke();
    itemFoot(ctx, r, owned, used, it.price, u);
    ctx.strokeStyle = sel ? COL.tileHot : hot === r.id ? COL.textDim : COL.tileLine;
    ctx.lineWidth = sel ? Math.max(3, u * 0.18) : 1.5;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, sw, sw, sw * 0.22);
    ctx.stroke();
    out.push(r);
  });
  y += sw * 2 + gapP + u * 1.2;
  label(ctx, TXT.decal, lx2, y + head * 0.4, u * 1.0, g.row === 'decal' ? COL.you : COL.textDim, 'left', 900);
  y += head;
  DECALS.forEach((it, i) => {
    const r = { id: `decal:${it.id}`, x: lx2 + (i % dc) * (dw + gapP), y: y + Math.floor(i / dc) * (dh + gapP), w: dw, h: dh };
    const sel = g.decal === it.id, owned = p.decals.includes(it.id), used = p.decal === it.id;
    ctx.fillStyle = COL.tile;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, dw, dh, dw * 0.22);
    ctx.fill();
    // the kart side on, in the paint being tried, wearing this decal; the price or a tick at the right
    drawShowKart(ctx, r.x + dw * 0.36, r.y + dh / 2, Math.min(dw * 0.56, dh * 1.25), 0, lookOf(g.paint, it.id), 0);
    itemFoot(ctx, { x: r.x + dw * 0.64, y: r.y - dh * 0.33, w: dw * 0.34, h: dh }, owned, used, it.price, u, Math.max(11, Math.min(sw * 0.17, dh * 0.2)));
    ctx.strokeStyle = sel ? COL.tileHot : hot === r.id ? COL.textDim : COL.tileLine;
    ctx.lineWidth = sel ? Math.max(3, u * 0.18) : 1.5;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, dw, dh, dw * 0.22);
    ctx.stroke();
    out.push(r);
  });
  y += dh * 2 + gapP + u * 1.4;
  // the one button: buy, put on, or already on
  const kind = g.row, id = kind === 'paint' ? g.paint : g.decal;
  const item = (kind === 'paint' ? PAINTS : DECALS).find((x) => x.id === id);
  const owned = (kind === 'paint' ? p.paints : p.decals).includes(id);
  const used = p[kind] === id;
  const act = { id: 'action', x: lx2, y, w: lw - (lx2 - lx) * 2, h: bh };
  if (used) drawButton(ctx, act, TXT.equipped, { kind: 'soft', icon: 'check', off: true });
  else if (owned) drawButton(ctx, act, TXT.equip, { icon: 'check', hot: hot === 'action' });
  else if (p.coins >= item.price) drawButton(ctx, act, `${TXT.buy}  ${item.price}`, { icon: 'coin', hot: hot === 'action' });
  else drawButton(ctx, act, `${TXT.buy}  ${item.price} · ${fill(TXT.needCoins, { n: item.price - p.coins })}`, { icon: 'coin', off: true });
  out.push(act);
  return out;
}

/** Under a garage item: a tick if it is in use, nothing more if owned, else its price. */
function itemFoot(ctx, r, owned, used, price, u, size = 0) {
  const fy = r.y + r.h * 0.83, fs = size || Math.max(10, r.w * 0.17);
  if (used) drawIcon(ctx, 'check', r.x + r.w / 2, fy, fs * 1.2, COL.win);
  else if (!owned) {
    ctx.save();
    ctx.globalAlpha *= 0.95;
    drawCoins(ctx, r.x + r.w / 2, fy, fs, price, 'center', COL.text);
    ctx.restore();
  }
}

// ---------- cards: results and pause ----------
function dimAndCard(ctx, ui, u, cw, ch, a) {
  ctx.fillStyle = COL.dim;
  ctx.fillRect(0, 0, ui.w, ui.h);
  const cx = ui.w / 2 - cw / 2;
  const cy = Math.max(u * 0.5, ui.h / 2 - ch / 2) + (1 - a) * u * 1.5;
  cardBox(ctx, cx, cy, cw, ch, u);
  return { cx, cy };
}

function buttonRow(ctx, list, x, y, w, bh, u, hot) {
  const gap = u * 0.6;
  const squares = list.filter((b) => !b.text).length;
  const wide = list.length - squares;
  const ww = wide ? (w - squares * bh - (list.length - 1) * gap) / wide : 0;
  let bx = x;
  const out = [];
  for (const b of list) {
    const r = { id: b.id, x: bx, y, w: b.text ? ww : bh, h: bh };
    drawButton(ctx, r, b.text, { kind: b.kind || 'soft', icon: b.icon, hot: hot === b.id });
    out.push(r);
    bx += r.w + gap;
  }
  return out;
}

/**
 * The results card. r = { st (standings), me, place, won, coins (matchCoins), unlocked (arena index or -1),
 * allWon, hasNext, t }. Returns its buttons: back, garage, retry, next.
 */
export function drawResults(ctx, ui, r, hot) {
  const u = unit(ui);
  const a = ease(r.t / 0.3);
  ctx.save();
  ctx.globalAlpha = a;
  const cw = Math.min(ui.w - u, u * 21);
  const rh = Math.max(18, Math.min(u * 1.12, (ui.h - u * 14) / 8));
  const bh = Math.round(Math.max(40, Math.min(56, u * 2.2)));
  const badge = r.unlocked >= 0 || r.allWon;
  const ch = u * 4.6 + rh * r.st.length + u * 3.6 + (badge ? u * 1.5 : 0) + bh + u * 1.6;
  const { cx, cy } = dimAndCard(ctx, ui, u, cw, ch, a);
  const mid = ui.w / 2;
  if (HORROR) NightUI.cardTitle(ctx, r.won ? 'won' : 'lost', r.won ? TXT.win : TXT.lost, mid, cy + u * 1.9, u * 2.0 * (1 + 0.25 * Math.max(0, 1 - r.t / 0.25)));
  else label(ctx, r.won ? TXT.win : TXT.lost, mid, cy + u * 1.9, u * 2.0 * (1 + 0.25 * Math.max(0, 1 - r.t / 0.25)), r.won ? COL.win : COL.lose, 'center', 900);
  label(ctx, `${TXT.place[r.place - 1]} · ${r.me.ko} ${TXT.kos} · ${TXT.winRule}`, mid, cy + u * 3.6, u * 0.72, COL.textDim, 'center', 700);
  // the standings, with a line under the top 3
  let y = cy + u * 4.6;
  const px = cx + u * 0.8, pw = cw - u * 1.6, fs = rh * 0.56;
  r.st.forEach((k, i) => {
    const ry = y + rh * i + rh / 2;
    const show = ease((r.t - 0.15 - i * 0.05) / 0.2);
    ctx.save();
    ctx.globalAlpha *= show;
    if (k === r.me) {
      ctx.fillStyle = COL.panelHi;
      ctx.beginPath();
      ctx.roundRect(px, ry - rh / 2 + 1, pw, rh - 2, rh * 0.3);
      ctx.fill();
    }
    if (i === WIN_PLACES) {
      ctx.fillStyle = COL.panelLine;
      ctx.fillRect(px + u * 0.3, ry - rh / 2, pw - u * 0.6, 1.5);
    }
    label(ctx, TXT.place[i], px + u * 0.5, ry, fs, i < WIN_PLACES ? COL.you : COL.textDim, 'left', 800);
    ctx.fillStyle = kartColor(k);
    ctx.beginPath();
    ctx.arc(px + u * 2.7, ry, fs * 0.4, 0, TAU);
    ctx.fill();
    label(ctx, k === r.me ? TXT.you : k.name, px + u * 3.4, ry, fs * 1.05, k === r.me ? COL.you : COL.text, 'left', 700);
    label(ctx, `${k.wrecks} ${TXT.wrecks}`, px + pw - u * 3.2, ry, fs * 0.85, COL.textDim, 'right', 600);
    label(ctx, `${k.ko} ${TXT.kos}`, px + pw - u * 0.5, ry, fs * 1.05, COL.text, 'right', 800);
    ctx.restore();
  });
  y += rh * r.st.length + u * 1.3;
  // coins: the total counts up, then what it was for
  const c = r.coins;
  const k = ease((r.t - 0.7) / 0.6);
  drawCoins(ctx, mid, y, u * 1.3, `+${Math.round(c.total * k)}`, 'center', COL.you);
  const parts = [`${fill(TXT.coinsKo, { n: r.me.ko })} +${c.ko}`, `${fill(TXT.coinsPlace, { p: TXT.place[r.place - 1] })} +${c.place}`];
  if (c.first) parts.push(`${TXT.coinsFirst} +${c.first}`);
  ctx.save();
  ctx.globalAlpha *= ease((r.t - 1.1) / 0.3);
  label(ctx, parts.join('  ·  '), mid, y + u * 1.4, u * 0.7, COL.textDim, 'center', 700);
  ctx.restore();
  y += u * 2.3;
  if (badge) {
    const bk = ease((r.t - 1.3) / 0.3);
    ctx.save();
    ctx.globalAlpha *= bk;
    ctx.translate(mid, y + u * 0.4);
    ctx.scale(0.6 + 0.4 * bk, 0.6 + 0.4 * bk);
    label(ctx, r.allWon ? TXT.allWon : fill(TXT.unlocked, { name: ARENAS[r.unlocked].name }), 0, 0, u * 0.95, COL.unlockText, 'center', 900);
    ctx.restore();
    y += u * 1.5;
  }
  const list = [
    { id: 'back', icon: 'grid' },
    { id: 'garage', icon: 'garage' },
    { id: 'retry', text: TXT.retry, icon: 'retry', kind: r.hasNext ? 'soft' : 'main' },
  ];
  if (r.hasNext) list.push({ id: 'next', text: TXT.next, icon: 'next', kind: 'main' });
  const out = buttonRow(ctx, list, cx + u * 0.8, cy + ch - bh - u * 1.0, cw - u * 1.6, bh, u, hot);
  ctx.restore();
  return a > 0.6 ? out : [];
}

/** The pause card: Resume, Restart and back to the arenas. Returns its buttons. */
export function drawPause(ctx, ui, t, hot) {
  const u = unit(ui);
  const a = ease(t / 0.2);
  ctx.save();
  ctx.globalAlpha = a;
  const cw = Math.min(ui.w - u, u * 17);
  const bh = Math.round(Math.max(40, Math.min(56, u * 2.2)));
  const ch = u * 5.6 + bh + u * 1.2;
  const { cx, cy } = dimAndCard(ctx, ui, u, cw, ch, a);
  if (HORROR) NightUI.cardTitle(ctx, 'pause', TXT.paused, ui.w / 2, cy + u * 2.0, u * 1.9);
  else label(ctx, TXT.paused, ui.w / 2, cy + u * 2.0, u * 1.9, COL.text, 'center', 900);
  label(ctx, TXT.pausedSub, ui.w / 2, cy + u * 3.8, u * 0.8, COL.textDim, 'center', 700);
  const out = buttonRow(
    ctx,
    [
      { id: 'back', icon: 'grid' },
      { id: 'restart', text: TXT.restart, icon: 'retry' },
      { id: 'resume', text: TXT.resume, icon: 'play', kind: 'main' },
    ],
    cx + u * 0.8, cy + ch - bh - u * 1.0, cw - u * 1.6, bh, u, hot,
  );
  ctx.restore();
  return a > 0.5 ? out : [];
}

/**
 * The pause and sound buttons beside the HUD clock (the HUD's own scale), or under it when the screen is too narrow
 * for them between the clock and the leaderboard (an upright phone). area = the safe part of the screen. Returns both.
 */
export function drawGameButtons(ctx, ui, muted, hot, area = { x: 0, y: 0, w: ui.w, h: ui.h }) {
  const hu = Math.max(0.7, Math.min(1.4, Math.min(area.w, area.h) / 720));
  const under = area.w / 2 + 172 * hu > area.w - 208 * hu; // would touch the leaderboard
  const out = [];
  for (const [i, id, icon] of [[0, 'pause', 'pause'], [1, 'mute', muted ? 'mute' : 'sound']]) {
    const b = under
      ? { id, x: area.x + area.w / 2 - 48 * hu + i * 52 * hu, y: area.y + 64 * hu, w: 44 * hu, h: 44 * hu }
      : { id, x: area.x + area.w / 2 + 70 * hu + i * 52 * hu, y: area.y + 12 * hu, w: 44 * hu, h: 44 * hu };
    ctx.fillStyle = hot === id ? COL.panelHi : COL.panel;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 12 * hu);
    ctx.fill();
    drawIcon(ctx, icon, b.x + b.w / 2, b.y + b.h / 2, 22 * hu, COL.text);
    out.push(b);
  }
  return out;
}
