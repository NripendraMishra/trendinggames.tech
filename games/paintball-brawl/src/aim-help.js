// Help for a thumb on glass, which aims far less finely than a mouse: near a rival the look turns slower, while firing
// it is drawn softly to that rival, and the paint flies at the body, ahead of one that runs. Only for rivals in plain
// sight. Numbers only; the server sees nothing but an ordinary look and aim.
import { clearShare } from './collisions.js';
import { GUN, lookDirection } from './paint-gun.js';
import { PLAYER } from './player.js';

export const HELP = { cone: 0.06, range: 45, pace: 0.55 }; // radians beside the body, metres, share of the turning speed
const PULL = { rate: 5, fastest: 0.9 }; // per second; radians per second: a swipe is always stronger
const CHEST = 1.05; // metres

const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const limit = (value, most) => Math.max(-most, Math.min(most, value));
const chestOf = ({ x, y, z }) => ({ x, y: y + CHEST, z });

/** How far the look is off a point: { yaw, pitch, angle } in radians. */
function offsetTo(point, from, look) {
  const way = { x: point.x - from.x, y: point.y - from.y, z: point.z - from.z };
  const yaw = wrapAngle(Math.atan2(way.x, way.z) - look.yaw);
  const pitch = Math.atan2(way.y, Math.hypot(way.x, way.z)) - look.pitch;
  return { yaw, pitch, angle: Math.hypot(yaw * Math.cos(look.pitch), pitch) };
}

/** The rival next to the crosshair as { yaw, pitch, aim }: the turn that is missing, and where to shoot; else null. */
export function findAimHelp(arena, players, shooter, cameraPosition, look) {
  const direction = lookDirection(look);
  const chest = chestOf(shooter);
  let best = null;
  for (const rival of players) {
    if (rival.paint.team === shooter.paint.team || rival.safe > 0) continue;
    const target = chestOf(rival);
    const way = { x: target.x - chest.x, y: target.y - chest.y, z: target.z - chest.z };
    const distance = Math.hypot(way.x, way.y, way.z);
    const isAhead = way.x * direction.x + way.y * direction.y + way.z * direction.z > 0; // not between camera and shooter
    if (!isAhead || distance > HELP.range) continue;
    const offset = offsetTo(target, cameraPosition, look);
    if (offset.angle > HELP.cone + PLAYER.radius / distance || offset.angle >= (best?.angle ?? Infinity)) continue;
    if (clearShare(arena, cameraPosition, target, 0) < 1 || clearShare(arena, chest, target, 0) < 1) continue;
    const flight = distance / GUN.speed;
    best = { ...offset, aim: { x: target.x + rival.vx * flight, y: target.y, z: target.z + rival.vz * flight } };
  }
  return best;
}

/** The look one step later, drawn towards the rival. */
export function pullLook(look, help, dt) {
  const share = 1 - Math.exp(-PULL.rate * dt);
  const most = PULL.fastest * dt;
  return { yaw: look.yaw + limit(help.yaw * share, most), pitch: look.pitch + limit(help.pitch * share, most) };
}
