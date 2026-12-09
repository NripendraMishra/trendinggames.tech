// Touch controls for phones and tablets (they show on a touch screen, or once the screen has been touched).
// - Solo: put a thumb down anywhere and drag the way the snake should go (a floating stick); hold the round boost
//   button at the bottom right to boost.
// - Party (2 to 4 on one phone): the screen is split into one zone per player: 2 players = halves, 3 or 4 = corners.
//   The top zones are turned to face players on the far side of the phone. Touch the left or right side of your
//   zone to turn that way; touch both sides at once to boost.
// input.js turns what this module reads into controls; sizes are CSS px.
import { COL } from './theme.js';
import { text } from './ui.js';

const STICK_DEAD = 14; // px a thumb must move from where it came down before the stick steers
const STICK_SHOW = 54; // px: the drawn stick's base radius
const BOOST_R = 46; // px: the boost button's radius
const EDGE = 26; // px from the screen edges to the boost button (clear of a phone's rounded corners)

export function createTouch() {
  return {
    on: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches, // show the controls
    fingers: new Map(), // pointer id -> { x0, y0, x, y } (where it came down, where it is now), oldest first
  };
}

export function down(t, id, x, y) {
  t.on = true;
  t.fingers.set(id, { x0: x, y0: y, x, y });
}

export function move(t, id, x, y) {
  const f = t.fingers.get(id);
  if (f) Object.assign(f, { x, y });
}

export function up(t, id) {
  t.fingers.delete(id);
}

export function release(t) {
  t.fingers.clear();
}

export const boostButton = (ui) => ({ x: ui.w - ui.safe.right - BOOST_R - EDGE, y: ui.h - ui.safe.bottom - BOOST_R - EDGE, r: BOOST_R });

const onButton = (b, x, y) => Math.hypot(x - b.x, y - b.y) <= b.r * 1.2; // a little bigger than drawn: easy to hit

/** Solo: { angle, boost } while a finger is down (angle null = keep going), or null with no finger. */
export function soloTouch(t, ui) {
  if (!t.fingers.size) return null;
  const button = boostButton(ui);
  let boost = false;
  let angle = null;
  for (const f of t.fingers.values()) {
    if (onButton(button, f.x0, f.y0)) boost = true;
    else if (angle === null && Math.hypot(f.x - f.x0, f.y - f.y0) > STICK_DEAD) angle = Math.atan2(f.y - f.y0, f.x - f.x0);
  }
  return { angle, boost };
}

/** The oldest finger that is not on the boost button: the stick's, or undefined. */
const stickFinger = (t, ui) => [...t.fingers.values()].find((f) => !onButton(boostButton(ui), f.x0, f.y0));

// party zones, in player order; P1 and P2 sit across from each other, like the 2-player halves
const CORNERS = [
  { col: 0, row: 1 },
  { col: 1, row: 0 },
  { col: 1, row: 1 },
  { col: 0, row: 0 },
];

/**
 * Player index's zone: { x, y, w, h, flip, inset } (flip = turned to face the far side of the phone; inset = the
 * safe-area inset at the zone's near edge, so its labels stay clear of a notch or home bar).
 */
export function zoneOf(index, count, ui) {
  const halfH = ui.h / 2;
  const zone =
    count === 2
      ? { x: 0, y: index === 0 ? halfH : 0, w: ui.w, h: halfH, flip: index === 1 }
      : { x: CORNERS[index].col * (ui.w / 2), y: CORNERS[index].row * halfH, w: ui.w / 2, h: halfH, flip: CORNERS[index].row === 0 };
  return { ...zone, inset: zone.flip ? ui.safe.top : ui.safe.bottom };
}

const inZone = (z, f) => f.x >= z.x && f.x < z.x + z.w && f.y >= z.y && f.y < z.y + z.h;

/** Which sides of the zone are touched, from its player's point of view: { left, right }. */
function sidesOf(t, zone) {
  const sides = { left: false, right: false };
  for (const f of t.fingers.values()) {
    if (!inZone(zone, f)) continue;
    const onLeft = f.x < zone.x + zone.w / 2;
    sides[onLeft !== zone.flip ? 'left' : 'right'] = true; // a turned zone's left is the screen's right
  }
  return sides;
}

/** Party: { turn (-1 left, 1 right, 0 none), boost } for player index. */
export function partyTouch(t, index, count, ui) {
  const { left, right } = sidesOf(t, zoneOf(index, count, ui));
  if (left && right) return { turn: 0, boost: true };
  return { turn: (right ? 1 : 0) - (left ? 1 : 0), boost: false };
}

// ---------- drawing ----------
/** A soft disc with a light ring, so it shows on the dark graveyard and on the sand alike. */
function disc(ctx, x, y, r, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = COL.buttonSoft;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = Math.min(1, alpha + 0.2);
  ctx.strokeStyle = COL.hud;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** The solo controls: the boost button, and the stick under the thumb while one is down. */
export function drawSoloTouch(ctx, ui, t, boosting) {
  if (!t.on) return;
  const b = boostButton(ui);
  disc(ctx, b.x, b.y, b.r, boosting ? 0.75 : 0.4);
  text(ctx, 'BOOST', b.x, b.y, 14, COL.hud, 'center', 900);
  const f = stickFinger(t, ui);
  if (!f) return;
  const dx = f.x - f.x0;
  const dy = f.y - f.y0;
  const k = Math.min(1, STICK_SHOW / (Math.hypot(dx, dy) || 1));
  disc(ctx, f.x0, f.y0, STICK_SHOW, 0.2);
  disc(ctx, f.x0 + dx * k, f.y0 + dy * k, STICK_SHOW * 0.42, 0.55);
}

/**
 * Turns the canvas so a zone draws upright for its player: the origin at the middle of the zone's near edge, y up
 * into the zone is negative. The caller saves and restores the canvas state.
 */
export function faceZone(ctx, zone) {
  ctx.translate(zone.x + zone.w / 2, zone.flip ? zone.y : zone.y + zone.h);
  if (zone.flip) ctx.rotate(Math.PI);
}

/** Where a zone's label row sits, up from its near edge (the HUD puts the player's numbers just above it). */
export const zoneLabelY = (zone) => -zone.h * 0.15 - zone.inset;

/** The party zones: their borders and, in each, the player's name and the two turn sides (lit while touched). */
export function drawPartyTouch(ctx, ui, t, count, colorOf) {
  if (!t.on) return;
  for (let i = 0; i < count; i++) {
    const z = zoneOf(i, count, ui);
    const sides = sidesOf(t, z);
    ctx.save();
    faceZone(ctx, z);
    const label = zoneLabelY(z);
    const color = colorOf(i);
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    ctx.strokeRect(-z.w / 2 + 3, -z.h + 3, z.w - 6, z.h - 6);
    for (const [side, dir] of [['left', -1], ['right', 1]]) {
      ctx.globalAlpha = sides[side] ? 0.28 : 0.1;
      ctx.fillStyle = color;
      ctx.fillRect(dir < 0 ? -z.w / 2 + 3 : 0, -z.h * 0.3, z.w / 2 - 3, z.h * 0.3 - 3);
    }
    // a plate under the labels and the HUD's numbers, so they read over the busy fair stalls too
    const plateW = Math.min(z.w - 16, 260);
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = COL.panel;
    ctx.beginPath();
    ctx.roundRect(-plateW / 2, label - 46, plateW, 80, 12);
    ctx.fill();
    for (const dir of [-1, 1]) {
      ctx.globalAlpha = 0.85;
      text(ctx, dir < 0 ? '◀' : '▶', (dir * z.w) / 4, label, 26, color, 'center', 900);
    }
    ctx.globalAlpha = 0.85;
    text(ctx, `P${i + 1}`, 0, label, 18, color, 'center', 900);
    text(ctx, 'both sides: boost', 0, label + 22, 11, color, 'center', 600);
    ctx.restore();
  }
}
