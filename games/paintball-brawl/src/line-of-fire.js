// What a straight line meets first: the yard or a body. For the flying paint, the aim and later the bots' eyes.
import { clearShare } from './collisions.js';
import { PLAYER } from './player.js';

/** Share of the line from → to (0..1) up to a standing body, or 1 if it misses. */
function shareToBody(body, from, to, margin) {
  const radius = PLAYER.radius + margin;
  const along = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  const offset = { x: from.x - body.x, z: from.z - body.z };
  let enter = 0;
  let leave = 1;
  const keep = (a, b) => { enter = Math.max(enter, Math.min(a, b)); leave = Math.min(leave, Math.max(a, b)); };

  const a = along.x ** 2 + along.z ** 2;
  const c = offset.x ** 2 + offset.z ** 2 - radius ** 2;
  if (a > 1e-9) { // the circle seen from above
    const b = offset.x * along.x + offset.z * along.z;
    const inside = b * b - a * c;
    if (inside < 0) return 1;
    keep((-b - Math.sqrt(inside)) / a, (-b + Math.sqrt(inside)) / a);
  } else if (c > 0) return 1;

  const low = body.y - margin - from.y;
  const high = body.y + PLAYER.height + margin - from.y;
  if (Math.abs(along.y) > 1e-9) keep(low / along.y, high / along.y);
  else if (low > 0 || high < 0) return 1;
  return enter <= leave ? enter : 1;
}

/** { share, body }: how far the line gets, and the body it meets there, or null for the yard or nothing at all. */
export function findContact(arena, bodies, from, to, margin) {
  let share = clearShare(arena, from, to, margin);
  if (to.y < margin) share = Math.min(share, Math.max(0, (from.y - margin) / (from.y - to.y))); // the yard's floor
  let hit = null;
  for (const body of bodies) {
    const bodyShare = shareToBody(body, from, to, margin);
    if (bodyShare >= share) continue;
    share = bodyShare;
    hit = body;
  }
  return { share, body: hit };
}

export const pointOnLine = (from, to, share) => ({
  x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, z: from.z + (to.z - from.z) * share,
});
