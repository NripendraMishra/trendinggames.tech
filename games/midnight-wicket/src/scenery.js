// The cremation ground round the field (user choice, step 6: no stadium). Far to near: the sky with the moon and
// clouds, a far line of trees, a small temple, old trees with cloth strips, a broken wall, the burning pyres
// beyond the boundary (fire, embers, smoke, their light on the ground), crows and low fog; then, in front of
// everything, a post with a lantern at the frame edge, and the dark edges of the picture. Drawing only.
// Camera study: three planes (post / field / pyres and trees), and many things moving in the background
// (fire, embers, smoke, fog, crows, clouds, cloth, the lantern) so the frame is never still or empty.
// Respect: the pyres show only wood and fire, never a body; the fear comes from the ghosts.
import { COL } from './theme.js';
import { project, horizonY, GROUND_CENTRE_Z } from './view.js';

const deg = (d) => (d * Math.PI) / 180;
// pyres just beyond the boundary (62 m), across the view behind the bowler
const PYRE_RADII = [67, 76, 69, 81, 68, 77, 70]; // staggered, so they are not one row of campfires
const PYRE_SIZE = 1.35;
const PYRES = [-34, -22, -11, -2, 10, 22, 34].map((d, i) => ({ angle: deg(d), radius: PYRE_RADII[i], seed: i * 1.7 }));
const TREES = [
  { angle: deg(-27), radius: 96, height: 17, seed: 3 },
  { angle: deg(17), radius: 104, height: 22, seed: 7 },
  { angle: deg(37), radius: 78, height: 19, seed: 11 },
];
const TEMPLE = { angle: deg(-8), radius: 150 };
const WALL = { radius: 82, from: deg(-55), to: deg(55), step: deg(1.5) };
const TREELINE = { radius: 175, from: deg(-70), to: deg(70), step: deg(1) };
const POST = { x: 4.6, z: 3.2, height: 3.4, arm: 0.55 }; // foreground, off side, at the frame's right edge

const trees = TREES.map((tree) => ({ ...tree, ...growTree(tree.height, seededRandom(tree.seed)) }));
const wallTops = buildWall(seededRandom(21));

/** The sky, behind everything. */
export function drawSky(ctx, view, t) {
  const horizon = horizonY(view);
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, COL.skyTop);
  sky.addColorStop(1, COL.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, view.width, view.height);
  // the moon, hazy, high on the leg side
  const moon = { x: view.width * 0.3, y: horizon * 0.34, r: view.height * 0.035 };
  const halo = ctx.createRadialGradient(moon.x, moon.y, moon.r, moon.x, moon.y, moon.r * 6);
  halo.addColorStop(0, `${COL.moonGlow}0.22)`);
  halo.addColorStop(1, `${COL.moonGlow}0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(moon.x - moon.r * 6, moon.y - moon.r * 6, moon.r * 12, moon.r * 12);
  ctx.fillStyle = COL.moon;
  ctx.beginPath();
  ctx.arc(moon.x, moon.y, moon.r, 0, Math.PI * 2);
  ctx.fill();
  // long dark clouds drifting across, some over the moon
  for (let i = 0; i < 4; i++) {
    const span = view.width + 600;
    const x = ((i * 410 + t * (5 + i * 2)) % span) - 300;
    const y = horizon * (0.18 + i * 0.15);
    const w = view.width * (0.22 + (i % 2) * 0.1);
    ctx.fillStyle = `${COL.cloud}${0.75 - i * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(x, y, w, w * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Everything beyond the boundary, far to near. fire = how much the pyres burn (0 = out, scares.js). */
export function drawSurroundings(ctx, view, t, fire = 1) {
  drawTreeline(ctx, view);
  drawTemple(ctx, view, t);
  for (const tree of trees) drawTree(ctx, view, tree, t);
  drawCrows(ctx, view, t);
  drawWall(ctx, view);
  const pyres = PYRES.map((pyre) => ({ pyre, base: ringPoint(view, pyre.angle, pyre.radius, 0) })).filter((p) => p.base);
  pyres.sort((a, b) => b.base.depth - a.base.depth);
  for (const { pyre, base } of pyres) drawPyre(ctx, base, pyre, t, fire);
  drawFog(ctx, view, t);
}

/** The post and its lantern, nearer the camera than the batsman: drawn after him. */
export function drawForeground(ctx, view, t, fire = 1) {
  const foot = project(view, POST.x, 0, POST.z);
  const top = project(view, POST.x, POST.height, POST.z);
  if (!foot || !top) return;
  const s = foot.scale;
  ctx.fillStyle = COL.post;
  ctx.fillRect(foot.x - 0.06 * s, top.y, 0.12 * s, foot.y - top.y);
  const armY = project(view, POST.x, POST.height - 0.4, POST.z).y;
  ctx.fillRect(foot.x - POST.arm * s, armY - 0.04 * s, POST.arm * s, 0.08 * s);
  // the lantern swings a little on its chain
  const swing = Math.sin(t * 1.3) * 0.12;
  const hookX = foot.x - (POST.arm - 0.08) * s;
  const lamp = { x: hookX + Math.sin(swing) * 0.35 * s, y: armY + Math.cos(swing) * 0.35 * s };
  ctx.strokeStyle = COL.post;
  ctx.lineWidth = Math.max(1, 0.015 * s);
  ctx.beginPath();
  ctx.moveTo(hookX, armY);
  ctx.lineTo(lamp.x, lamp.y);
  ctx.stroke();
  const flicker = (0.8 + flutter(t * 7) * 0.2) * Math.min(1, fire);
  const glow = ctx.createRadialGradient(lamp.x, lamp.y + 0.12 * s, 0, lamp.x, lamp.y + 0.12 * s, 1.2 * s);
  glow.addColorStop(0, `${COL.fireGlow}${0.35 * flicker})`);
  glow.addColorStop(1, `${COL.fireGlow}0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(lamp.x - 1.2 * s, lamp.y - 1.1 * s, 2.4 * s, 2.4 * s);
  ctx.fillStyle = COL.post;
  ctx.fillRect(lamp.x - 0.09 * s, lamp.y, 0.18 * s, 0.26 * s);
  ctx.globalAlpha = flicker;
  ctx.fillStyle = COL.lantern;
  ctx.fillRect(lamp.x - 0.06 * s, lamp.y + 0.04 * s, 0.12 * s, 0.17 * s);
  ctx.globalAlpha = 1;
}

/** Dark edges over the whole picture (before the words on screen). */
export function drawGrade(ctx, view) {
  const { width, height } = view;
  const edge = ctx.createRadialGradient(width / 2, height * 0.45, Math.min(width, height) * 0.35, width / 2, height * 0.45, Math.max(width, height) * 0.78);
  edge.addColorStop(0, `${COL.vignette}0)`);
  edge.addColorStop(1, `${COL.vignette}0.6)`);
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, width, height);
}

// ---------- far things ----------

function drawTreeline(ctx, view) {
  const points = [];
  for (let a = TREELINE.from; a <= TREELINE.to; a += TREELINE.step) {
    const height = 6 + flutter(a * 40) * 2.5 + flutter(a * 13 + 2) * 3;
    const p = ringPoint(view, a, TREELINE.radius, height);
    if (p) points.push(p);
  }
  if (points.length < 2) return;
  const base = horizonY(view) + 2;
  ctx.fillStyle = COL.treeline;
  ctx.beginPath();
  ctx.moveTo(points[0].x, base);
  for (const p of points) ctx.lineTo(p.x, p.y);
  ctx.lineTo(points[points.length - 1].x, base);
  ctx.closePath();
  ctx.fill();
}

function drawTemple(ctx, view, t) {
  const base = ringPoint(view, TEMPLE.angle, TEMPLE.radius, 0);
  if (!base) return;
  const s = base.scale;
  ctx.save();
  ctx.translate(base.x, base.y);
  ctx.scale(s, s); // metres from here
  ctx.fillStyle = COL.temple;
  ctx.fillRect(-3.5, -4, 7, 4); // the hall
  // the curved spire (shikhara)
  ctx.beginPath();
  ctx.moveTo(-2.4, -4);
  ctx.quadraticCurveTo(-2.2, -12, 0, -16);
  ctx.quadraticCurveTo(2.2, -12, 2.4, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-0.08, -18, 0.16, 2.2);
  // a small flag at the top, stirring in the wind
  ctx.beginPath();
  ctx.moveTo(0.08, -18);
  ctx.lineTo(1.6, -17.6 + Math.sin(t * 3) * 0.25);
  ctx.lineTo(0.08, -17.2);
  ctx.fill();
  // one lamp burning in the doorway
  ctx.globalAlpha = 0.7 + flutter(t * 6) * 0.3;
  ctx.fillStyle = COL.templeLamp;
  ctx.fillRect(-0.4, -2.2, 0.8, 1.6);
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** An old bare tree, grown once from its seed: branches as segments, and cloth strips hanging from some tips. */
function growTree(height, random) {
  const segments = [];
  const strips = [];
  const branch = (x, y, angle, length, width, depth) => {
    const x1 = x + Math.cos(angle) * length;
    const y1 = y + Math.sin(angle) * length;
    segments.push({ x0: x, y0: y, x1, y1, width });
    if (depth === 0) {
      if (random() < 0.15) strips.push({ x: x1, y: y1, length: 0.6 + random() * 0.8, phase: random() * 6 });
      return;
    }
    const count = depth > 3 ? 2 : 2 + Math.floor(random() * 2);
    for (let i = 0; i < count; i++) {
      const turn = (i / (count - 1) - 0.5) * (0.9 + random() * 0.5) + (random() - 0.5) * 0.3;
      branch(x1, y1, angle + turn, length * (0.62 + random() * 0.15), width * 0.62, depth - 1);
    }
  };
  branch(0, 0, -Math.PI / 2, height * 0.38, height * 0.06, 5);
  return { segments, strips };
}

function drawTree(ctx, view, tree, t) {
  const base = ringPoint(view, tree.angle, tree.radius, 0);
  if (!base) return;
  const s = base.scale;
  ctx.strokeStyle = COL.tree;
  ctx.lineCap = 'round';
  for (const seg of tree.segments) {
    ctx.lineWidth = Math.max(1, seg.width * s);
    ctx.beginPath();
    ctx.moveTo(base.x + seg.x0 * s, base.y + seg.y0 * s);
    ctx.lineTo(base.x + seg.x1 * s, base.y + seg.y1 * s);
    ctx.stroke();
  }
  // white cloth strips tied to the branches, moving in the wind
  ctx.strokeStyle = `${COL.cloth}0.45)`;
  ctx.lineWidth = Math.max(1.5, 0.22 * s);
  for (const strip of tree.strips) {
    const x = base.x + strip.x * s;
    const y = base.y + strip.y * s;
    const blow = Math.sin(t * 1.7 + strip.phase) * 0.35 + 0.25;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + blow * 0.3 * strip.length * s, y + strip.length * 0.5 * s, x + blow * strip.length * s, y + strip.length * s);
    ctx.stroke();
  }
}

function drawCrows(ctx, view, t) {
  const tree = TREES[1];
  for (let i = 0; i < 5; i++) {
    const a = t * (0.35 + i * 0.04) + i * 1.3;
    const x = Math.sin(tree.angle) * tree.radius + Math.cos(a) * (7 + i);
    const z = GROUND_CENTRE_Z + Math.cos(tree.angle) * tree.radius + Math.sin(a) * 6;
    const p = project(view, x, tree.height + 3 + Math.sin(a * 2) * 1.5 + i * 0.6, z);
    if (!p) continue;
    const span = 0.7 * p.scale;
    const flap = Math.sin(t * 9 + i * 2) * span * 0.5;
    ctx.strokeStyle = COL.crow;
    ctx.lineWidth = Math.max(1.2, 0.12 * p.scale);
    ctx.beginPath();
    ctx.moveTo(p.x - span, p.y - flap);
    ctx.lineTo(p.x, p.y);
    ctx.lineTo(p.x + span, p.y - flap);
    ctx.stroke();
  }
}

/** A low wall of old bricks, broken in places, round the far side of the ground. */
function buildWall(random) {
  const tops = [];
  for (let a = WALL.from; a < WALL.to; a += WALL.step) {
    const roll = random();
    tops.push(roll < 0.12 ? 0 : roll < 0.3 ? 0.4 + random() * 0.5 : 1.5 + random() * 0.4);
  }
  return tops;
}

function drawWall(ctx, view) {
  wallTops.forEach((height, i) => {
    if (height === 0) return; // a gap
    const a0 = WALL.from + i * WALL.step;
    const a1 = a0 + WALL.step;
    const corners = [ringPoint(view, a0, WALL.radius, 0), ringPoint(view, a1, WALL.radius, 0), ringPoint(view, a1, WALL.radius, height), ringPoint(view, a0, WALL.radius, height)];
    if (corners.some((p) => !p)) return;
    fillPolygon(ctx, corners, COL.wall);
    const lip = Math.max(1, (corners[0].y - corners[3].y) * 0.12);
    ctx.fillStyle = COL.wallTop;
    ctx.fillRect(corners[3].x, corners[3].y, corners[2].x - corners[3].x, lip);
  });
}

// ---------- the pyres ----------

function drawPyre(ctx, base, pyre, t, fire) {
  const s = base.scale;
  const tt = t + pyre.seed * 10;
  const strength = (0.85 + flutter(tt * 2.1) * 0.15) * fire;
  // its light on the ground around it, and up into the smoke
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(base.x, base.y);
  ctx.scale(1, 0.25);
  const ground = ctx.createRadialGradient(0, 0, 0, 0, 0, 10 * s);
  ground.addColorStop(0, `${COL.fireGlow}${0.32 * strength})`);
  ground.addColorStop(1, `${COL.fireGlow}0)`);
  ctx.fillStyle = ground;
  ctx.fillRect(-10 * s, -10 * s, 20 * s, 20 * s);
  ctx.restore();
  ctx.save();
  ctx.translate(base.x, base.y);
  ctx.scale(s * PYRE_SIZE, s * PYRE_SIZE); // metres (of a pyre drawn a little large, so it reads far away)
  drawSmoke(ctx, tt);
  ctx.globalCompositeOperation = 'lighter';
  const air = ctx.createRadialGradient(0, -2, 0, 0, -2, 5);
  air.addColorStop(0, `${COL.fireGlow}${0.22 * strength})`);
  air.addColorStop(1, `${COL.fireGlow}0)`);
  ctx.fillStyle = air;
  ctx.fillRect(-5, -7, 10, 10);
  ctx.globalCompositeOperation = 'source-over';
  // the stacked logs, lit from above
  for (let layer = 0; layer < 3; layer++) {
    const y = -0.28 * (layer + 1);
    ctx.fillStyle = layer === 2 ? COL.logsLit : COL.logs;
    ctx.fillRect(-1.25 + layer * 0.08, y, 2.5 - layer * 0.16, 0.26);
  }
  if (fire > 0) {
    drawFlames(ctx, tt, fire);
    drawEmbers(ctx, tt, s * PYRE_SIZE);
  }
  ctx.restore();
}

function drawFlames(ctx, t, fire) {
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const x = -1 + (i / 5) * 2;
    const height = (1.3 + (1 - Math.abs(x)) * 1.2 + flutter(t * 6 + i * 1.7) * 0.7) * fire;
    const lean = flutter(t * 4 + i * 2.3) * 0.25 + 0.12; // a little wind to the off side
    const flame = ctx.createLinearGradient(0, -0.8, 0, -0.8 - height);
    flame.addColorStop(0, `${COL.flameInner}0.85)`);
    flame.addColorStop(0.45, `${COL.flameOuter}0.7)`);
    flame.addColorStop(1, `${COL.flameOuter}0)`);
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(x - 0.38, -0.8);
    ctx.quadraticCurveTo(x - 0.3 + lean * 0.5, -0.8 - height * 0.6, x + lean, -0.8 - height);
    ctx.quadraticCurveTo(x + 0.3 + lean * 0.5, -0.8 - height * 0.6, x + 0.38, -0.8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawEmbers(ctx, t, scale) {
  const size = Math.max(1.2 / scale, 0.07);
  for (let i = 0; i < 9; i++) {
    const k = (t / 2.6 + i / 9) % 1; // each ember rises, drifts and fades, then starts again
    const x = Math.sin(i * 12.9) * 0.8 + Math.sin(t * 1.3 + i) * 0.6 * k + k * 1.2;
    ctx.fillStyle = `${COL.ember}${(1 - k) * 0.9})`;
    ctx.fillRect(x, -1.2 - k * 7, size, size);
  }
}

function drawSmoke(ctx, t) {
  for (let i = 0; i < 5; i++) {
    const k = (t / 7 + i / 5) % 1;
    const r = 1.2 + k * 4;
    const x = k * 6 + Math.sin(t * 0.7 + i) * 0.6;
    const y = -2.5 - k * 13;
    // soft-edged puffs: a hard circle reads as a bubble
    const puff = ctx.createRadialGradient(x, y, 0, x, y, r);
    puff.addColorStop(0, `${COL.smoke}${0.16 * Math.sin(k * Math.PI)})`);
    puff.addColorStop(1, `${COL.smoke}0)`);
    ctx.fillStyle = puff;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function drawFog(ctx, view, t) {
  const horizon = horizonY(view);
  for (let i = 0; i < 6; i++) {
    const span = view.width + 800;
    const speed = i % 2 ? 9 : -6;
    const x = ((((i * 337 + t * speed) % span) + span) % span) - 400;
    const y = horizon + view.height * (0.01 + (i % 3) * 0.035);
    const r = view.width * 0.28;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.1);
    const fog = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    fog.addColorStop(0, `${COL.fog}0.14)`);
    fog.addColorStop(1, `${COL.fog}0)`);
    ctx.fillStyle = fog;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
}

// ---------- helpers ----------

/** A smooth wobble in about -1..1, for fire, wind and flicker. */
function flutter(x) {
  return Math.sin(x) * 0.5 + Math.sin(x * 2.3 + 1.3) * 0.3 + Math.sin(x * 5.1 + 0.7) * 0.2;
}

/** A point on a ring round the ground centre; angle 0 = straight down the pitch, behind the bowler. */
export function ringPoint(view, angle, radius, height) {
  return project(view, Math.sin(angle) * radius, height, GROUND_CENTRE_Z + Math.cos(angle) * radius);
}

export function fillPolygon(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fill();
}

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
