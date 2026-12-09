// Drawing the world: ground, arena edge, food and snakes. Reads the sim's state, never changes it.
// The camera is { x, y, z }: the world point at the screen centre and the zoom (screen px per world px).
// Classic (COL.decor set): a fair ground with rangoli, a rope fence with bunting and lights, stalls on the grass
// outside. Only what is on screen is drawn.
import { COL, looksOf } from './theme.js';
import { radiusOf } from './sim.js';
import * as Art from './sprites.js';

const RANGOLI_CELL = 520; // world px: at most one rangoli per cell
const RANGOLI_SHARE = 0.55; // share of cells that have one
const FLAG_GAP = 34; // world px between bunting flags
const POST_GAP = 8; // flags between two fence posts
const STALL_GAP = 430; // world px between stalls, along a ring outside the fence

/** World point → screen point. */
export const toScreen = (cam, w, h, x, y) => ({ x: w / 2 + (x - cam.x) * cam.z, y: h / 2 + (y - cam.y) * cam.z });

/** Sets the canvas transform so drawing happens in world units. */
export function worldTransform(ctx, cam, w, h, dpr) {
  ctx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (w / 2 - cam.x * cam.z), dpr * (h / 2 - cam.y * cam.z));
}

/** The world rect on screen, with a margin: { x0, y0, x1, y1 }. */
function viewOf(cam, w, h, margin = 0) {
  const hw = w / 2 / cam.z + margin;
  const hh = h / 2 / cam.z + margin;
  return { x0: cam.x - hw, y0: cam.y - hh, x1: cam.x + hw, y1: cam.y + hh };
}
const inView = (v, x, y, r) => x + r > v.x0 && x - r < v.x1 && y + r > v.y0 && y - r < v.y1;

export function drawWorld(ctx, world, cam, w, h, dpr) {
  const view = viewOf(cam, w, h, 60);
  worldTransform(ctx, cam, w, h, dpr);
  drawOutside(ctx, view);
  drawGround(ctx, world, view);
  if (COL.decor) drawFence(ctx, world, view);
  drawFood(ctx, world, view);
  // the players last (lowest ids), so they are always on top
  if (COL.shadow) for (let i = world.snakes.length - 1; i >= 0; i--) if (world.snakes[i].alive) drawShadow(ctx, world.snakes[i], view);
  for (let i = world.snakes.length - 1; i >= 0; i--) if (world.snakes[i].alive) drawSnake(ctx, world.snakes[i], looksOf(world.snakes[i], world.players), world.time, view);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ---------- ground ----------
function drawOutside(ctx, view) {
  ctx.fillStyle = Art.speckles(ctx, COL.outside, COL.outsideDot, 160, 90);
  ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
}

function drawGround(ctx, world, view) {
  const R = world.radius;
  ctx.fillStyle = Art.speckles(ctx, COL.ground, COL.groundDot);
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  if (COL.decor) drawRangoli(ctx, R, view);
  ctx.strokeStyle = COL.edge;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.stroke();
}

/** Same cell, same rangoli: a small hash of the cell picks whether, which, where and how big. */
function drawRangoli(ctx, R, view) {
  const c0 = Math.floor(view.x0 / RANGOLI_CELL) - 1;
  const r0 = Math.floor(view.y0 / RANGOLI_CELL) - 1;
  ctx.globalAlpha = 0.5;
  for (let cy = r0; cy * RANGOLI_CELL < view.y1 + RANGOLI_CELL; cy++) {
    for (let cx = c0; cx * RANGOLI_CELL < view.x1 + RANGOLI_CELL; cx++) {
      const hash = hashOf(cx, cy);
      if (hash % 1000 > RANGOLI_SHARE * 1000) continue;
      const size = 170 + (hash % 97);
      const x = (cx + 0.5) * RANGOLI_CELL + ((hash >> 4) % 120) - 60;
      const y = (cy + 0.5) * RANGOLI_CELL + ((hash >> 8) % 120) - 60;
      if (Math.hypot(x, y) > R - size * 0.7) continue;
      if (!inView(view, x, y, size)) continue;
      ctx.drawImage(Art.rangoli(hash % Art.RANGOLI_KINDS), x - size / 2, y - size / 2, size, size);
    }
  }
  ctx.globalAlpha = 1;
}

const hashOf = (a, b) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
};

/** Fence posts, a string of bunting with lights between them, and stalls on the grass beyond. */
function drawFence(ctx, world, view) {
  const R = world.radius;
  const d = COL.decor;
  const ring = R + 26;
  const flags = Math.round((Math.PI * 2 * ring) / FLAG_GAP);
  const t = world.time;
  for (let i = 0; i < flags; i++) {
    const a = (i / flags) * Math.PI * 2;
    const x = Math.cos(a) * ring;
    const y = Math.sin(a) * ring;
    if (!inView(view, x, y, 40)) continue;
    const out = [Math.cos(a), Math.sin(a)];
    const side = [-Math.sin(a), Math.cos(a)];
    if (i % POST_GAP === 0) {
      ctx.fillStyle = d.post;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // a triangle flag hanging outwards from the string
    ctx.fillStyle = d.bunting[i % d.bunting.length];
    ctx.beginPath();
    ctx.moveTo(x - side[0] * 11, y - side[1] * 11);
    ctx.lineTo(x + side[0] * 11, y + side[1] * 11);
    ctx.lineTo(x + out[0] * 22, y + out[1] * 22);
    ctx.fill();
    // a bulb between flags, twinkling slowly
    const bx = Math.cos(a + Math.PI / flags) * ring;
    const by = Math.sin(a + Math.PI / flags) * ring;
    const glow = 0.55 + 0.45 * Math.sin(t * 2.2 + i * 1.7);
    ctx.fillStyle = `rgba(255,236,140,${0.22 * glow})`;
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.bulb;
    ctx.beginPath();
    ctx.arc(bx, by, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = d.post;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, ring, 0, Math.PI * 2);
  ctx.stroke();
  // stalls, their counters facing the ground
  const stallRing = R + 190;
  const stalls = Math.round((Math.PI * 2 * stallRing) / STALL_GAP);
  for (let i = 0; i < stalls; i++) {
    const a = (i / stalls) * Math.PI * 2;
    const x = Math.cos(a) * stallRing;
    const y = Math.sin(a) * stallRing;
    if (!inView(view, x, y, Art.STALL_W)) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a - Math.PI / 2); // picture's "down" (the counter) points at the middle
    ctx.drawImage(Art.stall(i), -Art.STALL_W / 2, -Art.STALL_H / 2);
    ctx.restore();
  }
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
  const hs = r * 1.15 * scale * 2;
  ctx.drawImage(Art.bead(look[2]), snake.x - hs / 2, snake.y - hs / 2, hs, hs);
  drawFace(ctx, snake, r, time);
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
