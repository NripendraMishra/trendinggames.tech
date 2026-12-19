// Geometry questions about the yard: is this circle inside something, how high is the ground here, how far is the
// line clear. Answers only; nothing here moves anything.

const TOUCHING = 0.2; // metres: a point this near a surface lies on it

function toLocal(shape, x, z) {
  const dx = x - shape.x;
  const dz = z - shape.z;
  return { x: dx * shape.cos - dz * shape.sin, z: dx * shape.sin + dz * shape.cos };
}

const toWorldDirection = (shape, x, z) => ({ x: x * shape.cos + z * shape.sin, z: -x * shape.sin + z * shape.cos });

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

const rampHeightAt = (ramp, localZ) => ((clamp(localZ, ramp.halfZ) + ramp.halfZ) / (2 * ramp.halfZ)) * ramp.height;

function isOver(shape, x, z, reach) {
  const local = toLocal(shape, x, z);
  return Math.hypot(local.x - clamp(local.x, shape.halfX), local.z - clamp(local.z, shape.halfZ)) <= reach;
}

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

/** Every solid that blocks an upright cylinder standing at height y. stepUp: ledges this low are walked over. */
export function findBlockers(arena, { x, y, z, radius, height, stepUp }) {
  const overlaps = [];
  for (const solid of arena.solids) {
    if (y + stepUp >= solid.top || y + height <= solid.bottom) continue;
    const overlap = findOverlap(solid, x, z, radius);
    if (overlap) overlaps.push(overlap);
  }
  for (const ramp of arena.ramps) {
    if (rampHeightAt(ramp, toLocal(ramp, x, z).z) <= y + stepUp) continue; // low enough here to walk onto
    const overlap = findOverlap(ramp, x, z, radius);
    if (overlap) overlaps.push(overlap);
  }
  return overlaps;
}

/**
 * Height of the highest surface under a foot that is no higher than maxHeight (the yard's floor is 0).
 * reach: metres the foot may stand out over an edge.
 */
export function groundHeightAt(arena, x, z, reach, maxHeight) {
  let ground = 0;
  for (const solid of arena.solids) {
    if (solid.top <= maxHeight && solid.top > ground && isOver(solid, x, z, reach)) ground = solid.top;
  }
  for (const ramp of arena.ramps) {
    const height = rampHeightAt(ramp, toLocal(ramp, x, z).z);
    if (height <= maxHeight && height > ground && isOver(ramp, x, z, reach)) ground = height;
  }
  return ground;
}

/** Height of the lowest ceiling over a head at headHeight; Infinity under the open sky. */
export function ceilingHeightAt(arena, x, z, reach, headHeight) {
  let ceiling = Infinity;
  for (const solid of arena.solids) {
    if (solid.bottom >= headHeight && solid.bottom < ceiling && isOver(solid, x, z, reach)) ceiling = solid.bottom;
  }
  return ceiling;
}

/**
 * The share of a line where it first meets a convex shape, or 1 if it never does.
 * sides: for each side of the shape [distance outside it at the line's start, the same at its end].
 */
function shareToShape(sides) {
  let enter = 0;
  let leave = 1;
  for (const [start, end] of sides) {
    if (start > 0 && end > 0) return 1;
    if (start > 0) enter = Math.max(enter, start / (start - end));
    else if (end > 0) leave = Math.min(leave, start / (start - end));
  }
  return enter <= leave ? enter : 1;
}

const sidesOfSlab = (start, end, low, high) => [[low - start, low - end], [start - high, end - high]];

/** Share of the line from → to (0..1) that is clear of solids and ramps, each grown by margin on every side. */
export function clearShare(arena, from, to, margin) {
  const sidesOf = (shape, bottom, top) => {
    const start = toLocal(shape, from.x, from.z);
    const end = toLocal(shape, to.x, to.z);
    return [
      ...sidesOfSlab(start.x, end.x, -shape.halfX - margin, shape.halfX + margin),
      ...sidesOfSlab(start.z, end.z, -shape.halfZ - margin, shape.halfZ + margin),
      ...sidesOfSlab(from.y, to.y, bottom - margin, top + margin),
    ];
  };
  let clear = 1;
  for (const solid of arena.solids) clear = Math.min(clear, shareToShape(sidesOf(solid, solid.bottom, solid.top)));
  for (const ramp of arena.ramps) {
    const heightOver = (point) => point.y - margin - ((toLocal(ramp, point.x, point.z).z + ramp.halfZ) / (2 * ramp.halfZ)) * ramp.height;
    clear = Math.min(clear, shareToShape([...sidesOf(ramp, 0, ramp.height), [heightOver(from), heightOver(to)]]));
  }
  return clear;
}

/** The side of a solid nearest to a point: { distance, x, y, z, normal, radius }, see findSurface. */
function sideOfSolid(solid, { x, y, z }, radius) {
  const halves = [solid.halfX, (solid.top - solid.bottom) / 2, solid.halfZ];
  const middle = (solid.top + solid.bottom) / 2;
  const local = toLocal(solid, x, z);
  const place = [local.x, y - middle, local.z];
  const outside = place.map((value, axis) => Math.abs(value) - halves[axis]);
  const distance = Math.max(...outside);
  const facing = outside.indexOf(distance);
  const side = Math.sign(place[facing]) || 1;
  const room = Math.min(radius, ...halves.filter((_, axis) => axis !== facing));
  const on = place.map((value, axis) => (axis === facing ? side * halves[axis] : clamp(value, halves[axis] - room)));
  const normal = [0, 1, 2].map((axis) => (axis === facing ? side : 0));
  const spot = toWorldDirection(solid, on[0], on[2]);
  return { distance, x: solid.x + spot.x, y: middle + on[1], z: solid.z + spot.z, normal: { ...toWorldDirection(solid, normal[0], normal[2]), y: normal[1] }, radius: room };
}

/** The same for a ramp's slope; its low sides count too, but without a normal: too small for a stain. */
function slopeOfRamp(ramp, { x, y, z }, radius) {
  const local = toLocal(ramp, x, z);
  const length = Math.hypot(2 * ramp.halfZ, ramp.height);
  const up = (2 * ramp.halfZ) / length;
  const over = (y - rampHeightAt(ramp, local.z)) * up;
  const beside = Math.max(Math.abs(local.x) - ramp.halfX, Math.abs(local.z) - ramp.halfZ);
  if (beside > over) return { distance: beside, normal: null };
  const spotZ = clamp(local.z, ramp.halfZ - radius);
  const spot = toWorldDirection(ramp, clamp(local.x, ramp.halfX - radius), spotZ);
  return { distance: over, x: ramp.x + spot.x, y: rampHeightAt(ramp, spotZ), z: ramp.z + spot.z, normal: { ...toWorldDirection(ramp, 0, -ramp.height / length), y: up }, radius };
}

/**
 * The surface a ball of paint has burst on: { x, y, z, normal, radius } for a round stain that does not stand out over
 * an edge (moved inwards, or smaller), or null if there is none near the point.
 */
export function findSurface(arena, point, radius) {
  const surfaces = [
    { distance: point.y, x: point.x, y: 0, z: point.z, normal: { x: 0, y: 1, z: 0 }, radius }, // the yard's floor
    ...arena.solids.map((solid) => sideOfSolid(solid, point, radius)),
    ...arena.ramps.map((ramp) => slopeOfRamp(ramp, point, radius)),
  ];
  const { distance, ...surface } = surfaces.reduce((a, b) => (Math.abs(b.distance) < Math.abs(a.distance) ? b : a));
  return Math.abs(distance) < TOUCHING && surface.normal ? surface : null;
}
