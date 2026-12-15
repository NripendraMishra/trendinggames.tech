// The inside of the car seen from the driver's seat: bonnet, dashboard, steering wheel, speedometer, windscreen
// pillars and roof edge, and the driver's door with its window frame (seen when the head turns right), and the
// "dar ki sui": a fear needle that swings to the red and shakes as she comes, but only while she can be seen.
// All placed in the car's own space: x right, y up from the ground, -z forward.
// The driver sits on the right (an Indian right-hand-drive car), so the wheel and dials are at DRIVER_X.
// Everything here is on INTERIOR_LAYER: the driver sees it, the rear mirror's camera does not.
import * as THREE from 'three';
import { THEME, IS_HORROR } from './theme.js';
import { makePs1 } from './ps1-material.js';
import { CAR, isEngineDead } from './car.js';
import { BATTERY } from './battery.js';

export const INTERIOR_LAYER = 1;
export const DRIVER_X = 0.35; // metres right of the car's centre line
export const DRIVER_EYE_HEIGHT = 1.2;

const WHEEL_TURN = 1.6; // radians the wheel turns at full steer
const SPEEDO_MAX = 25; // m/s at the end of the dial (~90 km/h)
const NEEDLE_SWEEP = Math.PI * 1.25; // the needle's travel from 0 to SPEEDO_MAX
const DAMAGE_BAR_LENGTH = 0.12; // metres: the damage meter, a lit bar that fills as the car is hit
const LIGHT_ON = '#4ab0ff'; // the headlight tell-tale, blue like a real car's
const LIGHT_OFF = '#101214';
const REVERSE_ON = '#ffa020'; // the reverse tell-tale, amber
export const DOOR_X = 0.82; // metres right of the centre line: the driver's door and its window
const FEAR_SWEEP = Math.PI * 0.8; // the fear needle's travel, from calm (left) to the red (right)
const FEAR_SHAKE = 0.35; // radians the fear needle shakes either way when she has the car
const FEAR_FACE = '#d8c8a0';
const FEAR_RED = '#c01810';
const BATTERY_FULL = '#40d060';
const BATTERY_LOW = '#e02818';

/** Returns { group, update(car, isLightOn, fear, batteryCharge) }: add group to the car's rig, call update every frame. */
export function createCockpit(snapResolution) {
  const lambert = (colour) => makePs1(new THREE.MeshLambertMaterial({ color: colour }), snapResolution);
  const glowing = (colour) => makePs1(new THREE.MeshBasicMaterial({ color: colour, fog: false }), snapResolution);
  const group = new THREE.Group();

  group.add(box([1.5, 0.12, 1.7], [0, 0.82, -1.65], lambert(THEME.paint), -0.06)); // bonnet, sloping down
  group.add(box([1.6, 0.3, 0.5], [0, 0.8, -0.85], lambert(THEME.dash))); // dashboard
  // the right pillar is only 0.4 m from the driver's eye: thin, or it hides a quarter of the road
  group.add(beam([-0.78, 0.95, -0.95], [-0.68, 1.5, -0.4], 0.045, lambert(THEME.trim))); // left pillar
  group.add(beam([0.78, 0.95, -0.95], [0.68, 1.5, -0.4], 0.045, lambert(THEME.trim))); // right pillar
  group.add(box([1.4, 0.08, 0.3], [0, 1.52, -0.3], lambert(THEME.trim))); // roof edge
  // the driver's door: its panel up to the window sill, the roof rail above the window, the pillar behind it
  group.add(box([0.06, 0.6, 1.2], [DOOR_X, 0.65, 0.15], lambert(THEME.dash)));
  group.add(box([0.05, 0.06, 1.1], [DOOR_X - 0.06, 1.52, 0.15], lambert(THEME.trim)));
  group.add(box([0.06, 0.6, 0.1], [DOOR_X - 0.03, 1.22, 0.72], lambert(THEME.trim)));

  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 4, 12), lambert(THEME.trim));
  const wheelMount = new THREE.Group();
  wheelMount.position.set(DRIVER_X, 0.92, -0.5);
  wheelMount.rotation.x = -0.55; // tilted back towards the driver
  wheelMount.add(wheel, box([0.32, 0.03, 0.02], [0, 0, 0], lambert(THEME.trim))); // rim + one spoke
  group.add(wheelMount);

  const dial = new THREE.Group();
  dial.position.set(DRIVER_X, 1.0, -0.66);
  dial.rotation.x = -0.35;
  const dialFace = new THREE.Mesh(new THREE.CircleGeometry(0.045, 10), glowing(THEME.gauge));
  dial.add(dialFace);
  const needle = new THREE.Group();
  needle.position.z = 0.002; // just in front of the face
  needle.add(box([0.006, 0.038, 0.002], [0, 0.018, 0], glowing(THEME.needle)));
  dial.add(needle);
  group.add(dial);

  // in the middle of the dashboard, clear of the wheel's rim
  const damageMeter = new THREE.Group();
  damageMeter.position.set(0.05, 0.97, -0.68);
  damageMeter.rotation.x = -0.35;
  damageMeter.add(box([DAMAGE_BAR_LENGTH + 0.01, 0.022, 0.001], [0, 0, 0], glowing(THEME.trim)));
  const damageFill = box([DAMAGE_BAR_LENGTH, 0.014, 0.001], [0, 0, 0.001], glowing(THEME.needle));
  damageMeter.add(damageFill);
  group.add(damageMeter);

  // the battery's charge, just above the damage meter (night only: by day there are no headlights)
  const batteryMeter = new THREE.Group();
  batteryMeter.position.set(0.05, 0.998, -0.67);
  batteryMeter.rotation.x = -0.35;
  batteryMeter.add(box([DAMAGE_BAR_LENGTH + 0.01, 0.016, 0.001], [0, 0, 0], glowing(THEME.trim)));
  const batteryFill = box([DAMAGE_BAR_LENGTH, 0.009, 0.001], [0, 0, 0.001], glowing(BATTERY_FULL));
  batteryMeter.add(batteryFill);
  batteryMeter.visible = IS_HORROR;
  group.add(batteryMeter);

  // the fear needle, left of the damage meter in the middle of the dashboard, where it is seen without looking down
  const fearDial = new THREE.Group();
  fearDial.position.set(-0.11, 0.99, -0.67);
  fearDial.rotation.x = -0.35;
  fearDial.add(new THREE.Mesh(new THREE.CircleGeometry(0.032, 10), glowing(FEAR_FACE)));
  const redZone = box([0.014, 0.014, 0.001], [0, 0, 0.001], glowing(FEAR_RED)); // the red end of the sweep
  redZone.position.set(Math.sin(FEAR_SWEEP / 2) * 0.022, Math.cos(FEAR_SWEEP / 2) * 0.022, 0.001);
  fearDial.add(redZone);
  const fearNeedle = new THREE.Group();
  fearNeedle.position.z = 0.002;
  fearNeedle.add(box([0.005, 0.028, 0.002], [0, 0.013, 0], glowing(FEAR_RED)));
  fearDial.add(fearNeedle);
  group.add(fearDial);

  // the headlight tell-tale, next to the damage meter (night only: by day there is no light switch)
  const lightTellTale = box([0.018, 0.018, 0.001], [0.135, 0.97, -0.68], glowing(LIGHT_OFF), -0.35);
  lightTellTale.visible = IS_HORROR;
  group.add(lightTellTale);
  const reverseTellTale = box([0.018, 0.018, 0.001], [0.165, 0.97, -0.68], glowing(LIGHT_OFF), -0.35);
  group.add(reverseTellTale);

  group.traverse((object) => object.layers.set(INTERIOR_LAYER));

  // fear: chaserFear, 0 (she is not to be seen) to 1 (she has the car). batteryCharge: 0..1 (by day, any)
  function update(car, isLightOn, fear, batteryCharge) {
    lightTellTale.material.color.set(isLightOn ? LIGHT_ON : LIGHT_OFF);
    reverseTellTale.material.color.set(car.speed < 0 ? REVERSE_ON : LIGHT_OFF);
    wheelMount.children.forEach((part) => (part.rotation.z = car.steer * WHEEL_TURN));
    const speedShare = Math.min(Math.abs(car.speed) / SPEEDO_MAX, 1);
    needle.rotation.z = NEEDLE_SWEEP / 2 - speedShare * NEEDLE_SWEEP; // 0 at lower left, clockwise as speed rises
    dialFace.material.color.set(isEngineDead(car) ? LIGHT_OFF : THEME.gauge); // a dead engine: the dial goes dark
    const shake = (Math.random() * 2 - 1) * FEAR_SHAKE * fear * fear; // hardly at all far off, wild at the end
    fearNeedle.rotation.z = FEAR_SWEEP / 2 - fear * FEAR_SWEEP + shake;
    fillFromLeft(damageFill, car.damage / CAR.maxDamage);
    fillFromLeft(batteryFill, batteryCharge);
    batteryFill.material.color.set(batteryCharge < BATTERY.low ? BATTERY_LOW : BATTERY_FULL);
  }

  update({ steer: 0, speed: CAR.cruiseSpeed, damage: 0 }, IS_HORROR, 0, 1);
  return { group, update };
}

// a bar's fill, share 0..1 of its length, growing from the left end
function fillFromLeft(fill, share) {
  const visibleShare = Math.max(share, 0.001); // a scale of 0 would break the matrix
  fill.scale.x = visibleShare;
  fill.position.x = -DAMAGE_BAR_LENGTH / 2 * (1 - visibleShare);
}

function box(size, position, material, tiltX = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.rotation.x = tiltX;
  return mesh;
}

/** A square bar from one point to another (pillars). */
function beam(from, to, thickness, material) {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickness, thickness, start.distanceTo(end)), material);
  mesh.position.copy(start).lerp(end, 0.5);
  mesh.lookAt(end);
  return mesh;
}
