// npm run check-walk: proves the yard, the player and the camera without a browser.
//   1. every free spot on the ground can be reached and the start spots are clear
//   2. running speed, jump, the ramp and the crates onto the roofs, the tunnel and its ceiling work
//   3. crates and barriers hide a player; all one-level roofs hang together by jumps, each made in both directions
//   4. players running at random never leave the yard, end up in a wall or get stuck, and the camera stays clear
import { BARRIER, CONTAINER, CRATE, YARD_HALF, createArena } from '../src/arena.js';
import { clearShare, findBlockers } from '../src/collisions.js';
import { PLAYER, createPlayer, stepPlayer } from '../src/player.js';
import { createShoulderCamera, stepShoulderCamera } from '../src/shoulder-camera.js';
import { finish, report } from './report.js';

const DT = 1 / 60;
const CELL = 0.5; // metres
const arena = createArena();
const STILL = { ahead: 0, aside: 0, isJumping: false, pitch: 0 };

const blockersAt = (x, y, z, radius) => findBlockers(arena, { ...PLAYER, x, y, z, radius });
const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

function random(seed) { // the same run every time
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function checkReach() {
  const size = (YARD_HALF * 2) / CELL;
  const free = new Set();
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      if (blockersAt((i + 0.5) * CELL - YARD_HALF, 0, (j + 0.5) * CELL - YARD_HALF, PLAYER.radius).length === 0) free.add(i * size + j);
    }
  }
  const queue = [(size / 2) * size + size / 2];
  const reached = new Set(queue);
  while (queue.length) {
    const cell = queue.pop();
    for (const step of [1, -1, size, -size]) {
      const next = cell + step;
      if (!free.has(next) || reached.has(next)) continue;
      reached.add(next);
      queue.push(next);
    }
  }
  report('every free spot is reachable', reached.size === free.size, `${reached.size} of ${free.size} cells`);
  const blocked = arena.starts.filter(({ x, z }) => blockersAt(x, 0, z, 1).length > 0);
  report('start spots are clear', blocked.length === 0 && arena.starts.length >= 10, `${arena.starts.length} starts, ${blocked.length} blocked`);
}

/** Runs to each spot in turn; a spot with isJump is jumped at from where the player then stands. */
function follow(start, spots) {
  const player = createPlayer({ ...start, yaw: 0 });
  for (const spot of spots) {
    for (let step = 0; step < 240 && Math.hypot(spot.x - player.x, spot.z - player.z) > 0.25; step++) {
      stepPlayer(player, { ...STILL, ahead: 1, yaw: yawTo(player, spot), isJumping: step === 0 && Boolean(spot.isJump) }, arena, DT);
    }
    for (let step = 0; step < 30; step++) stepPlayer(player, { ...STILL, yaw: player.yaw }, arena, DT);
  }
  return player;
}

function checkMoves() {
  const runner = createPlayer({ x: 46, z: 20, yaw: Math.PI }); // along the wall
  for (let i = 0; i < 60; i++) stepPlayer(runner, { ...STILL, ahead: 1, yaw: Math.PI }, arena, DT);
  const speed = Math.hypot(runner.vx, runner.vz);
  report('running speed', Math.abs(speed - PLAYER.speed) < 0.1, `${speed.toFixed(2)} m/s`);

  const jumper = createPlayer({ x: 0, z: 0, yaw: 0 });
  let highest = 0;
  for (let i = 0; i < 90; i++) {
    stepPlayer(jumper, { ...STILL, yaw: 0, isJumping: i === 0 || i === 20 }, arena, DT); // the second press is in the air
    highest = Math.max(highest, jumper.y);
  }
  report('one jump clears a crate, and there is no second in the air', highest > CRATE + 0.15 && highest < PLAYER.jumpHeight + 0.1 && jumper.isGrounded, `${highest.toFixed(2)} m`);

  const onRoof = follow({ x: 20, z: 9 }, [{ x: 13, z: 9 }, { x: 4, z: 9 }]);
  report('the ramp leads onto a roof', Math.abs(onRoof.y - CONTAINER.height) < 0.01, `y ${onRoof.y.toFixed(2)}`);

  const climber = follow({ x: 8, z: 15 }, [{ x: 8, z: 16.8 }, { x: 8, z: 18.6, isJump: true }, { x: 8, z: 20.5, isJump: true }, { x: 5, z: 21.5 }]);
  report('crates lead onto the tunnel', Math.abs(climber.y - CONTAINER.height) < 0.01, `y ${climber.y.toFixed(2)}`);

  const inTunnel = follow({ x: 5, z: 13 }, [{ x: 5, z: 20.8 }]);
  let headTop = 0;
  for (let i = 0; i < 60; i++) {
    stepPlayer(inTunnel, { ...STILL, yaw: 0, isJumping: i === 0 }, arena, DT);
    headTop = Math.max(headTop, inTunnel.y + PLAYER.height);
  }
  report('the tunnel can be entered and keeps its ceiling', inTunnel.y === 0 && Math.hypot(inTunnel.x - 5, inTunnel.z - 20.8) < 1 && headTop <= CONTAINER.height - CONTAINER.wall + 1e-6, `head at most ${headTop.toFixed(2)} m`);
}

/** Spots a body's width inside the edge of a container's roof. */
function roofSpots({ x, z, yaw }) {
  const spots = [];
  for (let along = -5.5; along <= 5.5; along += 0.5) {
    for (let across = -1.5; across <= 1.5; across += 0.5) {
      spots.push({ x: x + Math.cos(yaw) * along + Math.sin(yaw) * across, z: z - Math.sin(yaw) * along + Math.cos(yaw) * across });
    }
  }
  return spots;
}

function shortestJump(from, to) {
  let best = { length: Infinity };
  for (const start of roofSpots(from)) {
    for (const end of roofSpots(to)) {
      const length = Math.hypot(end.x - start.x, end.z - start.z);
      if (length < best.length) best = { start, end, length };
    }
  }
  return best;
}

/** A short run-up, a jump at the edge, and true when the player then stands on the other roof. */
function canJump({ start, end, length }) {
  const back = 2 / length;
  const player = createPlayer({ x: start.x - (end.x - start.x) * back, z: start.z - (end.z - start.z) * back, yaw: 0 });
  player.y = CONTAINER.height;
  const yaw = yawTo(start, end);
  for (let step = 0; step < 120 && Math.hypot(player.x - start.x, player.z - start.z) < length + 2.1; step++) {
    const isOver = Math.hypot(player.x - end.x, player.z - end.z) < 0.5;
    if (isOver) break;
    const isAtEdge = Math.hypot(player.x - end.x, player.z - end.z) < length;
    stepPlayer(player, { ...STILL, ahead: 1, yaw, isJumping: isAtEdge }, arena, DT);
  }
  for (let step = 0; step < 60; step++) stepPlayer(player, { ...STILL, yaw }, arena, DT);
  return Math.abs(player.y - CONTAINER.height) < 0.01 && Math.hypot(player.x - end.x, player.z - end.z) < 2;
}

function checkRoofs() {
  report('crates and barriers hide a player', Math.min(CRATE, BARRIER.height) > PLAYER.height && PLAYER.jumpHeight > CRATE + 0.15, `${CRATE} and ${BARRIER.height} m`);
  const roofs = arena.containers.filter(({ levels }) => levels === 1);
  const reached = new Set([0]);
  const queue = [0];
  let jumps = 0;
  let missed = 0;
  while (queue.length) {
    const from = queue.pop();
    roofs.forEach((roof, to) => {
      if (to === from) return;
      const way = shortestJump(roofs[from], roof);
      if (way.length > 5.5) return; // the gap and half a metre on each side
      jumps++;
      if (!canJump(way)) missed++;
      else if (!reached.has(to)) {
        reached.add(to);
        queue.push(to);
      }
    });
  }
  report('jumps from roof to roof', missed === 0, `${jumps} tried, ${missed} missed`);
  report('every one-level roof hangs together', reached.size === roofs.length, `${reached.size} of ${roofs.length} roofs`);
}

function checkRandomRuns() {
  const next = random(7);
  const faults = { outside: 0, inWall: 0, stuck: 0, cameraInWall: 0, leap: 0 };
  let steps = 0;
  let roofSteps = 0;
  let hiddenSteps = 0; // for a few frames a corner may stand between the shoulder's camera and the body
  for (let runNumber = 0; runNumber < 120; runNumber++) {
    const player = createPlayer(arena.starts[runNumber % arena.starts.length]);
    const camera = createShoulderCamera(player);
    let controls = { ...STILL, yaw: player.yaw };
    let turn = 0;
    let isZooming = false;
    const seen = new Set();
    for (let i = 0; i < 60 * 40; i++) {
      if (i % 40 === 0) {
        turn = (next() - 0.5) * 5;
        controls = { ahead: next() < 0.8 ? 1 : -1, aside: Math.round(next() * 2 - 1), pitch: next() * 1.6 - 0.9 };
        isZooming = i % 80 === 0; // in and out all the time
      }
      const before = { ...player };
      stepPlayer(player, { ...controls, yaw: player.yaw + turn * DT, isJumping: next() < 0.02 }, arena, DT);
      const view = stepShoulderCamera(camera, player, arena, isZooming, DT);
      const { x, y, z } = view.position;
      steps++;
      if (player.y >= CONTAINER.height - 0.01) roofSteps++;
      if (Math.abs(player.x) > YARD_HALF || Math.abs(player.z) > YARD_HALF || player.y < 0) faults.outside++;
      if (blockersAt(player.x, player.y, player.z, PLAYER.radius - 0.05).length > 0) faults.inWall++;
      if (Math.hypot(player.x - before.x, player.z - before.z) > 0.3) faults.leap++;
      if (y < 0.1 || findBlockers(arena, { x, y, z, radius: 0.05, height: 0.05, stepUp: 0 }).length > 0) faults.cameraInWall++;
      if (clearShare(arena, { x: player.x, y: player.y + 1.4, z: player.z }, view.position, 0) < 1) hiddenSteps++;
      if (i % 60 === 0) seen.add(`${Math.round(player.x / 2)},${Math.round(player.z / 2)}`);
    }
    if (seen.size < 5) faults.stuck++;
  }
  for (const [name, count] of Object.entries(faults)) report(`random runs: ${name}`, count === 0, `${count} in ${steps} steps`);
  report('the player is in sight', hiddenSteps / steps < 0.002, `hidden in ${((100 * hiddenSteps) / steps).toFixed(2)}% of the steps`);
  report('random runs get onto roofs too', roofSteps > 0, `${((100 * roofSteps) / steps).toFixed(1)}% of the time`);
}

checkReach();
checkMoves();
checkRoofs();
checkRandomRuns();
finish();
