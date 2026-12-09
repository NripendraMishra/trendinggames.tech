// Drawing the world: ground, arena edge, food and snakes. Reads the sim's state, never changes it.
// The camera is { x, y, z }: the world point at the screen centre and the zoom (screen px per world px).
import { COL } from './theme.js';
import { ARENA_RADIUS, radiusOf } from './sim.js';

const DOT_GAP = 60; // world px between the ground's dots

/** World point → screen point. */
export const toScreen = (cam, w, h, x, y) => ({ x: w / 2 + (x - cam.x) * cam.z, y: h / 2 + (y - cam.y) * cam.z });

/** Sets the canvas transform so drawing happens in world units. */
function worldTransform(ctx, cam, w, h, dpr) {
  ctx.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, dpr * (w / 2 - cam.x * cam.z), dpr * (h / 2 - cam.y * cam.z));
}

export function drawWorld(ctx, world, cam, w, h, dpr) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = COL.outside;
  ctx.fillRect(0, 0, w, h);
  worldTransform(ctx, cam, w, h, dpr);
  drawGround(ctx, cam, w, h);
  drawFood(ctx, world);
  // the player's snake (id 0) last, so it is always on top
  for (let i = world.snakes.length - 1; i >= 0; i--) if (world.snakes[i].alive) drawSnake(ctx, world.snakes[i]);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawGround(ctx, cam, w, h) {
  ctx.fillStyle = COL.ground;
  ctx.beginPath();
  ctx.arc(0, 0, ARENA_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  // dots only where the screen shows, clipped to the arena
  const halfW = w / 2 / cam.z;
  const halfH = h / 2 / cam.z;
  const x0 = Math.floor((cam.x - halfW) / DOT_GAP) * DOT_GAP;
  const y0 = Math.floor((cam.y - halfH) / DOT_GAP) * DOT_GAP;
  ctx.fillStyle = COL.groundDot;
  for (let y = y0; y < cam.y + halfH + DOT_GAP; y += DOT_GAP) {
    for (let x = x0; x < cam.x + halfW + DOT_GAP; x += DOT_GAP) {
      if (x * x + y * y > (ARENA_RADIUS - 10) ** 2) continue;
      ctx.beginPath();
      ctx.arc(x + ((y / DOT_GAP) % 2 ? DOT_GAP / 2 : 0), y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = COL.edge;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(0, 0, ARENA_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
}

function drawFood(ctx, world) {
  const t = world.time;
  for (const f of world.food) {
    if (!f) continue;
    const r = f.r * (1 + 0.15 * Math.sin(t * 3 + f.phase));
    if (COL.foodGlow) {
      ctx.fillStyle = COL.foodGlow;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = COL.food[f.hue % COL.food.length];
    ctx.beginPath();
    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSnake(ctx, snake) {
  const r = radiusOf(snake.mass);
  const look = COL.snakes[snake.look % COL.snakes.length];
  const pts = snake.points;
  // tail first, so the head is drawn on top
  for (let i = pts.length - 1; i >= 1; i--) {
    ctx.fillStyle = look[Math.floor(i / 4) % 2];
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y, r * (i > pts.length - 6 ? 0.6 + 0.08 * (pts.length - i) : 1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = look[2];
  ctx.beginPath();
  ctx.arc(snake.x, snake.y, r * 1.12, 0, Math.PI * 2);
  ctx.fill();
  // eyes look where the snake is going
  const ca = Math.cos(snake.angle);
  const sa = Math.sin(snake.angle);
  for (const side of [-1, 1]) {
    const ex = snake.x + ca * r * 0.45 - sa * r * 0.5 * side;
    const ey = snake.y + sa * r * 0.45 + ca * r * 0.5 * side;
    ctx.fillStyle = COL.eye;
    ctx.beginPath();
    ctx.arc(ex, ey, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COL.pupil;
    ctx.beginPath();
    ctx.arc(ex + ca * r * 0.14, ey + sa * r * 0.14, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
}
