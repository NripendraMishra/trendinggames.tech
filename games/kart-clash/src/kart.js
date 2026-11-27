// A kart seen from above, drawn in code. Local axes: +x = forward, +y = the kart's right. About 64 x 46 units.
import { COL } from './theme.js';

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function tyre(ctx, x, y, w, h, turn, roll) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.fillStyle = COL.kartTyre;
  rr(ctx, -w / 2, -h / 2, w, h, 3);
  ctx.fill();
  // tread lines that move with the wheel's roll
  ctx.strokeStyle = COL.kartTyreLight;
  ctx.lineWidth = 1.4;
  const step = 4.5;
  const off = ((roll % step) + step) % step;
  ctx.beginPath();
  for (let tx = -w / 2 + off; tx < w / 2; tx += step) {
    ctx.moveTo(tx, -h / 2 + 1.5);
    ctx.lineTo(tx, h / 2 - 1.5);
  }
  ctx.stroke();
  ctx.restore();
}

/** A kart's paint: the garage paint for the player, else its colour from the palette. */
export const kartColor = (k) => k.paint || COL.kartColors[k.color % COL.kartColors.length];

/** The body outline: a nose cone, side pods, a rear deck. */
function bodyPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(33, -6);
  ctx.quadraticCurveTo(35, 0, 33, 6);
  ctx.lineTo(22, 9);
  ctx.lineTo(10, 15);
  ctx.lineTo(-8, 15);
  ctx.lineTo(-14, 11);
  ctx.lineTo(-24, 11);
  ctx.lineTo(-24, -11);
  ctx.lineTo(-14, -11);
  ctx.lineTo(-8, -15);
  ctx.lineTo(10, -15);
  ctx.lineTo(22, -9);
  ctx.closePath();
}

function lightPaint(c) {
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 165;
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr2 = i % 2 ? r * 0.42 : r, a = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2);
  }
  ctx.closePath();
  ctx.fill();
}

/** Garage decals, painted on the body (clipped to it); the seat and helmet go on top. */
function drawDecal(ctx, decal, color) {
  const ink = lightPaint(color) ? COL.decalDark : COL.decalLight;
  ctx.save();
  bodyPath(ctx);
  ctx.clip();
  if (decal === 'stripes') {
    ctx.fillStyle = ink;
    ctx.fillRect(-26, -5.5, 62, 3);
    ctx.fillRect(-26, 2.5, 62, 3);
  } else if (decal === 'checker') {
    const q = 3.6;
    ctx.fillStyle = ink;
    for (let ix = 0; ix < 4; ix++)
      for (let iy = -3; iy < 3; iy++) if ((ix + iy) & 1) ctx.fillRect(21 + ix * q, iy * q, q, q);
  } else if (decal === 'flames') {
    ctx.strokeStyle = COL.decalDark;
    ctx.lineWidth = 0.9;
    for (const sd of [-1, 1]) {
      for (const [col, k] of [[COL.flame, 1], [COL.flameCore, 0.55]]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(16, sd * 15.5);
        ctx.quadraticCurveTo(16, sd * (15.5 - 7 * k), 8, sd * (15.5 - 6 * k));
        for (let i = 0; i < 3; i++) {
          const x0 = 8 - i * 7;
          ctx.quadraticCurveTo(x0 - 2, sd * (15.5 - 4 * k), x0 - 7 * k, sd * (15.5 - (i === 2 ? 2 : 5) * k));
          ctx.lineTo(x0 - 4, sd * (15.5 - 5.5 * k));
        }
        ctx.lineTo(-14, sd * 15.5);
        ctx.closePath();
        ctx.fill();
        if (k === 1) ctx.stroke();
      }
    }
  } else if (decal === 'bolt') {
    ctx.fillStyle = COL.hitSpark;
    ctx.strokeStyle = COL.decalDark;
    ctx.lineWidth = 1;
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(15, sd * 10.5);
      ctx.lineTo(3, sd * 14.5);
      ctx.lineTo(4, sd * 12);
      ctx.lineTo(-11, sd * 14.5);
      ctx.lineTo(-1, sd * 10.5);
      ctx.lineTo(-2, sd * 12.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (decal === 'stars') {
    ctx.fillStyle = ink;
    for (const sd of [-1, 1]) {
      star(ctx, 9, sd * 11.5, 2.6);
      star(ctx, 1, sd * 12.5, 2);
      star(ctx, -6, sd * 12, 1.6);
    }
    star(ctx, 27.5, 0, 3);
  }
  ctx.restore();
}

/**
 * k: { x, y, a, steer, color (index), paint, metal, decal, num, boost, boostMax, roll } — pose already interpolated by the caller.
 * t: clock for the flame flicker.
 */
export function drawKart(ctx, k, t) {
  const color = kartColor(k);
  ctx.save();
  ctx.translate(k.x, k.y);
  ctx.rotate(k.a);

  // shadow (offset in world space: undo the rotation for the offset)
  const sx = 6 * Math.cos(-k.a) - 8 * Math.sin(-k.a), sy = 6 * Math.sin(-k.a) + 8 * Math.cos(-k.a);
  ctx.fillStyle = COL.shadow;
  rr(ctx, -31 + sx, -24 + sy, 64, 48, 12);
  ctx.fill();

  // boost flame from the exhaust
  if (k.boost > 0) {
    const f = Math.min(1, k.boost / Math.max(0.01, k.boostMax)) * 0.6 + 0.4;
    const fl = (18 + Math.sin(t * 50) * 4 + Math.sin(t * 31) * 3) * f;
    for (const ey of [-6, 6]) {
      ctx.fillStyle = COL.flame;
      ctx.beginPath();
      ctx.moveTo(-30, ey - 5);
      ctx.quadraticCurveTo(-30 - fl * 0.7, ey - 4, -30 - fl * 1.6, ey);
      ctx.quadraticCurveTo(-30 - fl * 0.7, ey + 4, -30, ey + 5);
      ctx.fill();
      ctx.fillStyle = COL.flameCore;
      ctx.beginPath();
      ctx.moveTo(-30, ey - 2.5);
      ctx.quadraticCurveTo(-30 - fl * 0.5, ey - 2, -30 - fl * 0.9, ey);
      ctx.quadraticCurveTo(-30 - fl * 0.5, ey + 2, -30, ey + 2.5);
      ctx.fill();
    }
  }

  // wheels: rear ones fat, front ones turn with the steering
  const roll = k.roll || 0;
  tyre(ctx, -18, -20, 19, 11, 0, roll);
  tyre(ctx, -18, 20, 19, 11, 0, roll);
  tyre(ctx, 18, -18, 15, 9, k.steer * 0.45, roll);
  tyre(ctx, 18, 18, 15, 9, k.steer * 0.45, roll);

  // floor pan and axles
  ctx.fillStyle = COL.kartWing;
  rr(ctx, -26, -15, 50, 30, 6);
  ctx.fill();
  ctx.fillRect(-20, -18, 4, 36);
  ctx.fillRect(16, -16, 3, 32);

  // body: a nose cone, side pods, a rear deck
  ctx.fillStyle = color;
  bodyPath(ctx);
  ctx.fill();
  // shading on the right half, a highlight on the left
  ctx.fillStyle = COL.kartDark;
  ctx.beginPath();
  ctx.moveTo(33, 1);
  ctx.lineTo(33, 6);
  ctx.lineTo(22, 9);
  ctx.lineTo(10, 15);
  ctx.lineTo(-8, 15);
  ctx.lineTo(-14, 11);
  ctx.lineTo(-24, 11);
  ctx.lineTo(-24, 6);
  ctx.lineTo(-10, 6);
  ctx.lineTo(8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COL.kartLight;
  ctx.beginPath();
  ctx.moveTo(30, -4);
  ctx.lineTo(20, -7);
  ctx.lineTo(8, -12);
  ctx.lineTo(-6, -12);
  ctx.lineTo(-6, -9);
  ctx.lineTo(8, -8);
  ctx.closePath();
  ctx.fill();

  // gold and chrome: a bright sheen across the body
  if (k.metal) {
    ctx.save();
    bodyPath(ctx);
    ctx.clip();
    const g = ctx.createLinearGradient(-20, -16, 26, 16);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.42, COL.metalShine);
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(0.62, COL.metalShine);
    g.addColorStop(0.72, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-26, -16, 62, 32);
    ctx.restore();
  }
  if (k.decal && k.decal !== 'none') drawDecal(ctx, k.decal, color);

  // front bumper and rear bumper
  ctx.fillStyle = COL.kartWing;
  rr(ctx, 31, -16, 5, 32, 2.5);
  ctx.fill();
  rr(ctx, -32, -22, 6, 44, 3);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillRect(-31, -20, 2, 40);

  // engine and exhaust pipes behind the seat
  ctx.fillStyle = '#8b9098';
  rr(ctx, -25, -8, 9, 16, 2);
  ctx.fill();
  ctx.fillStyle = '#5c6068';
  ctx.beginPath();
  ctx.arc(-27, -6, 2.4, 0, TAU);
  ctx.arc(-27, 6, 2.4, 0, TAU);
  ctx.fill();

  // seat, driver's shoulders, helmet with a stripe and a visor looking ahead
  ctx.fillStyle = COL.kartWing;
  rr(ctx, -15, -10, 13, 20, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(-6, 0, 6, 11, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = COL.kartDark;
  ctx.beginPath();
  ctx.ellipse(-6, 0, 6, 11, 0, 0, TAU);
  ctx.fill();
  // steering wheel
  ctx.strokeStyle = COL.kartWing;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(4, 0, 5.5, -1.2 + k.steer * 0.5, 1.2 + k.steer * 0.5);
  ctx.stroke();
  ctx.fillStyle = COL.helmet;
  ctx.beginPath();
  ctx.arc(-5, 0, 8.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillRect(-13.5, -2, 17, 4);
  ctx.fillStyle = COL.visor;
  ctx.beginPath();
  ctx.arc(-5, 0, 8.5, -0.9, 0.9);
  ctx.lineTo(-1, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COL.visorShine;
  ctx.beginPath();
  ctx.arc(-5, 0, 7.2, -0.75, -0.25);
  ctx.lineTo(-1.5, -1);
  ctx.closePath();
  ctx.fill();

  // number on the nose
  ctx.fillStyle = COL.number;
  ctx.beginPath();
  ctx.arc(20, 0, 6.5, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.translate(20, 0);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = COL.numberText;
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(k.num), 0, 0.5);
  ctx.restore();

  ctx.restore();
}

/** A burnt-out wreck where a kart was knocked out (shown until it comes back). */
export function drawHusk(ctx, k) {
  ctx.save();
  ctx.translate(k.x, k.y);
  ctx.rotate(k.a + 0.35);
  ctx.fillStyle = COL.shadow;
  rr(ctx, -27, -20, 60, 44, 12);
  ctx.fill();
  ctx.fillStyle = COL.kartTyre;
  for (const [x, y, w, h] of [[-18, -21, 18, 10], [-14, 21, 18, 10], [18, -18, 14, 9], [22, 19, 14, 9]]) {
    rr(ctx, x - w / 2, y - h / 2, w, h, 3);
    ctx.fill();
  }
  ctx.fillStyle = COL.husk;
  ctx.beginPath();
  ctx.moveTo(31, -5);
  ctx.lineTo(24, 8);
  ctx.lineTo(9, 15);
  ctx.lineTo(-10, 13);
  ctx.lineTo(-24, 9);
  ctx.lineTo(-22, -12);
  ctx.lineTo(-6, -15);
  ctx.lineTo(12, -13);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COL.huskLight;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-16, -6);
  ctx.lineTo(-2, 2);
  ctx.lineTo(14, -4);
  ctx.moveTo(-8, 9);
  ctx.lineTo(6, 4);
  ctx.stroke();
  ctx.fillStyle = '#1a1716';
  ctx.beginPath();
  ctx.arc(-5, 0, 7, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Where the two rear tyres touch the ground, in world units (for skid marks and smoke). */
export function rearWheels(x, y, a) {
  const c = Math.cos(a), s = Math.sin(a);
  const bx = x - c * 18, by = y - s * 18;
  return [
    { x: bx + s * 20, y: by - c * 20 },
    { x: bx - s * 20, y: by + c * 20 },
  ];
}
