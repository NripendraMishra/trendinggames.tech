// The playing area on the cremation ground, seen from behind the batsman: dusty ground with ash on it, a line of
// ash with clay lamps (diyas) for the boundary, the pitch, creases and both sets of stumps. What lies beyond the
// boundary is in scenery.js. Drawing only; the layout numbers live in view.js.
import { COL } from './theme.js';
import { project, horizonY, PITCH_LENGTH, PITCH_WIDTH, POPPING_CREASE, BOUNDARY_RADIUS } from './view.js';
import { drawSky, drawSurroundings, ringPoint, fillPolygon, seededRandom } from './scenery.js';

const STUMP_HEIGHT = 0.711;
const STUMP_SPACING = 0.114;
const DIYA_STEP = (3 * Math.PI) / 180;
const DIYA_SPAN = (48 * Math.PI) / 180; // lamps along the far part of the boundary, the part in view

// ash and burnt patches on the ground, placed once (seeded) so they never jump between frames
const ashPatches = scatterAsh(seededRandom(77));
// broken clay pots and scattered marigold petals near the pitch (camera study: no empty ground in the frame)
const POTS = [{ x: 3.4, z: 5.5, tilt: 0.4 }, { x: 5.2, z: 12, tilt: -0.6 }, { x: -4.2, z: 10, tilt: 0.2 }];
const petals = scatterPetals(seededRandom(91));

/** Everything behind the batsman, far to near. t = seconds (fire, fog, lamps move); fire = 0..1, how much the
 *  pyres and lamps burn (a scare can put them out). */
export function drawField(ctx, view, t, fire = 1) {
  drawSky(ctx, view, t);
  drawGround(ctx, view);
  drawSurroundings(ctx, view, t, fire);
  drawAsh(ctx, view);
  drawDebris(ctx, view);
  drawBoundary(ctx, view, t, Math.min(1, fire));
  drawPitch(ctx, view);
  drawStumps(ctx, view, PITCH_LENGTH);
}

/** The batsman's own stumps: drawn after the batsman, because they are nearer the camera.
 *  knockedFor = seconds since the ball hit them (bowled), or null. */
export function drawNearStumps(ctx, view, knockedFor) {
  drawStumps(ctx, view, 0, knockedFor);
}

function drawGround(ctx, view) {
  const horizon = horizonY(view);
  const ground = ctx.createLinearGradient(0, horizon, 0, view.height);
  ground.addColorStop(0, COL.groundFar);
  ground.addColorStop(1, COL.groundNear);
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon, view.width, view.height - horizon);
}

function scatterAsh(random) {
  const patches = [];
  for (let i = 0; i < 70; i++) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * (BOUNDARY_RADIUS - 2);
    if (PITCH_LENGTH / 2 + Math.cos(angle) * radius < 5) continue; // none right under the camera, where they look huge
    patches.push({ x: Math.sin(angle) * radius, z: PITCH_LENGTH / 2 + Math.cos(angle) * radius, size: 0.4 + random() * 1.2, alpha: 0.04 + random() * 0.06 });
  }
  return patches;
}

function drawAsh(ctx, view) {
  for (const patch of ashPatches) {
    const centre = project(view, patch.x, 0, patch.z);
    const back = project(view, patch.x, 0, patch.z + patch.size);
    if (!centre || !back) continue;
    ctx.fillStyle = `${COL.ash}${patch.alpha})`;
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y, patch.size * centre.scale, Math.max(0.5, centre.y - back.y), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function scatterPetals(random) {
  const petals = [];
  for (let i = 0; i < 90; i++) {
    const side = random() < 0.7 ? 1 : -1; // more on the off side, the open part of the frame
    petals.push({ x: side * (2 + random() * 5), z: 2 + random() * 14, color: random() < 0.6 ? COL.marigold : COL.marigoldDark });
  }
  return petals;
}

function drawDebris(ctx, view) {
  for (const petal of petals) {
    const p = project(view, petal.x, 0, petal.z);
    if (!p) continue;
    const size = Math.max(1, 0.05 * p.scale);
    ctx.fillStyle = petal.color;
    ctx.fillRect(p.x - size / 2, p.y - size / 3, size, size * 0.6);
  }
  for (const pot of POTS) {
    const p = project(view, pot.x, 0, pot.z);
    if (!p) continue;
    const r = 0.22 * p.scale;
    // a round clay pot lying on its side: body, neck and dark mouth, with a crack down its side
    ctx.save();
    ctx.translate(p.x, p.y - r * 0.8);
    ctx.rotate(pot.tilt);
    ctx.fillStyle = COL.pot;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(r * 0.75, -r * 0.35, r * 0.4, r * 0.7);
    ctx.fillStyle = COL.potDark;
    ctx.beginPath();
    ctx.ellipse(r * 1.15, 0, r * 0.12, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COL.potDark;
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, -r * 0.8);
    ctx.lineTo(-r * 0.05, -r * 0.3);
    ctx.lineTo(-r * 0.25, r * 0.1);
    ctx.lineTo(-r * 0.1, r * 0.5);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = COL.pot;
    ctx.beginPath();
    ctx.moveTo(p.x + r * 1.4, p.y);
    ctx.lineTo(p.x + r * 2, p.y - r * 0.15);
    ctx.lineTo(p.x + r * 2.2, p.y + r * 0.05);
    ctx.closePath();
    ctx.fill();
  }
}

/** A line of ash round the ground, and small clay lamps burning along its far side. */
function drawBoundary(ctx, view, t, fire) {
  ctx.strokeStyle = COL.ashLine;
  const steps = 160;
  for (let i = 0; i < steps; i++) {
    const a = ringPoint(view, (i / steps) * Math.PI * 2, BOUNDARY_RADIUS, 0.02);
    const b = ringPoint(view, ((i + 1) / steps) * Math.PI * 2, BOUNDARY_RADIUS, 0.02);
    if (!a || !b) continue;
    ctx.lineWidth = Math.max(1, a.scale * 0.3);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (let angle = -DIYA_SPAN; angle <= DIYA_SPAN; angle += DIYA_STEP) {
    const p = ringPoint(view, angle, BOUNDARY_RADIUS + 0.4, 0);
    if (!p) continue;
    const s = Math.max(p.scale, 6);
    const flicker = (0.7 + Math.sin(t * 9 + angle * 50) * 0.15 + Math.sin(t * 13.7 + angle * 31) * 0.15) * fire;
    ctx.fillStyle = `${COL.fireGlow}${0.16 * flicker})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 0.1 * s, 0.7 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COL.diya;
    ctx.fillRect(p.x - 0.12 * s, p.y - 0.08 * s, 0.24 * s, 0.08 * s);
    ctx.fillStyle = `${COL.flameInner}${flicker})`;
    ctx.fillRect(p.x - 0.03 * s, p.y - 0.22 * s, 0.06 * s, 0.14 * s);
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
