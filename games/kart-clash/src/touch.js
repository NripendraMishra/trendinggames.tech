// Touch controls for phones and tablets (they only show once the screen has been touched):
// - a floating stick on the left part of the screen: put a thumb down anywhere there and drag the way you want to
//   go; the kart turns towards that direction and drives (further from the centre = more gas). Let go to roll.
// - a DRIFT button at the bottom right (hold it in a turn, let go to boost) and a power-up button beside it.
// main.js feeds pointer events in and asks input(kart) for the same { throttle, steer, drift } the sim takes.
// Sizes are CSS px; `area` = the screen inside the safe-area insets { x, y, w, h }.
import { COL } from './theme.js';
import { drawItemIcon } from './pickups.js';
import { P } from './sim.js';

const TAU = Math.PI * 2;
const STICK_SIDE = 0.55; // the stick takes touches on this much of the screen from the left
const DEAD = 0.18; // stick travel that does nothing (0..1)
const FULL_LOCK = 0.5; // radians off the stick direction for full steering

export function createTouch() {
  return {
    on: false, // a touch has been seen: show the controls
    stick: null, // { id, x0, y0, x, y } while a thumb is on it
    drift: null, // pointer id holding DRIFT
    use: false, // the power-up button was tapped (main.js takes it)
    buttons: { drift: null, item: null }, // where they were drawn: { x, y, r }
  };
}

/** Hud scale, as hud.js. */
export const hudScale = (area) => Math.max(0.7, Math.min(1.4, Math.min(area.w, area.h) / 720));

/** Where the buttons go in `area`. */
export function layout(t, area) {
  const u = hudScale(area);
  const r = 50 * u;
  t.buttons.drift = { x: area.x + area.w - r - 18 * u, y: area.y + area.h - r - 24 * u, r };
  t.buttons.item = { x: t.buttons.drift.x - r - 46 * u, y: area.y + area.h - 40 * u - 20 * u, r: 40 * u };
}

const inside = (b, x, y, pad = 1.15) => b && Math.hypot(x - b.x, y - b.y) <= b.r * pad;

/** A finger came down at (x, y). Returns true if the controls took it. */
export function down(t, id, x, y, area) {
  t.on = true;
  if (inside(t.buttons.drift, x, y)) {
    t.drift = id;
    return true;
  }
  if (inside(t.buttons.item, x, y)) {
    t.use = true;
    return true;
  }
  if (!t.stick && x < area.x + area.w * STICK_SIDE) {
    t.stick = { id, x0: x, y0: y, x, y };
    return true;
  }
  return false;
}

export function move(t, id, x, y, area) {
  const s = t.stick;
  if (!s || s.id !== id) return;
  s.x = x;
  s.y = y;
  // the base follows a thumb that wanders too far, so the stick never "sticks" at the rim
  const R = stickRadius(area);
  const d = Math.hypot(x - s.x0, y - s.y0);
  if (d > R * 1.6) {
    s.x0 = x - ((x - s.x0) / d) * R * 1.6;
    s.y0 = y - ((y - s.y0) / d) * R * 1.6;
  }
}

export function up(t, id) {
  if (t.stick && t.stick.id === id) t.stick = null;
  if (t.drift === id) t.drift = null;
}

/** Let go of everything (pause, results, a new match). */
export function release(t) {
  t.stick = null;
  t.drift = null;
  t.use = false;
}

const stickRadius = (area) => 62 * hudScale(area);

/** The kart's input from the stick and DRIFT, or null when no thumb is down. */
export function input(t, k, area) {
  if (!t.stick && t.drift === null) return null;
  let throttle = 0;
  let steer = 0;
  const s = t.stick;
  if (s) {
    const dx = s.x - s.x0;
    const dy = s.y - s.y0;
    const mag = Math.min(1, Math.hypot(dx, dy) / stickRadius(area));
    if (mag > DEAD) {
      // the camera never turns, so a direction on the screen is a direction in the arena
      let diff = Math.atan2(dy, dx) - k.a;
      diff = ((((diff + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      steer = Math.max(-1, Math.min(1, diff / FULL_LOCK));
      throttle = 0.45 + 0.55 * Math.min(1, (mag - DEAD) / 0.5);
    }
  }
  return { throttle, steer, drift: t.drift !== null };
}

/** The stick and the buttons, over the HUD. k = the player's kart (for the power-up), now = world time. */
export function draw(ctx, t, area, k, now, time) {
  if (!t.on) return;
  const u = hudScale(area);
  ctx.save();
  // the stick: where the thumb is, or a faint ring showing where to put it
  const R = stickRadius(area);
  const s = t.stick;
  const bx = s ? s.x0 : area.x + area.w * 0.2;
  const by = s ? s.y0 : area.y + area.h * 0.62;
  ctx.globalAlpha = s ? 0.9 : 0.35;
  ctx.fillStyle = COL.panel;
  ctx.strokeStyle = COL.text;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(bx, by, R, 0, TAU);
  ctx.fill();
  ctx.globalAlpha *= 0.5;
  ctx.stroke();
  ctx.globalAlpha = s ? 0.9 : 0.35;
  let kx = bx;
  let ky = by;
  if (s) {
    const dx = s.x - s.x0;
    const dy = s.y - s.y0;
    const d = Math.hypot(dx, dy);
    const m = Math.min(d, R);
    if (d > 0) {
      kx += (dx / d) * m;
      ky += (dy / d) * m;
    }
  }
  ctx.fillStyle = COL.text;
  ctx.beginPath();
  ctx.arc(kx, ky, R * 0.42, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;

  // DRIFT: lights up while held, with the boost charge filling its rim
  const d = t.buttons.drift;
  const held = t.drift !== null;
  ctx.fillStyle = held ? COL.panelHi : COL.panel;
  ctx.beginPath();
  ctx.arc(d.x, d.y, d.r * (held ? 0.94 : 1), 0, TAU);
  ctx.fill();
  ctx.strokeStyle = COL.panelLine;
  ctx.lineWidth = 3 * u;
  ctx.stroke();
  if (k.drift && k.charge > 0) {
    ctx.strokeStyle = k.charge >= P.charge2 ? COL.you : k.charge >= P.charge1 ? COL.text : COL.textDim;
    ctx.lineWidth = 6 * u;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r - 3 * u, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, k.charge / P.charge2));
    ctx.stroke();
  }
  ctx.font = `900 ${Math.round(17 * u)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.text;
  ctx.fillText('DRIFT', d.x, d.y + 1);

  // the power-up: its icon when ready, dim when there is none
  const b = t.buttons.item;
  const ready = k.item && k.out <= 0 && now >= k.itemReady;
  ctx.globalAlpha = ready ? 1 : 0.45;
  ctx.fillStyle = COL.panel;
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = ready ? COL.you : COL.panelLine;
  ctx.lineWidth = 3 * u;
  ctx.stroke();
  if (ready) drawItemIcon(ctx, k.item, b.x, b.y, b.r * 1.15 * (1 + 0.05 * Math.sin(time * 6)));
  ctx.restore();
}
