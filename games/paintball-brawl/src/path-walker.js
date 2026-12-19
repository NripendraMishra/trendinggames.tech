// Follows a path of the nav map: which way to run now, and when to jump. One per bot.
import { clearShare, groundHeightAt } from './collisions.js';
import { PLAYER } from './player.js';

const ARRIVED = 0.6; // metres
const CUT_AHEAD = 10; // spots looked ahead for a straight way
const EDGE_AHEAD = 0.5; // metres before the feet: no floor there means jump now
const WAIST = 0.8; // metres: a line this high with a body's margin meets everything that stops a walker
const STUCK = { time: 0.8, metres: 0.6 };

const flatDistance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createPathWalker(navMap, arena) {
  let path = [];
  let watch = { time: 0, x: 0, z: 0 };

  const isArrived = (player, spot) => flatDistance(player, spot) < ARRIVED && Math.abs(spot.y - player.y) < 1.2 && (player.isGrounded || !spot.isJump);

  /** Cuts corners: drops the spots before the furthest one that a straight walk reaches. */
  function straighten(player) {
    if (!player.isGrounded) return;
    const isLevel = (spot) => !spot.isJump && Math.abs(spot.y - player.y) < 0.01;
    let furthest = 0;
    for (let i = 0; i < Math.min(CUT_AHEAD, path.length) && isLevel(path[i]); i++) furthest = i;
    for (; furthest > 0; furthest -= 2) {
      const from = { x: player.x, y: player.y + WAIST, z: player.z };
      if (clearShare(arena, from, { ...path[furthest], y: from.y }, PLAYER.radius + 0.04) === 1) break;
    }
    if (furthest > 0) path = path.slice(furthest);
  }

  /** True once in a while when the player wanted to walk but got nowhere. */
  function isStuck(player, dt) {
    watch.time += dt;
    if (watch.time < STUCK.time) return false;
    const hasMoved = flatDistance(player, watch) > STUCK.metres;
    watch = { time: 0, x: player.x, z: player.z };
    return !hasMoved;
  }

  return {
    get isDone() { return path.length === 0; },
    /** Finds the way to a place; false if there is none. */
    goTo(player, place) {
      path = navMap.findPath(player, place);
      watch = { time: 0, x: player.x, z: player.z };
      return path.length > 0;
    },
    stop() { path = []; },
    /** Now and then, not every step: shortens the way. */
    straighten,
    /** { x, z, isJumping }: the direction to run in, of length 1 or 0. */
    step(player, dt) {
      while (path.length > 0 && isArrived(player, path[0])) path.shift();
      if (path.length === 0) return { x: 0, z: 0, isJumping: false };
      const distance = flatDistance(player, path[0]) || 1;
      const x = (path[0].x - player.x) / distance;
      const z = (path[0].z - player.z) / distance;
      const isAtEdge = groundHeightAt(arena, player.x + x * EDGE_AHEAD, player.z + z * EDGE_AHEAD, 0, player.y + PLAYER.stepUp) < player.y - 1;
      let isJumping = path[0].isJump && player.isGrounded && isAtEdge;
      if (isStuck(player, dt)) {
        const goal = path[path.length - 1];
        path = navMap.findPath(player, goal);
        isJumping = true; // over whatever it is
      }
      return { x, z, isJumping };
    },
  };
}
