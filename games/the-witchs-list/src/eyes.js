// The thief's eyes: where the body is, a little lower and higher with every step, and never quite still.
import { MathUtils, PerspectiveCamera } from 'three';
import { floorAt } from './plan.js';
import { PACE } from './walker.js';

const VIEW = { sideways: 82, least: 50, most: 68, mostInBand: 80 }; // degrees; the height of the view stays between least and most. In a band on an upright phone more of it is needed, or walls and hands would be cut off at the sides
const STEP = { up: 0.022, aside: 0.012, tilt: 0.0022 }; // metres and radians at a run; less at a walk
const BREATH = { up: 0.006, tilt: 0.0022, seconds: 4.2 };
const SOFT = 8; // how fast the steps are felt, and forgotten

/** Returns { camera, halfWidth (radians, sideways), resize(aspect, isBand: see upright.css), step(dt, walker) }. */
export function createEyes() {
  const camera = new PerspectiveCamera(VIEW.most, 1, 0.05, 40);
  camera.rotation.order = 'YXZ';
  const eyes = { camera, halfWidth: 1, resize, step };
  let time = 0;
  let sway = 0; // 0 standing, 1 running

  function resize(aspect, isBand) {
    const heightFor = 2 * Math.atan(Math.tan(MathUtils.degToRad(VIEW.sideways / 2)) / aspect);
    camera.fov = MathUtils.clamp(MathUtils.radToDeg(heightFor), VIEW.least, isBand ? VIEW.mostInBand : VIEW.most);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    eyes.halfWidth = Math.atan(Math.tan(MathUtils.degToRad(camera.fov / 2)) * aspect);
  }

  function step(dt, { x, z, yaw, pitch, height, speed, stride, steps }) {
    time += dt;
    sway += (Math.min(1, speed / PACE.run) - sway) * (1 - Math.exp(-SOFT * dt));
    const foot = (steps + stride) * Math.PI; // one step is half a swing from side to side
    const breath = (time * 2 * Math.PI) / BREATH.seconds;
    const aside = STEP.aside * sway * Math.sin(foot);
    camera.position.set(x + Math.cos(yaw) * aside, floorAt(x, z) + height - STEP.up * sway * Math.abs(Math.cos(foot)) + BREATH.up * Math.sin(breath), z - Math.sin(yaw) * aside);
    camera.rotation.set(pitch + BREATH.tilt * Math.sin(breath - 0.6), yaw, STEP.tilt * sway * Math.sin(foot));
    camera.updateMatrixWorld();
  }

  return eyes;
}
