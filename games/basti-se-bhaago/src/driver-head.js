// The driver's head: where the main camera sits inside the car and how it moves.
// Camera study (~/.claude/camera_research.md): no shot is fully still (a slow breathing sway, mostly rotation);
// the head reacts ~0.25 s late to the car turning (operator lag); a vehicle-mounted camera moves with the machine
// (road bumps grow with speed, the body rolls out of a turn). All small: never a constant buzz (motion sickness).
import { DRIVER_X, DRIVER_EYE_HEIGHT } from './cockpit.js';
import { CAR } from './car.js';

const HEAD_LAG = 0.25; // seconds
const MAX_LAG_YAW = 0.08; // radians: the head never trails further than this
const BREATH_PITCH = 0.004; // radians
const BREATH_YAW = 0.003;
const BUMP_HEIGHT = 0.006; // metres at cruise speed
const TURN_ROLL = 0.025; // radians of body roll at full steer and cruise speed

/** camera: a child of the car's rig. Returns update(car, time, dt), to call every frame. */
export function createDriverHead(camera) {
  let laggedHeading = 0;
  let hasStarted = false;

  return function update(car, time, dt) {
    if (!hasStarted) laggedHeading = car.heading;
    hasStarted = true;
    laggedHeading += (car.heading - laggedHeading) * (1 - Math.exp(-dt / HEAD_LAG));
    const lagYaw = Math.max(-MAX_LAG_YAW, Math.min(MAX_LAG_YAW, laggedHeading - car.heading));
    const speedShare = car.speed / CAR.cruiseSpeed;

    // low band (0.1-0.5 Hz) breathing + a mid-band (~1-1.5 Hz) road bump scaled by speed
    const breathPitch = Math.sin(time * 2 * Math.PI * 0.23) * BREATH_PITCH;
    const breathYaw = Math.sin(time * 2 * Math.PI * 0.17 + 1.3) * BREATH_YAW;
    const bump = (Math.sin(time * 7.1) * 0.6 + Math.sin(time * 9.7 + 2) * 0.4) * BUMP_HEIGHT * speedShare;

    camera.position.set(DRIVER_X, DRIVER_EYE_HEIGHT + bump, 0);
    camera.rotation.set(breathPitch, lagYaw + breathYaw, -car.steer * TURN_ROLL * Math.min(speedShare, 1.5), 'YXZ');
  };
}
