// The ball on screen: its shadow on the ground, a short glowing trail, and the ball. Drawing only.
import { COL } from './theme.js';
import { project } from './view.js';
import { ballAt } from './sim.js';

const TRAIL_STEPS = 6;
const TRAIL_GAP = 0.018; // seconds between trail points
const SIZE = 0.036; // radius in metres
const DRAWN_SIZE = SIZE * 1.7; // drawn bigger than life so it reads at speed in the dark
const MIN_RADIUS = 1.6; // pixels, so a far ball never vanishes

/** Where the ball is now and a few moments ago, or null when no ball is in play. */
function pathOf(innings) {
  if (innings.phase === 'flight') {
    return Array.from({ length: TRAIL_STEPS }, (_, i) => ballAt(innings.delivery, Math.max(0, innings.t - i * TRAIL_GAP)));
  }
  if (innings.phase === 'after' && innings.ball) {
    const ball = innings.ball;
    const moving = ball.isDead ? 0 : 1;
    return Array.from({ length: TRAIL_STEPS }, (_, i) => ({
      x: ball.x - ball.vx * i * TRAIL_GAP * moving,
      y: Math.max(SIZE, ball.y - ball.vy * i * TRAIL_GAP * moving),
      z: ball.z - ball.vz * i * TRAIL_GAP * moving,
    }));
  }
  return null;
}

export function drawBall(ctx, view, innings) {
  const path = pathOf(innings);
  if (!path) return;
  const now = path[0];
  const shadow = project(view, now.x, 0, now.z);
  const ball = project(view, now.x, now.y, now.z);
  if (!ball || !shadow) return;
  const radius = Math.max(MIN_RADIUS, DRAWN_SIZE * ball.scale);
  ctx.fillStyle = COL.shadow;
  ctx.beginPath();
  ctx.ellipse(shadow.x, shadow.y, radius * 1.2, radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  drawTrail(ctx, view, path, radius);
  const halo = ctx.createRadialGradient(ball.x, ball.y, 0, ball.x, ball.y, radius * 3);
  halo.addColorStop(0, `${COL.ballTrail}0.45)`);
  halo.addColorStop(1, `${COL.ballTrail}0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(ball.x - radius * 3, ball.y - radius * 3, radius * 6, radius * 6);
  ctx.fillStyle = COL.ball;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, radius, 0, Math.PI * 2);
  ctx.fill();
  if (radius > 3) {
    ctx.strokeStyle = COL.ballSeam;
    ctx.lineWidth = Math.max(0.6, radius * 0.18);
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, radius * 0.7, -0.9, 0.9);
    ctx.stroke();
  }
}

function drawTrail(ctx, view, path, radius) {
  ctx.lineCap = 'round';
  for (let i = 1; i < path.length; i++) {
    const a = project(view, path[i - 1].x, path[i - 1].y, path[i - 1].z);
    const b = project(view, path[i].x, path[i].y, path[i].z);
    if (!a || !b) continue;
    ctx.strokeStyle = `${COL.ballTrail}${(0.35 * (1 - i / path.length)).toFixed(3)})`;
    ctx.lineWidth = radius * 1.6 * (1 - i / path.length);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}
