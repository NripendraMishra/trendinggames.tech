// The driver's head: where the main camera sits inside the car and how it moves.
// Camera study (~/.claude/camera_research.md): no shot is fully still (a slow breathing sway, mostly rotation);
// the head reacts ~0.25 s late to the car turning (operator lag); a vehicle-mounted camera moves with the machine
// (road bumps grow with speed, the body rolls out of a turn). All small: never a constant buzz (motion sickness).
// A crash jolts the head: short and decaying, its strength scaled to the impact ("shake strength scaled to
// danger, never constant noise").
// A glance: the head whips round to a sudden new threat (the camera study's whip pan, used rarely: only for her at
// the driver's window), holds on it, and comes back more slowly.
import { DRIVER_X, DRIVER_EYE_HEIGHT } from './cockpit.js';
import { CAR } from './car.js';

const HEAD_LAG = 0.25; // seconds
const MAX_LAG_YAW = 0.08; // radians: the head never trails further than this
const BREATH_PITCH = 0.004; // radians
const BREATH_YAW = 0.003;
const BUMP_HEIGHT = 0.006; // metres at cruise speed
const TURN_ROLL = 0.025; // radians of body roll at full steer and cruise speed
const JOLT_PITCH = 0.006; // radians of forward nod per m/s of impact (head-on at cruise: ~0.08)
const JOLT_ROLL = 0.003;
const JOLT_DECAY = 0.12; // seconds for the jolt to fall to about a third
const JOLT_SHAKE_HZ = 9; // the head rattles a few times as the jolt dies away
const GLANCE_OUT = 0.035; // seconds (time constant): the whip round, near instant
const GLANCE_BACK = 0.18; // seconds: turning back to the road

/**
 * camera: a child of the car's rig. Returns { update(car, time, dt) every frame, jolt(impactSpeed) on a crash,
 * glance(yaw, seconds): turn the head by yaw (radians, + = left) and hold it there for seconds }.
 */
export function createDriverHead(camera) {
  let laggedHeading = 0;
  let hasStarted = false;
  let joltStrength = 0; // m/s of impact, fading
  let joltTime = 0;
  let glanceTarget = 0;
  let glanceLeft = 0; // seconds left holding the glance
  let glanceYaw = 0;

  function glance(yaw, seconds) {
    glanceTarget = yaw;
    glanceLeft = seconds;
  }

  function jolt(impactSpeed) {
    joltStrength = Math.max(joltStrength, impactSpeed);
    joltTime = 0;
  }

  function update(car, time, dt) {
    if (!hasStarted) laggedHeading = car.heading;
    hasStarted = true;
    laggedHeading += (car.heading - laggedHeading) * (1 - Math.exp(-dt / HEAD_LAG));
    const lagYaw = Math.max(-MAX_LAG_YAW, Math.min(MAX_LAG_YAW, laggedHeading - car.heading));
    const speedShare = car.speed / CAR.cruiseSpeed;

    // low band (0.1-0.5 Hz) breathing + a mid-band (~1-1.5 Hz) road bump scaled by speed
    const breathPitch = Math.sin(time * 2 * Math.PI * 0.23) * BREATH_PITCH;
    const breathYaw = Math.sin(time * 2 * Math.PI * 0.17 + 1.3) * BREATH_YAW;
    const bump = (Math.sin(time * 7.1) * 0.6 + Math.sin(time * 9.7 + 2) * 0.4) * BUMP_HEIGHT * speedShare;

    glanceLeft = Math.max(0, glanceLeft - dt);
    const glanceTo = glanceLeft > 0 ? glanceTarget : 0;
    glanceYaw += (glanceTo - glanceYaw) * (1 - Math.exp(-dt / (glanceLeft > 0 ? GLANCE_OUT : GLANCE_BACK)));

    joltTime += dt;
    joltStrength *= Math.exp(-dt / JOLT_DECAY);
    const shake = Math.cos(joltTime * 2 * Math.PI * JOLT_SHAKE_HZ) * joltStrength;
    const roll = -car.steer * TURN_ROLL * Math.min(speedShare, 1.5) + Math.sin(joltTime * 2 * Math.PI * JOLT_SHAKE_HZ) * joltStrength * JOLT_ROLL;

    camera.position.set(DRIVER_X, DRIVER_EYE_HEIGHT + bump, 0);
    camera.rotation.set(breathPitch - shake * JOLT_PITCH, lagYaw + breathYaw + glanceYaw, roll, 'YXZ');
  }

  return { update, jolt, glance };
}
