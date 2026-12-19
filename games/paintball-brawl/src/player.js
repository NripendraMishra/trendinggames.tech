// How a player runs and jumps. Plain numbers, no drawing: the bots and later the online server use the same rules.
import { ceilingHeightAt, findBlockers, groundHeightAt } from './collisions.js';

export const PLAYER = { radius: 0.42, height: 1.75, speed: 7.5, jumpHeight: 2.2, stepUp: 0.35 }; // metres, m/s
const GROUND_GRIP = 14; // per second: how fast the running speed follows the keys
const AIR_GRIP = 4;
const BACKWARD = 0.8; // share of the speed while running backwards
const GRAVITY = 24; // m/s²: more than real, so a jump feels quick
const FASTEST_FALL = 25; // m/s
const FOOT = 0.3; // metres the feet may stand out over an edge; less than the radius, or the body would stick in it
const DOWNHILL = 0.3; // metres: feet stay on a ramp that falls away under them
const COYOTE = 0.1; // seconds after an edge in which a jump still counts
const EARLY_JUMP = 0.12; // seconds before landing in which one is remembered
const JUMP_SPEED = Math.sqrt(2 * GRAVITY * PLAYER.jumpHeight);

export function createPlayer({ x, z, yaw }) {
  return {
    x, y: 0, z, vx: 0, vy: 0, vz: 0,
    yaw, pitch: 0, // where the player looks; pitch: radians up
    isGrounded: true,
    airTime: 0, // seconds since the feet last stood on something
    jumpWish: 0, // seconds that a pressed jump is still remembered
    landing: 0, // m/s of a landing in this very step, else 0
  };
}

function run(player, { ahead, aside }, dt) {
  const push = Math.max(1, Math.hypot(ahead, aside));
  const speed = PLAYER.speed * (ahead < 0 ? BACKWARD : 1) / push;
  const sin = Math.sin(player.yaw);
  const cos = Math.cos(player.yaw);
  const share = 1 - Math.exp(-(player.isGrounded ? GROUND_GRIP : AIR_GRIP) * dt);
  player.vx += ((sin * ahead - cos * aside) * speed - player.vx) * share;
  player.vz += ((cos * ahead + sin * aside) * speed - player.vz) * share;
}

function jump(player, isJumping, dt) {
  player.jumpWish = isJumping ? EARLY_JUMP : Math.max(0, player.jumpWish - dt);
  if (player.jumpWish === 0 || player.airTime > COYOTE) return;
  player.vy = JUMP_SPEED;
  player.isGrounded = false;
  player.airTime = Infinity; // no second jump in the air
  player.jumpWish = 0;
}

/** Out of every wall, and no faster into it: the player slides along. */
export function leaveWalls(player, arena) {
  for (let round = 0; round < 3; round++) { // a corner pushes from two sides
    const blockers = findBlockers(arena, { ...PLAYER, x: player.x, y: player.y, z: player.z });
    if (blockers.length === 0) return;
    const deepest = blockers.reduce((a, b) => (b.depth > a.depth ? b : a));
    player.x += deepest.x * (deepest.depth + 1e-4);
    player.z += deepest.z * (deepest.depth + 1e-4);
    const into = player.vx * deepest.x + player.vz * deepest.z;
    if (into < 0) {
      player.vx -= deepest.x * into;
      player.vz -= deepest.z * into;
    }
  }
}

function moveUpright(player, arena, dt) {
  const wasGrounded = player.isGrounded;
  const highest = player.y + PLAYER.stepUp;
  player.vy = Math.max(-FASTEST_FALL, player.vy - GRAVITY * dt);
  const ceiling = ceilingHeightAt(arena, player.x, player.z, PLAYER.radius, player.y + PLAYER.height);
  player.y += player.vy * dt;
  if (player.y + PLAYER.height > ceiling) {
    player.y = ceiling - PLAYER.height;
    player.vy = Math.min(0, player.vy);
  }
  const ground = groundHeightAt(arena, player.x, player.z, FOOT, highest);
  const isOnGround = player.vy <= 0 && player.y <= ground + (wasGrounded ? DOWNHILL : 0);
  player.landing = isOnGround && !wasGrounded ? -player.vy : 0;
  player.isGrounded = isOnGround;
  if (isOnGround) {
    player.y = ground;
    player.vy = 0;
    player.airTime = 0;
  } else {
    player.airTime += dt;
  }
}

/**
 * One step on. controls: { ahead, aside: -1..1 (aside: + = right), yaw, pitch: where to look,
 * isJumping: true in the step the jump was pressed }.
 */
export function stepPlayer(player, controls, arena, dt) {
  player.yaw = controls.yaw;
  player.pitch = controls.pitch;
  run(player, controls, dt);
  jump(player, controls.isJumping, dt);
  player.x += player.vx * dt;
  player.z += player.vz * dt;
  moveUpright(player, arena, dt);
  leaveWalls(player, arena); // last: a fall past an edge brings the body beside a wall
}
