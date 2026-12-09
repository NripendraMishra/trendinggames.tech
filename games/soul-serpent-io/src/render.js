// Drawing the world: ground, scenery, food, snakes and (horror) fog. Reads the sim's state, never changes it.
// The camera is { x, y, z }: the world point at the screen centre and the zoom (screen px per world px).
// The scenery is fair.js (classic) or graveyard.js (horror); both have the same functions. Only what is on screen is
// drawn. now = a running clock in seconds, for things that move on their own (lights, candles, fog).
import { COL, HORROR, looksOf } from './theme.js';
import { radiusOf } from './sim.js';
import * as Art from './sprites.js';
import { viewOf, inView } from './space.js';
import * as Fair from './fair.js';
import * as Graveyard from './graveyard.js';

const SCENERY = HORROR ? Graveyard : Fair;
const SKULL_SIZE = 1.45; // skull cranium radius per body radius: the head stands out from the body

/** World point → screen point. */
export const toScreen = (cam, w, h, x, y) => ({ x: w / 2 + (x - cam.x) * cam.z, y: h / 2 + (y - cam.y) * cam.z });

/** Sets the canvas transform so drawing happens in world units. */
export function worldTransform(ctx, cam, w, h, dpr) {
  ctx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (w / 2 - cam.x * cam.z), dpr * (h / 2 - cam.y * cam.z));
}

export function drawWorld(ctx, world, cam, w, h, dpr, now) {
  const view = viewOf(cam, w, h, 60);
  const R = world.radius;
  worldTransform(ctx, cam, w, h, dpr);
  drawOutside(ctx, view);
  drawGround(ctx, R);
  SCENERY.drawGroundDecor(ctx, R, view, now);
  ctx.strokeStyle = COL.edge;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.stroke();
  SCENERY.drawEdge(ctx, R, view, now);
  drawFood(ctx, world, view);
  // the players last (lowest ids), so they are always on top
  for (let i = world.snakes.length - 1; i >= 0; i--) if (world.snakes[i].alive) drawShadow(ctx, world.snakes[i], view);
  for (let i = world.snakes.length - 1; i >= 0; i--) if (world.snakes[i].alive) drawSnake(ctx, world.snakes[i], looksOf(world.snakes[i], world.players), world.time, view);
  SCENERY.drawAir(ctx, view, now);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/** Screen-space mood over the world and the effects, under the HUD: horror's darkness and lightning. */
export const drawMood = (ctx, w, h, now) => SCENERY.drawOverlay(ctx, w, h, now);

/** 0..1: how bright the lightning is (classic: never). */
export const lightning = (now) => SCENERY.lightning(now);

// ---------- ground ----------
function drawOutside(ctx, view) {
  ctx.fillStyle = Art.speckles(ctx, COL.outside, COL.outsideDot, 160, 90);
  ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
}

function drawGround(ctx, R) {
  ctx.fillStyle = Art.speckles(ctx, COL.ground, COL.groundDot);
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
}

// ---------- food ----------
function drawFood(ctx, world, view) {
  const t = world.time;
  const k = Art.FOOD / Art.FOOD_R / 2; // picture size per food radius
  for (const f of world.food) {
    if (!f || !inView(view, f.x, f.y, 30)) continue;
    // drawn larger than the eating size (f.r), so the food reads well at a distance
    const r = f.r * (1 + 0.12 * Math.sin(t * 3 + f.phase)) * (f.drop ? 1.25 : f.value > 1 ? 1.5 : 1.9);
    const pic = f.drop ? Art.dropFood(f.hue) : f.value > 1 ? Art.bigFood(f.hue) : Art.smallFood(f.hue);
    const s = r * k * 2;
    if (!f.drop && COL.petals) {
      // flowers turn slowly
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.phase + t * 0.3);
      ctx.drawImage(pic, -s / 2, -s / 2, s, s);
      ctx.restore();
    } else ctx.drawImage(pic, f.x - s / 2, f.y - s / 2, s, s);
  }
}

// ---------- snakes ----------
/** A soft shadow under the body, a little down and to the right. */
function drawShadow(ctx, snake, view) {
  const r = radiusOf(snake.mass);
  const pts = snake.points;
  ctx.strokeStyle = COL.shadow;
  ctx.lineWidth = r * 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  let drawing = false;
  for (let i = 0; i < pts.length; i += 2) {
    const p = pts[i];
    if (!inView(view, p.x, p.y, r * 2)) {
      drawing = false;
      continue;
    }
    if (drawing) ctx.lineTo(p.x + r * 0.3, p.y + r * 0.45);
    else ctx.moveTo(p.x + r * 0.3, p.y + r * 0.45);
    drawing = true;
  }
  ctx.stroke();
}

/** look = the snake's colours [stripe A, stripe B, head]. */
function drawSnake(ctx, snake, look, time, view) {
  const r = radiusOf(snake.mass);
  const pts = snake.points;
  const scale = Art.BEAD / Art.BEAD_R / 2; // picture size per bead radius
  if (snake.boosting) drawBoostGlow(ctx, snake, r, look[2], view);
  // tail first, so the head is drawn on top
  for (let i = pts.length - 1; i >= 1; i--) {
    const p = pts[i];
    if (!inView(view, p.x, p.y, r)) continue;
    const taper = i > pts.length - 6 ? 0.6 + 0.08 * (pts.length - i) : 1;
    const s = r * taper * scale * 2;
    ctx.drawImage(Art.bead(look[Math.floor(i / 4) % 2]), p.x - s / 2, p.y - s / 2, s, s);
  }
  if (!inView(view, snake.x, snake.y, r * 3)) return;
  if (COL.skull) return drawSkull(ctx, snake, r, look[2], time);
  const hs = r * 1.15 * scale * 2;
  ctx.drawImage(Art.bead(look[2]), snake.x - hs / 2, snake.y - hs / 2, hs, hs);
  drawFace(ctx, snake, r, time);
}

/** Horror head: a skull turned to the heading, its eye sockets burning in the serpent's colour. */
function drawSkull(ctx, snake, r, glow, time) {
  const size = (r * SKULL_SIZE * Art.SKULL) / Art.SKULL_R;
  const k = size / Art.SKULL; // picture px → world px
  const eye = Art.SKULL_EYES;
  const turn = Math.sin((snake.want ?? snake.angle) - snake.angle);
  const burn = 0.8 + 0.2 * Math.sin(time * 9 + snake.id);
  ctx.save();
  ctx.translate(snake.x, snake.y);
  ctx.rotate(snake.angle);
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.drawImage(Art.skull(), -size / 2, -size / 2, size, size);
  for (const side of [-1, 1]) {
    const ex = eye.x * k;
    const ey = side * eye.y * k;
    ctx.fillStyle = '#050505';
    ctx.beginPath();
    ctx.ellipse(ex, ey, eye.r * k, eye.r * 0.85 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    // the light in the socket leans to the side it is turning to
    const lx = ex + eye.r * 0.25 * k;
    const ly = ey + turn * eye.r * 0.35 * k;
    ctx.globalAlpha = 0.5 * burn;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, eye.r * 0.9 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(lx, ly, eye.r * 0.42 * k * burn, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Wide soft light along the body while boosting. */
function drawBoostGlow(ctx, snake, r, color, view) {
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 3.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const pts = snake.points;
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 2; i < pts.length; i += 2) if (inView(view, pts[i].x, pts[i].y, r * 3)) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  ctx.restore();
}

/** Eyes that look where the snake wants to go, and now and then a flick of the tongue. */
function drawFace(ctx, snake, r, time) {
  const ca = Math.cos(snake.angle);
  const sa = Math.sin(snake.angle);
  // tongue: a short flick every few seconds, each snake on its own beat
  const beat = (time + snake.id * 0.73) % 2.6;
  if (beat < 0.22 && !snake.boosting) {
    const len = r * (0.9 + Math.sin((beat / 0.22) * Math.PI) * 0.7);
    const bx = snake.x + ca * r * 0.95;
    const by = snake.y + sa * r * 0.95;
    const tx = bx + ca * len;
    const ty = by + sa * len;
    ctx.strokeStyle = '#e0283c';
    ctx.lineWidth = Math.max(1.5, r * 0.14);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(tx, ty);
    for (const s of [-1, 1]) {
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + (ca * 0.7 - sa * 0.5 * s) * r * 0.35, ty + (sa * 0.7 + ca * 0.5 * s) * r * 0.35);
    }
    ctx.stroke();
  }
  // pupils lean towards the heading it is turning to
  const look = snake.want ?? snake.angle;
  const la = Math.cos(look);
  const lb = Math.sin(look);
  for (const side of [-1, 1]) {
    const ex = snake.x + ca * r * 0.42 - sa * r * 0.52 * side;
    const ey = snake.y + sa * r * 0.42 + ca * r * 0.52 * side;
    ctx.fillStyle = COL.eye;
    ctx.beginPath();
    ctx.arc(ex, ey, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COL.pupil;
    ctx.beginPath();
    ctx.arc(ex + la * r * 0.16, ey + lb * r * 0.16, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(ex + la * r * 0.16 - r * 0.07, ey + lb * r * 0.16 - r * 0.08, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
}
