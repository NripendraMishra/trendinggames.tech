// The ground seen from behind the batsman: sky, stands with the crowd, floodlights, outfield, boundary rope,
// pitch, creases and both sets of stumps. Drawing only; the layout numbers live in view.js.
import { COL } from './theme.js';
import { project, horizonY, PITCH_LENGTH, PITCH_WIDTH, POPPING_CREASE, GROUND_CENTRE_Z, BOUNDARY_RADIUS } from './view.js';

const STAND_SEGMENTS = 96;
const STAND = { innerRadius: 74, outerRadius: 90, bottom: 2, top: 17 };
const CROWD_ROWS = 11;
const CROWD_PER_ROW = 6;
const FLOODLIGHTS = [-31, 31].map((deg) => ({ angle: (deg * Math.PI) / 180, radius: 100, height: 25 }));
const STUMP_HEIGHT = 0.711;
const STUMP_SPACING = 0.114;

// the crowd is placed once (seeded) so it never jumps between frames
const crowd = seatCrowd(1234);

/** Everything behind the batsman, far to near. t = seconds (the crowd and the moths move). */
export function drawField(ctx, view, t) {
  drawSky(ctx, view);
  drawStands(ctx, view, t);
  for (const light of FLOODLIGHTS) drawFloodlight(ctx, view, light, t);
  drawGround(ctx, view);
  drawHaze(ctx, view);
  drawRope(ctx, view);
  drawPitch(ctx, view);
  drawStumps(ctx, view, PITCH_LENGTH);
}

/** The batsman's own stumps: drawn after the batsman, because they are nearer the camera.
 *  knockedFor = seconds since the ball hit them (bowled), or null. */
export function drawNearStumps(ctx, view, knockedFor) {
  drawStumps(ctx, view, 0, knockedFor);
}

function drawSky(ctx, view) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY(view));
  sky.addColorStop(0, COL.skyTop);
  sky.addColorStop(1, COL.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, view.width, view.height);
}

function drawStands(ctx, view, t) {
  const segments = [];
  for (let i = 0; i < STAND_SEGMENTS; i++) {
    const a0 = (i / STAND_SEGMENTS) * Math.PI * 2;
    const a1 = ((i + 1) / STAND_SEGMENTS) * Math.PI * 2;
    const corners = [
      ringPoint(view, a0, STAND.innerRadius, STAND.bottom),
      ringPoint(view, a1, STAND.innerRadius, STAND.bottom),
      ringPoint(view, a1, STAND.outerRadius, STAND.top),
      ringPoint(view, a0, STAND.outerRadius, STAND.top),
    ];
    if (corners.some((p) => !p)) continue;
    const front = [ringPoint(view, a0, STAND.innerRadius, 0), ringPoint(view, a1, STAND.innerRadius, 0)];
    if (front.some((p) => !p)) continue;
    segments.push({ index: i, corners, front, depth: corners[0].depth });
  }
  segments.sort((a, b) => b.depth - a.depth);
  for (const segment of segments) {
    const [b0, b1, t1, t0] = segment.corners;
    // the front wall under the first row
    fillPolygon(ctx, [segment.front[0], segment.front[1], b1, b0], COL.standFace);
    // the sloped seating, with the roof edge above it
    fillPolygon(ctx, segment.corners, COL.stand);
    const roofHeight = (t0.y - b0.y) * 0.18;
    fillPolygon(ctx, [t0, t1, { x: t1.x, y: t1.y + roofHeight }, { x: t0.x, y: t0.y + roofHeight }], COL.roof);
    drawCrowd(ctx, segment, t);
  }
}

function drawCrowd(ctx, segment, t) {
  const [b0, b1, t1, t0] = segment.corners;
  const seats = crowd[segment.index];
  ctx.globalAlpha = 0.62; // the crowd sits in the stands' shade, behind the floodlights
  const size = Math.max(1, (b1.x - b0.x) / (CROWD_PER_ROW * 2.2));
  for (const seat of seats) {
    const bottom = lerpPoint(b0, b1, seat.u);
    const top = lerpPoint(t0, t1, seat.u);
    const p = lerpPoint(bottom, top, seat.v);
    // a few fans wave now and then: the stands are never frozen
    const lift = Math.sin(t * seat.speed + seat.phase) > 0.93 ? size * 0.9 : 0;
    ctx.fillStyle = seat.color;
    ctx.fillRect(p.x - size / 2, p.y - size - lift, size, size * (lift ? 1.6 : 1));
  }
  ctx.globalAlpha = 1;
}

function drawFloodlight(ctx, view, light, t) {
  const x = Math.sin(light.angle) * light.radius;
  const z = GROUND_CENTRE_Z + Math.cos(light.angle) * light.radius;
  const base = project(view, x, 0, z);
  const head = project(view, x, light.height, z);
  if (!base || !head) return;
  ctx.strokeStyle = COL.pole;
  ctx.lineWidth = Math.max(2, head.scale * 1.4);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(head.x, head.y);
  ctx.stroke();
  // the lamp panel: a grid of lamps on a dark frame
  const w = head.scale * 9;
  const h = head.scale * 6;
  ctx.fillStyle = COL.pole;
  ctx.fillRect(head.x - w / 2, head.y - h, w, h);
  const glow = ctx.createRadialGradient(head.x, head.y - h / 2, 0, head.x, head.y - h / 2, w * 2.6);
  glow.addColorStop(0, `${COL.lampGlow}0.55)`);
  glow.addColorStop(1, `${COL.lampGlow}0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(head.x - w * 2.6, head.y - h / 2 - w * 2.6, w * 5.2, w * 5.2);
  ctx.fillStyle = COL.lamp;
  const lamp = Math.max(1.5, w / 7);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillRect(head.x - w / 2 + (col + 0.5) * (w / 4) - lamp / 2, head.y - h + (row + 0.5) * (h / 3) - lamp / 2, lamp, lamp);
    }
  }
  // moths round the lamps
  ctx.fillStyle = COL.moth;
  for (let i = 0; i < 7; i++) {
    const a = t * (1.3 + i * 0.37) + i * 2.1;
    const r = w * (0.7 + 0.35 * Math.sin(t * 0.9 + i));
    ctx.fillRect(head.x + Math.cos(a) * r, head.y - h / 2 + Math.sin(a * 1.3) * r * 0.6, 1.5, 1.5);
  }
}

function drawGround(ctx, view) {
  const horizon = horizonY(view);
  ctx.fillStyle = COL.grassFar;
  ctx.fillRect(0, horizon, view.width, view.height - horizon);
  // mowing stripes along the pitch, from just in front of the camera to the stands
  const stripe = 4;
  const nearZ = view.pos.z + 0.6;
  const farZ = GROUND_CENTRE_Z + STAND.innerRadius;
  for (let i = -20; i < 20; i++) {
    const x0 = i * stripe - stripe / 2;
    const corners = [project(view, x0, 0, nearZ), project(view, x0 + stripe, 0, nearZ), project(view, x0 + stripe, 0, farZ), project(view, x0, 0, farZ)];
    if (corners.some((p) => !p)) continue;
    fillPolygon(ctx, corners, i % 2 === 0 ? COL.grassA : COL.grassB);
  }
}

function drawHaze(ctx, view) {
  const horizon = horizonY(view);
  const depth = view.height * 0.22;
  const haze = ctx.createLinearGradient(0, horizon - depth * 0.4, 0, horizon + depth);
  haze.addColorStop(0, `${COL.haze}0)`);
  haze.addColorStop(0.35, `${COL.haze}0.16)`);
  haze.addColorStop(1, `${COL.haze}0)`);
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon - depth * 0.4, view.width, depth * 1.4);
}

function drawRope(ctx, view) {
  ctx.strokeStyle = COL.rope;
  const steps = 160;
  for (let i = 0; i < steps; i++) {
    const a = ringPoint(view, (i / steps) * Math.PI * 2, BOUNDARY_RADIUS, 0.06);
    const b = ringPoint(view, ((i + 1) / steps) * Math.PI * 2, BOUNDARY_RADIUS, 0.06);
    if (!a || !b) continue;
    ctx.lineWidth = Math.max(1, a.scale * 0.12);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function drawPitch(ctx, view) {
  const half = PITCH_WIDTH / 2;
  const near = Math.max(view.pos.z + 0.6, -2);
  quad(ctx, view, -half, half, near, PITCH_LENGTH + 2, COL.pitch);
  // the strip is darker down the middle where the ball lands, and worn at both ends by the bowlers' feet
  quad(ctx, view, -0.5, 0.5, 2.5, PITCH_LENGTH - 2.5, COL.pitchDark);
  quad(ctx, view, -1.2, 1.2, -0.3, 0.8, COL.pitchWorn);
  quad(ctx, view, -1.2, 1.2, PITCH_LENGTH - 0.8, PITCH_LENGTH + 0.3, COL.pitchWorn);
  for (const end of [0, PITCH_LENGTH]) {
    const toward = end === 0 ? 1 : -1; // the popping crease is on the pitch side of the stumps
    const popping = end + toward * POPPING_CREASE;
    line(ctx, view, -1.83, popping, 1.83, popping); // popping crease
    line(ctx, view, -1.32, end, 1.32, end); // bowling crease
    for (const x of [-1.32, 1.32]) line(ctx, view, x, end - toward * 0.6, x, popping); // return creases
  }
}

function drawStumps(ctx, view, z, knockedFor = null) {
  // bowled: the stumps are knocked back (away from the bowler) and the bails fly
  const knock = knockedFor === null ? 0 : Math.min(1, knockedFor / 0.15);
  for (const x of [-STUMP_SPACING, 0, STUMP_SPACING]) {
    const lean = knock * (x === 0 ? 0.32 : 0.16);
    const base = project(view, x, 0, z);
    const top = project(view, x + lean * Math.sign(x) * 0.5, STUMP_HEIGHT - lean * 0.1, z - lean);
    if (!base || !top) continue;
    const width = Math.max(1.5, base.scale * 0.038);
    ctx.fillStyle = COL.stump;
    ctx.fillRect(base.x - width / 2, top.y, width, base.y - top.y);
    ctx.fillStyle = COL.stumpDark;
    ctx.fillRect(base.x + width * 0.15, top.y, width * 0.35, base.y - top.y);
  }
  // two bails across the tops
  for (const [x0, x1] of [[-STUMP_SPACING, 0], [0, STUMP_SPACING]]) {
    const fly = flightOfBail(knockedFor, x0 < 0 ? -1 : 1);
    const a = project(view, x0 + fly.x, STUMP_HEIGHT + 0.012 + fly.y, z + fly.z);
    const b = project(view, x1 + fly.x, STUMP_HEIGHT + 0.012 + fly.y + fly.tilt, z + fly.z);
    if (!a || !b) continue;
    ctx.strokeStyle = COL.bail;
    ctx.lineWidth = Math.max(1.2, a.scale * 0.022);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

/** How far a bail has flown since the stumps were hit (it lands on the ground and stays). */
function flightOfBail(knockedFor, side) {
  if (knockedFor === null) return { x: 0, y: 0, z: 0, tilt: 0 };
  const t = Math.min(knockedFor, 0.62);
  return { x: side * 1.1 * t, y: Math.max(-STUMP_HEIGHT, 3.2 * t - 4.9 * t * t), z: -1.6 * t, tilt: Math.sin(t * 14) * 0.06 };
}

// ---------- helpers ----------

/** A point on a ring round the ground centre; angle 0 = straight down the pitch, behind the bowler. */
function ringPoint(view, angle, radius, height) {
  return project(view, Math.sin(angle) * radius, height, GROUND_CENTRE_Z + Math.cos(angle) * radius);
}

function quad(ctx, view, x0, x1, z0, z1, color) {
  const corners = [project(view, x0, 0, z0), project(view, x1, 0, z0), project(view, x1, 0, z1), project(view, x0, 0, z1)];
  if (corners.some((p) => !p)) return;
  fillPolygon(ctx, corners, color);
}

/** A painted crease line, 5 cm wide, drawn as a thin ground quad so it shrinks with distance. */
function line(ctx, view, x0, z0, x1, z1) {
  const half = 0.025;
  const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  if (alongX) quad(ctx, view, x0, x1, z0 - half, z0 + half, COL.crease);
  else quad(ctx, view, x0 - half, x0 + half, Math.min(z0, z1), Math.max(z0, z1), COL.crease);
}

function fillPolygon(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fill();
}

function lerpPoint(a, b, k) {
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

function seatCrowd(seed) {
  const random = seededRandom(seed);
  const segments = [];
  for (let i = 0; i < STAND_SEGMENTS; i++) {
    const seats = [];
    for (let row = 0; row < CROWD_ROWS; row++) {
      for (let col = 0; col < CROWD_PER_ROW; col++) {
        if (random() < 0.12) continue; // a few empty seats
        seats.push({
          u: (col + 0.5 + (random() - 0.5) * 0.4) / CROWD_PER_ROW,
          v: (row + 0.6) / (CROWD_ROWS + 0.4),
          color: COL.crowd[Math.floor(random() * COL.crowd.length)],
          speed: 0.6 + random() * 1.6,
          phase: random() * Math.PI * 2,
        });
      }
    }
    segments.push(seats);
  }
  return segments;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
