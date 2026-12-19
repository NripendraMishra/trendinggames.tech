// The paint gun: how fast it fires, where a ball of paint starts and how it flies.
import { findContact, pointOnLine } from './line-of-fire.js';

export const GUN = { interval: 0.2, damage: 10, speed: 55, range: 70 }; // seconds, share of a body, m/s, metres
// Where the paint leaves the body. Still inside the player's own radius, so it never starts behind a wall.
const MUZZLE = { height: 1.2, aside: 0.15, ahead: 0.3 };
const BALL_MARGIN = 0.07; // metres: half a ball, and a little help for the shooter

/** Where somebody looks, as a direction of length 1. */
export const lookDirection = ({ yaw, pitch }) => ({ x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) });

function muzzleOf({ x, y, z, yaw }) {
  const { height, aside, ahead } = MUZZLE;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return { x: x - cos * aside + sin * ahead, y: y + height, z: z + sin * aside + cos * ahead };
}

/** From the gun to the aim; a point beside or behind the gun (a wall at the nose) is no aim: then straight ahead. */
function directionTo(aim, muzzle, shooter) {
  const look = lookDirection(shooter);
  const way = { x: aim.x - muzzle.x, y: aim.y - muzzle.y, z: aim.z - muzzle.z };
  const length = Math.hypot(way.x, way.y, way.z);
  if (way.x * look.x + way.y * look.y + way.z * look.z <= length * 0.7) return look;
  return { x: way.x / length, y: way.y / length, z: way.z / length };
}

/** A new ball of paint on its way to a point. */
export function shootBall(shooter, aim) {
  const muzzle = muzzleOf(shooter);
  return { ...muzzle, direction: directionTo(aim, muzzle, shooter), colour: shooter.paint.team, flown: 0 };
}

/**
 * Moves a ball one step on. It flies straight, and through its own colour.
 * Returns null while it flies, else { x, y, z, body }: where it burst and on whom (null: not on a player).
 */
export function flyBall(ball, arena, players, dt) {
  const { x, y, z, direction } = ball;
  const length = GUN.speed * dt;
  const to = { x: x + direction.x * length, y: y + direction.y * length, z: z + direction.z * length };
  const rivals = players.filter(({ paint }) => paint.team !== ball.colour);
  const { share, body } = findContact(arena, rivals, ball, to, BALL_MARGIN);
  Object.assign(ball, pointOnLine({ x, y, z }, to, share));
  ball.flown += length * share;
  return share < 1 || ball.flown >= GUN.range ? { x: ball.x, y: ball.y, z: ball.z, body } : null;
}

/** The point under the crosshair: what the line from the camera meets beyond the shooter. look: { yaw, pitch }. */
export function findAim(arena, players, shooter, cameraPosition, look) {
  const direction = lookDirection(look);
  const { x, y, z } = cameraPosition;
  const past = Math.max(0, (shooter.x - x) * direction.x + (shooter.y + MUZZLE.height - y) * direction.y + (shooter.z - z) * direction.z);
  const ahead = (metres) => ({ x: x + direction.x * metres, y: y + direction.y * metres, z: z + direction.z * metres });
  const from = ahead(past);
  const to = ahead(past + GUN.range);
  const rivals = players.filter(({ paint }) => paint.team !== shooter.paint.team);
  return pointOnLine(from, to, findContact(arena, rivals, from, to, 0).share);
}
