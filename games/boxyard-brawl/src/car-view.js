// The toy car: a chunky rounded body on big wheels, built from code. It only shows what car.js worked out.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { forwardSpeed } from './car.js';
import { createCarDamage, DAMAGE } from './car-damage.js';
import { addExtras } from './car-extras.js';
import { mergeMeshes } from './merge-meshes.js';
import { createSpring } from './spring.js';
import { THEME } from './theme.js';

const WHEEL = { radius: 0.48, width: 0.42, x: 0.86, front: 1.05, back: -1.05, turn: 0.5 };
// how far the body moves on its springs: radians per m/s² of push, and metres of dip per m/s of landing
const WEIGHT = { lean: 0.0052, maxLean: 0.2, dive: 0.0055, maxDive: 0.1, landingDip: 0.28, maxDip: 0.2 };
const DRIFT_COUNTER_STEER = 0.55; // radians the front wheels point back along the slide

const BUMPER = { hinge: 0.8, hangs: 0.24, rattle: 0.07 }; // metres from the middle; radians
const MIDDLE = 0.85; // metres over the wheels: what a car rolls round in a flip
const WRECK_SINK = 0.3; // metres the body drops with its wheels gone

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

function createWheel(colours) {
  const wheel = new THREE.Group();
  const tyre = new THREE.Mesh(
    new THREE.CylinderGeometry(WHEEL.radius, WHEEL.radius, WHEEL.width, 20).rotateZ(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: colours.tyre, roughness: 0.9 }),
  );
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, WHEEL.width + 0.04, 6).rotateZ(Math.PI / 2), // six sides: its spin shows
    new THREE.MeshStandardMaterial({ color: colours.hub, roughness: 0.4 }),
  );
  wheel.add(tyre, hub);
  return wheel;
}

/** The front bumper, hung at one end so that it can come half off. */
function createBumper(colours) {
  const bumper = new THREE.Mesh(
    new RoundedBoxGeometry(1.7, 0.26, 0.3, 3, 0.12).translate(-BUMPER.hinge, 0, 0),
    new THREE.MeshStandardMaterial({ color: colours.trim, roughness: 0.6 }),
  );
  bumper.position.set(BUMPER.hinge, 0.5, 1.6);
  return bumper;
}

function createBody(colours, kit) {
  const body = new THREE.Group();
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    body.add(mesh);
    return mesh;
  };
  const box = (x, y, z, round) => new RoundedBoxGeometry(x, y, z, 3, round);
  const paint = new THREE.MeshStandardMaterial({ color: colours.paint, roughness: 0.28, metalness: 0.05 });
  const stripe = new THREE.MeshStandardMaterial({ color: colours.stripe, roughness: 0.35 });
  const glass = new THREE.MeshStandardMaterial({ color: colours.glass, roughness: 0.12, metalness: 0.2 });
  const trim = new THREE.MeshStandardMaterial({ color: colours.trim, roughness: 0.6 });
  const headlight = new THREE.MeshStandardMaterial({ color: '#fffbe0', emissive: '#fff2a8', emissiveIntensity: 0.6 });
  const tailLight = new THREE.MeshStandardMaterial({ color: '#ff2038', emissive: '#ff1030', emissiveIntensity: 0.7 });

  add(box(1.74, 0.62, 3.2, 0.26), paint, 0, 0.72, 0);
  add(box(1.38, 0.62, 1.6, 0.26), glass, 0, 1.2, -0.2);
  add(box(1.3, 0.2, 1.3, 0.1), paint, 0, 1.5, -0.2);
  add(box(0.4, 0.05, 1.0, 0.02), stripe, 0, 1.02, 1.0);
  add(box(0.4, 0.05, 1.1, 0.02), stripe, 0, 1.6, -0.2);
  add(box(1.7, 0.26, 0.3, 0.12), trim, 0, 0.5, -1.6);
  add(box(1.6, 0.09, 0.42, 0.04), stripe, 0, 1.42, -1.5); // spoiler
  for (const side of [-1, 1]) {
    add(box(0.09, 0.45, 0.2, 0.03), trim, side * 0.55, 1.2, -1.45);
    add(new THREE.SphereGeometry(0.2, 16, 12), headlight, side * 0.56, 0.82, 1.5);
    add(box(0.36, 0.17, 0.1, 0.05), tailLight, side * 0.56, 0.84, -1.58);
    for (const z of [WHEEL.front, WHEEL.back]) add(box(0.4, 0.28, 1.2, 0.13), paint, side * 0.84, 0.94, z); // wheel arches
  }
  const accent = new THREE.MeshStandardMaterial({ color: colours.accent, roughness: 0.35, emissive: colours.accent, emissiveIntensity: 0.15 });
  addExtras(kit, add, { paint, stripe, glass, trim, accent });
  return { body: mergeMeshes(body), paint, stripe };
}

/** Two flames at the tail, off until a boost. */
function createFlames() {
  const flames = new THREE.Group();
  THEME.boostFlame.forEach((colour, i) => {
    const size = 1 - i * 0.45; // a bright core inside the flame
    for (const side of [-0.45, 0.45]) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.2 * size, 1.3 * size, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.65 * size),
        new THREE.MeshBasicMaterial({ color: colour }),
      );
      cone.position.set(side, 0.52, -1.72);
      flames.add(cone);
    }
  });
  flames.visible = false;
  return flames;
}

/** kit: whose parts are bolted on, see car-extras.js. */
export function createCarView(colours, kit) {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ'; // yaw first, then the tilt of the ground under it
  const { body, paint, stripe } = createBody(colours, kit);
  const panels = [...body.children];
  const bumper = createBumper(colours);
  body.add(bumper);
  group.add(body);
  const wheels = [];
  for (const z of [WHEEL.front, WHEEL.back]) {
    for (const side of [-1, 1]) {
      const wheel = createWheel(colours);
      wheel.rotation.order = 'YXZ';
      wheel.position.set(side * WHEEL.x, WHEEL.radius, z);
      wheels.push(wheel);
      group.add(wheel);
    }
  }
  const parts = [];
  group.traverse((part) => {
    part.castShadow = true;
    if (part.isMesh) parts.push(part);
  });
  const wear = createCarDamage(body, panels, parts);
  let damage = DAMAGE.none;
  const flames = createFlames();
  body.add(flames);
  const lean = createSpring(130, 13);
  const dive = createSpring(130, 13);
  const bounce = createSpring(190, 14);
  let lastSpeed = 0;
  let push = 0; // m/s² along the car, smoothed
  let time = 0;

  function moveBody(pose, speed, dt) {
    if (dt > 0) push += ((speed - lastSpeed) / dt - push) * (1 - Math.exp(-12 * dt));
    lastSpeed = speed;
    body.rotation.z = lean.step(clamp(pose.turnRate * speed * WEIGHT.lean, WEIGHT.maxLean), dt); // out of the bend
    body.rotation.x = dive.step(clamp(-push * WEIGHT.dive, WEIGHT.maxDive), dt); // nose up on power, down on the brakes
    body.position.y = clamp(bounce.step(0, dt), WEIGHT.maxDip) - (damage === DAMAGE.wreck ? WRECK_SINK : 0);
    const rattle = Math.sin(time * 31) * BUMPER.rattle * Math.min(1, Math.abs(speed) / 10);
    bumper.rotation.z = damage === DAMAGE.broken ? BUMPER.hangs + rattle : 0;
  }

  function burn(pose, dt) {
    time += dt;
    flames.visible = pose.boostTime > 0;
    flames.scale.set(1, 1, 1 + Math.sin(time * 70) * 0.25);
  }

  return {
    group,
    /** colours: { paint, stripe }. */
    repaint(colours) {
      wear.repaint(paint, colours.paint);
      wear.repaint(stripe, colours.stripe);
    },
    /** The car came down at this many m/s: the body sinks on its springs. */
    land(strength) { bounce.speed -= strength * WEIGHT.landingDip; },
    /** level: one of DAMAGE. */
    showDamage(level) {
      if (level === damage) return;
      damage = level;
      wear.show(level);
      bumper.visible = level !== DAMAGE.wreck;
      wheels.forEach((wheel, i) => { wheel.visible = level !== DAMAGE.wreck || i === 0; }); // the others fly off
    },
    /** pose: the car as it stands in this frame, between two simulation steps. flip: radians it is rolled over. */
    show(pose, dt, flip) {
      const speed = forwardSpeed(pose);
      const aside = Math.sin(flip) * MIDDLE;
      group.position.set(pose.x + Math.cos(pose.yaw) * aside, pose.y + (1 - Math.cos(flip)) * MIDDLE, pose.z - Math.sin(pose.yaw) * aside);
      group.rotation.set(pose.pitch, pose.yaw, pose.roll + flip);
      moveBody(pose, speed, dt);
      burn(pose, dt);
      wheels.forEach((wheel, i) => {
        wheel.rotation.x += (speed / WHEEL.radius) * dt;
        if (i < 2) wheel.rotation.y = pose.steer * WHEEL.turn - pose.driftSide * DRIFT_COUNTER_STEER;
      });
    },
    /** Frees the graphics chip's memory: another car takes this one's place. */
    dispose() {
      group.traverse(({ geometry, material }) => {
        geometry?.dispose();
        material?.dispose();
      });
    },
  };
}
