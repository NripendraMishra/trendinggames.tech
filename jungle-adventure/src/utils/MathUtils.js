export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const randomRange = (min, max) => Math.random() * (max - min) + min;
export const randomIntRange = (min, max) => Math.floor(randomRange(min, max + 1));
export const euclideanMod = (a, b) => ((a % b) + b) % b;

export function vec2Distance(ax, az, bx, bz) {
  const dx = ax - bx, dz = az - bz;
  return Math.sqrt(dx * dx + dz * dz);
}

export function vec3Distance(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/** Angle (radians) on XZ plane from 'from' toward 'to' */
export function flatAngleTo(from, to) {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

/** Returns a random unit-length direction on the XZ plane */
export function randomDir2D() {
  const a = Math.random() * Math.PI * 2;
  return { x: Math.sin(a), z: Math.cos(a) };
}
