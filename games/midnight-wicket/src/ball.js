// The ball on screen: its shadow on the ground, a short glowing trail, and the ball. Drawing only.
import { COL } from './theme.js';
import { project } from './view.js';
import { ballAt, visibilityAt, fakeBallAt, timesOf } from './sim.js';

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
  let path = pathOf(innings);
  if (!path) return;
  const inFlight = innings.phase === 'flight';
  ctx.globalAlpha = inFlight ? visibilityAt(innings.delivery, innings.t) : 1;
  const isStalled = inFlight && isHeldStill(innings);
  if (isStalled) path = path.map((p) => ({ ...p, x: p.x + Math.sin(innings.t * 90) * 0.012 })); // it shivers
  drawOneBall(ctx, view, path, COL.ball, COL.ballTrail);
  if (isStalled) drawStallGlow(ctx, view, path[0], innings.t);
  ctx.globalAlpha = 1;
  if (inFlight) drawFakeBall(ctx, view, innings);
}

/** Thehra's trick: the ball hangs still in the air (it has hardly moved in the last 50 ms). */
function isHeldStill(innings) {
  if (innings.t < 0.1) return false;
  const now = ballAt(innings.delivery, innings.t);
  const before = ballAt(innings.delivery, innings.t - 0.05);
  return Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z) < 0.08;
}

/** A pulsing red glow round the held ball, so it can be seen against the dark ground. */
function drawStallGlow(ctx, view, at, t) {
  const p = project(view, at.x, at.y, at.z);
  if (!p) return;
  const r = Math.max(8, p.scale * 0.35) * (1 + Math.sin(t * 12) * 0.2);
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  glow.addColorStop(0, `${COL.stallGlow}0.55)`);
  glow.addColorStop(1, `${COL.stallGlow}0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
}

/** Judwa's false twin: paler and colder than the real ball, melting away before it reaches the bat. */
function drawFakeBall(ctx, view, innings) {
  const fake = fakeBallAt(innings.delivery, innings.t);
  if (!fake) return;
  const path = Array.from({ length: TRAIL_STEPS }, (_, i) => fakeBallAt(innings.delivery, Math.max(0, innings.t - i * TRAIL_GAP)) ?? fake);
  ctx.globalAlpha = 0.85;
  drawOneBall(ctx, view, path, COL.fakeBall, COL.fakeTrail);
  ctx.globalAlpha = 1;
}

/** Mitti's clay hand: rises out of the pitch where the ball lands, closes on it, lets it go, sinks back. */
export function drawPitchHand(ctx, view, innings) {
  if (innings.phase !== 'flight' || innings.delivery.trick !== 'hands') return;
  const delivery = innings.delivery;
  const bounce = timesOf(delivery).bounce;
  const hold = delivery.params.hold;
  const rise = 0.25;
  const since = innings.t - (bounce - rise);
  const total = rise + hold + 0.35;
  if (since < 0 || since > total) return;
  const up = Math.min(1, since / rise, (total - since) / 0.3);
  const landing = ballAt(delivery, bounce);
  const base = project(view, landing.x, 0, landing.z);
  if (!base) return;
  const s = base.scale;
  const height = 0.45 * up;
  ctx.fillStyle = COL.clayHand;
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, s * 0.16, s * 0.05, 0, 0, Math.PI * 2); // the broken ground round the wrist
  ctx.fill();
  ctx.fillRect(base.x - s * 0.05, base.y - s * height, s * 0.1, s * height);
  const isClosed = since > rise && since < rise + hold;
  for (let i = 0; i < 4; i++) {
    const spread = (i - 1.5) * (isClosed ? 0.025 : 0.05);
    ctx.fillRect(base.x + s * spread - s * 0.012, base.y - s * (height + (isClosed ? 0.05 : 0.12) * up), s * 0.024, s * (isClosed ? 0.05 : 0.12) * up);
  }
}

function drawOneBall(ctx, view, path, color, trailColor) {
  const now = path[0];
  const shadow = project(view, now.x, 0, now.z);
  const ball = project(view, now.x, now.y, now.z);
  if (!ball || !shadow) return;
  const radius = Math.max(MIN_RADIUS, DRAWN_SIZE * ball.scale);
  ctx.fillStyle = COL.shadow;
  ctx.beginPath();
  ctx.ellipse(shadow.x, shadow.y, radius * 1.2, radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  drawTrail(ctx, view, path, radius, trailColor);
  const halo = ctx.createRadialGradient(ball.x, ball.y, 0, ball.x, ball.y, radius * 3);
  halo.addColorStop(0, `${trailColor}0.45)`);
  halo.addColorStop(1, `${trailColor}0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(ball.x - radius * 3, ball.y - radius * 3, radius * 6, radius * 6);
  ctx.fillStyle = color;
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

function drawTrail(ctx, view, path, radius, trailColor) {
  ctx.lineCap = 'round';
  for (let i = 1; i < path.length; i++) {
    const a = project(view, path[i - 1].x, path[i - 1].y, path[i - 1].z);
    const b = project(view, path[i].x, path[i].y, path[i].z);
    if (!a || !b) continue;
    ctx.strokeStyle = `${trailColor}${(0.35 * (1 - i / path.length)).toFixed(3)})`;
    ctx.lineWidth = radius * 1.6 * (1 - i / path.length);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}
