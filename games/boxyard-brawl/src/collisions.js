// Geometry questions about the yard: is this circle inside something, how high is the ground here, how far can
// the camera see. Answers only; nothing here moves anything.

function toLocal(shape, x, z) {
  const dx = x - shape.x;
  const dz = z - shape.z;
  return { x: dx * shape.cos - dz * shape.sin, z: dx * shape.sin + dz * shape.cos };
}

const toWorldDirection = (shape, x, z) => ({ x: x * shape.cos + z * shape.sin, z: -x * shape.sin + z * shape.cos });

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

const rampHeightAt = (ramp, localZ) => ((clamp(localZ, ramp.halfZ) + ramp.halfZ) / (2 * ramp.halfZ)) * ramp.height;

/** How to leave a shape: { x, z, depth } with (x, z) the way out, or null when the circle is clear of it. */
function findOverlap(shape, x, z, radius) {
  const local = toLocal(shape, x, z);
  const gapX = local.x - clamp(local.x, shape.halfX);
  const gapZ = local.z - clamp(local.z, shape.halfZ);
  const distance = Math.hypot(gapX, gapZ);
  if (distance >= radius) return null;
  if (distance > 0) return { ...toWorldDirection(shape, gapX / distance, gapZ / distance), depth: radius - distance };
  // the centre itself is inside: leave by the nearest side
  const insideX = shape.halfX - Math.abs(local.x);
  const insideZ = shape.halfZ - Math.abs(local.z);
  return insideX < insideZ
    ? { ...toWorldDirection(shape, Math.sign(local.x) || 1, 0), depth: insideX + radius }
    : { ...toWorldDirection(shape, 0, Math.sign(local.z) || 1), depth: insideZ + radius };
}

/** Every solid that blocks an upright cylinder standing at height y. stepUp: ledges this low are driven over. */
export function findBlockers(arena, { x, y, z, radius, height, stepUp }) {
  const overlaps = [];
  for (const solid of arena.solids) {
    if (y + stepUp >= solid.top || y + height <= solid.bottom) continue;
    const overlap = findOverlap(solid, x, z, radius);
    if (overlap) overlaps.push(overlap);
  }
  for (const ramp of arena.ramps) {
    if (rampHeightAt(ramp, toLocal(ramp, x, z).z) <= y + stepUp) continue; // low enough here to drive onto
    const overlap = findOverlap(ramp, x, z, radius);
    if (overlap) overlaps.push(overlap);
  }
  return overlaps;
}

/** Height of the highest surface under a point that is no higher than maxHeight (the yard's floor is 0). */
export function groundHeightAt(arena, x, z, maxHeight) {
  let ground = 0;
  for (const solid of arena.solids) {
    if (solid.top > maxHeight || solid.top <= ground) continue;
    const local = toLocal(solid, x, z);
    if (Math.abs(local.x) <= solid.halfX && Math.abs(local.z) <= solid.halfZ) ground = solid.top;
  }
  for (const ramp of arena.ramps) {
    const local = toLocal(ramp, x, z);
    if (Math.abs(local.x) > ramp.halfX || Math.abs(local.z) > ramp.halfZ) continue;
    const height = rampHeightAt(ramp, local.z);
    if (height <= maxHeight && height > ground) ground = height;
  }
  return ground;
}

/** Share of the line from → to (0..1) that is clear of solids, each grown by margin on every side. */
export function clearShare(arena, from, to, margin) {
  let clear = 1;
  for (const solid of arena.solids) {
    const start = toLocal(solid, from.x, from.z);
    const end = toLocal(solid, to.x, to.z);
    const slabs = [
      [start.x, end.x, -solid.halfX, solid.halfX],
      [from.y, to.y, solid.bottom, solid.top],
      [start.z, end.z, -solid.halfZ, solid.halfZ],
    ];
    let enter = 0;
    let leave = 1;
    for (const [a, b, low, high] of slabs) {
      const span = b - a;
      if (Math.abs(span) < 1e-9) {
        if (a < low - margin || a > high + margin) leave = -1;
        continue;
      }
      const t1 = (low - margin - a) / span;
      const t2 = (high + margin - a) / span;
      enter = Math.max(enter, Math.min(t1, t2));
      leave = Math.min(leave, Math.max(t1, t2));
    }
    if (enter <= leave) clear = Math.min(clear, enter);
  }
  return clear;
}
