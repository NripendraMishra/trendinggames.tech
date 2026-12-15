// npm run check-drive: proves the yard and the car without a browser.
//   1. nothing overlaps and every free spot can be reached, so no lane is a trap
//   2. top speed, the ramp jump onto a roof and the drive through an open container work
//   3. cars driven at random never leave the yard, end up inside a wall or stay stuck, and the camera sees them
import { createArena, YARD_HALF, CONTAINER } from '../src/arena.js';
import { createCar, stepCar, forwardSpeed, driftLevel, CAR } from '../src/car.js';
import { findBlockers, clearShare } from '../src/collisions.js';
import { createChaseCamera, stepChaseCamera } from '../src/chase-camera.js';

const DT = 1 / 60;
const CAMERA_JOLT = 0.4; // metres the camera may shift against the car in one step before the eye sees a jump
const arena = createArena();
let failures = 0;

function report(name, isPassed, detail) {
  if (!isPassed) failures++;
  console.log(`${isPassed ? 'ok  ' : 'FAIL'} ${name}: ${detail}`);
}

const blockersAt = (x, z, radius, y = 0) =>
  findBlockers(arena, { x, y, z, radius, height: CAR.height, stepUp: 0.4 });

function checkReach() {
  const size = YARD_HALF * 2;
  const isFree = (i, j) => blockersAt(i - YARD_HALF + 0.5, j - YARD_HALF + 0.5, CAR.radius + 0.15).length === 0;
  const free = new Set();
  for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) if (isFree(i, j)) free.add(i * size + j);
  const queue = [(size / 2) * size + size / 2];
  const reached = new Set(queue);
  while (queue.length) {
    const cell = queue.pop();
    for (const step of [1, -1, size, -size]) {
      const next = cell + step;
      if (free.has(next) && !reached.has(next)) {
        reached.add(next);
        queue.push(next);
      }
    }
  }
  report('every free spot is reachable', reached.size === free.size, `${reached.size} of ${free.size} m²`);
  const blockedStarts = arena.starts.filter((start) => blockersAt(start.x, start.z, 2.5).length > 0);
  report('start spots are clear', blockedStarts.length === 0, `${arena.starts.length} starts`);
}

function drive(start, controls, seconds, onStep = () => {}) {
  const car = createCar(start);
  for (let t = 0; t < seconds; t += DT) {
    stepCar(car, controls, arena, DT);
    onStep(car, t);
  }
  return car;
}

const FULL = { throttle: 1, steer: 0, isDrifting: false };

function checkMoves() {
  let best = 0;
  let toSixty = null;
  // the long diagonal of the open middle
  drive({ x: 2, z: -18, yaw: 0 }, FULL, 1.9, (car, t) => {
    best = Math.max(best, forwardSpeed(car));
    if (toSixty === null && forwardSpeed(car) > 60 / 3.6) toSixty = t;
  });
  report('speed', best * 3.6 > 70, `${(best * 3.6).toFixed(0)} km/h in 1.9 s, 60 km/h in ${toSixty?.toFixed(2)} s`);

  let highest = 0;
  let isOnRoof = false;
  drive({ x: 2, z: -18, yaw: 0 }, FULL, 4, (car) => {
    highest = Math.max(highest, car.y);
    if (car.isGrounded && Math.abs(car.y - CONTAINER.height) < 0.01) isOnRoof = true;
  });
  report('ramp jump lands on the roof', isOnRoof, `highest ${highest.toFixed(1)} m`);

  const open = arena.containers.find((container) => container.isOpen);
  const through = drive({ x: open.x - 9, z: open.z, yaw: Math.PI / 2 }, FULL, 1.6);
  report('drives through an open container', through.x > open.x + 6.5 && through.y === 0, `x ${open.x - 9} → ${through.x.toFixed(1)}`);
}

function checkDrift() {
  // a left drift in the open middle, held for a big boost, then let go
  const car = createCar({ x: -8, z: -8, yaw: 0 });
  const run = (controls, seconds, onStep = () => {}) => {
    for (let t = 0; t < seconds; t += DT) { stepCar(car, controls, arena, DT); onStep(); }
  };
  run(FULL, 0.9);
  const slips = [];
  run({ throttle: 1, steer: 1, isDrifting: true }, 1.6, () => {
    const slip = car.yaw - Math.atan2(car.vx, car.vz);
    slips.push(Math.abs(Math.atan2(Math.sin(slip), Math.cos(slip))) * 57.3);
  });
  const settled = slips.slice(40);
  const speedInDrift = Math.hypot(car.vx, car.vz) * 3.6;
  report('drift holds its angle', Math.min(...settled) > 30 && Math.max(...settled) < 50,
    `${Math.min(...settled).toFixed(0)}-${Math.max(...settled).toFixed(0)}° at ${speedInDrift.toFixed(0)} km/h`);
  const level = driftLevel(car);
  let best = 0;
  run(FULL, 0.5, () => { best = Math.max(best, forwardSpeed(car) * 3.6); });
  report('a long drift gives a boost', level === 2 && best > 90, `level ${level}, ${best.toFixed(0)} km/h within 0.5 s`);
}

function checkStarts() {
  const speeds = arena.starts.map((start) => forwardSpeed(drive(start, FULL, 2)) * 3.6);
  report('clear run from every start', Math.min(...speeds) > 70, `${speeds.map(Math.round).join(', ')} km/h after 2 s`);
}

function checkRandomDriving() {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let outside = 0;
  let buried = 0;
  let stuck = 0;
  let hidden = 0;
  let jolts = 0;
  let steps = 0;
  for (let run = 0; run < 40; run++) {
    const car = createCar(arena.starts[run % 4]);
    const camera = createChaseCamera(car);
    let controls = FULL;
    let seat = null; // the camera's place, measured from the car
    let anchor = { x: car.x, z: car.z };
    let farthest = 0; // from the anchor: a car that went round and came back is not stuck
    for (let step = 0; step < 60 * 60; step++) {
      if (step % 40 === 0) {
        // a real player backs out when the car stops; so does this one
        const isBlocked = Math.abs(forwardSpeed(car)) < 1.5 && step > 0;
        controls = {
          throttle: isBlocked ? -controls.throttle : random() < 0.9 ? 1 : -1,
          steer: Math.round(random() * 2 - 1),
          isDrifting: random() < 0.25,
        };
      }
      stepCar(car, controls, arena, DT);
      steps++;
      if (!(Math.abs(car.x) < YARD_HALF && Math.abs(car.z) < YARD_HALF && car.y >= 0 && car.y < 9)) outside++;
      if (blockersAt(car.x, car.z, 0.3, car.y).length > 0) buried++;
      const view = stepChaseCamera(camera, car, arena, DT);
      if (clearShare(arena, { x: car.x, y: car.y + 1.2, z: car.z }, view.position, 0) < 1) hidden++;
      farthest = Math.max(farthest, Math.hypot(car.x - anchor.x, car.z - anchor.z));
      const nextSeat = { x: view.position.x - car.x, y: view.position.y - car.y, z: view.position.z - car.z };
      if (seat && Math.hypot(nextSeat.x - seat.x, nextSeat.y - seat.y, nextSeat.z - seat.z) > CAMERA_JOLT) jolts++;
      seat = nextSeat;
      if (step % 600 === 599) {
        if (farthest < 2) stuck++;
        anchor = { x: car.x, z: car.z };
        farthest = 0;
      }
    }
  }
  report('never outside the yard', outside === 0, `${outside} of ${steps} steps`);
  report('never inside a wall', buried === 0, `${buried} steps`);
  report('never stuck for 10 s', stuck === 0, `${stuck} times in 40 minutes`);
  report('camera moves smoothly', jolts / 40 < 4, `${(jolts / 40).toFixed(1)} jolts a minute`);
  report('camera sees the car', hidden / steps < 0.002, `hidden ${((hidden / steps) * 100).toFixed(2)}% of the time`);
}

console.log(`${arena.containers.reduce((sum, c) => sum + c.levels, 0)} containers, ${arena.ramps.length} ramps`);
checkReach();
checkMoves();
checkDrift();
checkStarts();
checkRandomDriving();
process.exit(failures ? 1 : 0);
