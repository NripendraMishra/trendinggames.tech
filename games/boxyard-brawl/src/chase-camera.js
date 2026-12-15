// Where the camera sits behind the car. Numbers only, so the headless check can prove the car stays in sight
// and the camera never jumps. From the camera study: aim at the car, turn a little late like an operator
// (~0.25 s), lead room ahead of the car and into the bend, a wider view at speed, and shake only as a short
// knock that dies out.
import { CAR, forwardSpeed } from './car.js';
import { clearShare } from './collisions.js';

const VIEW = {
  distance: 7.5,
  pivotHeight: 1.7, // metres above the wheels: the point the camera swings round and looks past
  elevation: 0.27, // radians above the car
  crampedElevation: 0.8, // with a wall right behind the car
  crampedBelow: 5, // metres of room behind the car from which the camera starts to rise
  lead: 3.5, // metres ahead of the car the camera looks at
  fov: 55, // vertical degrees, standing
  fovAtTop: 66,
  fovBoost: 8,
  fovCramped: 10,
};
const RATE = { turn: 4.2, elevation: 2.6, pullIn: 7, pullBack: 1.8, fov: 4, look: 4, aside: 2.5, height: 9 }; // per second
// the quickest the camera may go: past these the eye sees a jump, not a move. A wall may cut the view for a
// few frames instead, which bothers far less.
const FASTEST = { turn: 2.5, pullIn: 18 }; // rad/s (a drift turns at 2.2 at most), m/s
const DRIFT_VIEW = { slipShare: 0.3, roll: 0.035 }; // shows the car from the side while it slides, and leans a touch
const LOOK_INTO_BEND = { perTurnRate: 0.13, most: 0.26 }; // radians
const WHISKER = 0.4; // radians to each side: feels for a corner before it cuts the view
const ASIDE = 0.28; // radians the camera moves away from a wall on one side
const HEIGHT_LAG = 1.1; // metres at most: the car rises out of the frame a little in a jump
const SHAKE = { fade: 7, target: 0.35, roll: 0.02 };
const MARGIN = 0.35; // metres kept from walls, so none is cut open by the near plane

const approach = (rate, dt) => 1 - Math.exp(-rate * dt);
const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

export function createChaseCamera(car) {
  return {
    yaw: car.yaw, elevation: VIEW.elevation, distance: VIEW.distance, fov: VIEW.fov,
    aside: 0, look: 0, roll: 0, height: car.y, shake: 0, time: 0,
  };
}

/** strength 0..1: a knock to the camera, gone in about half a second. */
export function shakeCamera(camera, strength) {
  camera.shake = Math.max(camera.shake, Math.min(1, strength));
}

function seatAt(pivot, yaw, elevation, distance) {
  const flat = Math.cos(elevation) * distance;
  return {
    x: pivot.x - Math.sin(yaw) * flat,
    y: pivot.y + Math.sin(elevation) * distance,
    z: pivot.z - Math.cos(yaw) * flat,
  };
}

/** Metres the camera can go back from the car in this direction before a wall is in the way. */
function roomBehind(arena, pivot, yaw, elevation) {
  return VIEW.distance * clearShare(arena, pivot, seatAt(pivot, yaw, elevation, VIEW.distance), MARGIN);
}

/** Turns the camera after the car: its nose while it grips, mostly its real path while it slides. */
function followYaw(camera, car, dt) {
  const isRolling = forwardSpeed(car) > 4;
  const slip = isRolling ? wrapAngle(car.yaw - Math.atan2(car.vx, car.vz)) : 0;
  const wanted = car.yaw - slip * (1 - DRIFT_VIEW.slipShare);
  camera.yaw += clamp(wrapAngle(wanted - camera.yaw) * approach(RATE.turn, dt), FASTEST.turn * dt);

  const bend = clamp(car.turnRate * LOOK_INTO_BEND.perTurnRate * (isRolling ? 1 : 0), LOOK_INTO_BEND.most);
  camera.look += (bend - camera.look) * approach(RATE.look, dt);
  camera.roll += (car.driftSide * DRIFT_VIEW.roll - camera.roll) * approach(RATE.look, dt);
}

/** Keeps the camera out of the walls, starting early so that it glides in rather than jumps. Returns its yaw. */
function keepClear(camera, arena, pivot, dt) {
  const base = camera.yaw + camera.aside;
  const roomOneSide = roomBehind(arena, pivot, base + WHISKER, camera.elevation);
  const roomOther = roomBehind(arena, pivot, base - WHISKER, camera.elevation);
  const lean = clamp((roomOneSide - roomOther) / VIEW.distance, 1) * ASIDE;
  camera.aside += (lean - camera.aside) * approach(RATE.aside, dt);

  const yaw = camera.yaw + camera.aside;
  const roomLow = roomBehind(arena, pivot, yaw, VIEW.elevation);
  const cramped = Math.max(0, 1 - roomLow / VIEW.crampedBelow);
  const elevation = VIEW.elevation + (VIEW.crampedElevation - VIEW.elevation) * cramped;
  camera.elevation += (elevation - camera.elevation) * approach(RATE.elevation, dt);

  const room = roomBehind(arena, pivot, yaw, camera.elevation);
  const roomSoon = Math.min(room, (room * 2 + roomOneSide + roomOther) / 4);
  const rate = roomSoon < camera.distance ? RATE.pullIn : RATE.pullBack;
  const wanted = Math.min(room, camera.distance + (roomSoon - camera.distance) * approach(rate, dt));
  camera.distance = Math.max(wanted, camera.distance - FASTEST.pullIn * dt);
  return yaw;
}

function followFov(camera, car, nearness, dt) {
  const speedShare = Math.min(1, Math.max(0, forwardSpeed(car)) / CAR.topSpeed);
  const wanted = VIEW.fov + (VIEW.fovAtTop - VIEW.fov) * speedShare ** 2
    + (car.boostTime > 0 ? VIEW.fovBoost : 0) + VIEW.fovCramped * nearness;
  camera.fov += (wanted - camera.fov) * approach(RATE.fov, dt);
}

/** Moves the camera one frame on and returns where it is and looks: { position, target, fov, roll }. */
export function stepChaseCamera(camera, car, arena, dt) {
  camera.time += dt;
  camera.shake *= Math.exp(-SHAKE.fade * dt);
  camera.height += (car.y - camera.height) * approach(RATE.height, dt);
  camera.height = car.y + clamp(camera.height - car.y, HEIGHT_LAG);
  const pivot = { x: car.x, y: camera.height + VIEW.pivotHeight, z: car.z };

  followYaw(camera, car, dt);
  const yaw = keepClear(camera, arena, pivot, dt);
  const nearness = 1 - camera.distance / VIEW.distance; // 0 = full distance, towards 1 = right at the car
  followFov(camera, car, nearness, dt);

  // close in, look less far ahead, or the car drops out of the bottom of the frame
  const lead = VIEW.lead * (1 - 0.6 * nearness);
  const lookYaw = yaw + camera.look;
  const wobble = (speed) => Math.sin(camera.time * speed) * camera.shake;
  return {
    position: seatAt(pivot, yaw, camera.elevation, camera.distance),
    target: {
      x: pivot.x + Math.sin(lookYaw) * lead + wobble(61) * SHAKE.target,
      y: pivot.y + wobble(73) * SHAKE.target,
      z: pivot.z + Math.cos(lookYaw) * lead + wobble(53) * SHAKE.target,
    },
    fov: camera.fov,
    roll: camera.roll + wobble(47) * SHAKE.roll,
  };
}
