// Where the camera sits over the player's right shoulder. Numbers only, so the headless check can prove that it never
// ends up in a wall. From the camera study: near eye level, aimed past the player, a touch of lag, a wider view at
// speed, a long lens for the zoom. The turning itself has no lag: the mouse is the player's aim, and a late aim misses.
import { PLAYER } from './player.js';
import { clearShare } from './collisions.js';

const VIEW = { distance: 3.9, shoulder: 0.75, eyes: 1.6, fov: 58, fovRunning: 63 }; // metres; vertical degrees
const ZOOM = { distance: 2.8, shoulder: 0.95, fov: 34 }; // 1.8 times as large; further aside, or the own back fills the view
const RATE = { pullBack: 5, running: 5, zoom: 14, height: 14 }; // per second
const HEIGHT_LAG = 0.5; // metres at most: steps and landings are smoothed out
const MARGIN = 0.22; // metres kept from walls, so none is cut open by the near plane
const DIP = { perSpeed: 0.02, most: 0.22, fade: 9 }; // metres per m/s of a landing

const approach = (rate, dt) => 1 - Math.exp(-rate * dt);
const blend = (from, to, share) => from + (to - from) * share;
const halfHeight = (fov) => Math.tan((fov * Math.PI) / 360); // of the picture, one metre away
const pointAlong = (from, direction, metres) => ({
  x: from.x + direction.x * metres, y: from.y + direction.y * metres, z: from.z + direction.z * metres,
});

export function createShoulderCamera(player) {
  return { height: player.y, distance: VIEW.distance, running: 0, zoom: 0, dip: 0 };
}

/** A landing at this speed: the view sinks for a moment. */
export function dipCamera(camera, speed) {
  camera.dip = Math.min(DIP.most, speed * DIP.perSpeed);
}

/** Metres free from a point on, up to most. */
function roomAlong(arena, from, direction, most) {
  let room = most * clearShare(arena, from, pointAlong(from, direction, most), MARGIN);
  if (direction.y < 0) room = Math.min(room, (from.y - MARGIN) / -direction.y); // the yard's floor is no solid
  return Math.max(0, room);
}

/**
 * Moves the camera one frame on and returns { position, target, fov, room, magnification }.
 * room: metres from the shoulder; magnification: how many times larger the zoom shows things, 1 without it.
 */
export function stepShoulderCamera(camera, player, arena, isZooming, dt) {
  camera.height += (player.y - camera.height) * approach(RATE.height, dt);
  camera.height = Math.max(player.y - HEIGHT_LAG, Math.min(player.y + HEIGHT_LAG, camera.height));
  camera.dip *= Math.exp(-DIP.fade * dt);
  camera.zoom += ((isZooming ? 1 : 0) - camera.zoom) * approach(RATE.zoom, dt);

  const { yaw, pitch } = player;
  const right = { x: -Math.cos(yaw), y: 0, z: Math.sin(yaw) };
  const look = { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
  const back = { x: -look.x, y: -look.y, z: -look.z };
  const head = { x: player.x, y: camera.height + VIEW.eyes - camera.dip, z: player.z };
  const shoulder = pointAlong(head, right, roomAlong(arena, head, right, blend(VIEW.shoulder, ZOOM.shoulder, camera.zoom)));

  const room = roomAlong(arena, shoulder, back, blend(VIEW.distance, ZOOM.distance, camera.zoom));
  // in at once, or a wall would hide the player; out again softly
  camera.distance = Math.min(room, camera.distance + (room - camera.distance) * approach(RATE.pullBack, dt));

  const speedShare = Math.min(1, Math.hypot(player.vx, player.vz) / PLAYER.speed);
  camera.running += (speedShare - camera.running) * approach(RATE.running, dt);
  const fov = blend(blend(VIEW.fov, VIEW.fovRunning, camera.running), ZOOM.fov, camera.zoom);
  const magnification = halfHeight(VIEW.fov) / halfHeight(blend(VIEW.fov, ZOOM.fov, camera.zoom));

  const position = pointAlong(shoulder, back, camera.distance);
  return { position, target: pointAlong(position, look, 10), fov, room: camera.distance, magnification };
}
