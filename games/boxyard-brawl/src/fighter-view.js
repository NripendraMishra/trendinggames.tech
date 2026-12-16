// What shows on a fighter besides the car itself: the shield bubble, paint on the body and the magnet's beam.
import * as THREE from 'three';
import { damageLevel } from './car-damage.js';
import { createCarView } from './car-view.js';
import { flipAngle } from './helpless.js';
import { THEME } from './theme.js';

const SHIELD_WARNING = 1.2; // seconds left from which the bubble blinks

function createShield() {
  return new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.25, 3).scale(0.95, 0.72, 1.1).translate(0, 0.9, 0),
    new THREE.MeshStandardMaterial({
      color: THEME.shield, emissive: THEME.shield, emissiveIntensity: 0.4, transparent: true, opacity: 0.3, roughness: 0.1, depthWrite: false,
    }),
  );
}

/** Blobs of paint over the roof, bonnet and sides. */
function createPaintCoat() {
  const spots = [
    [0.2, 1.62, -0.1, 0.5], [-0.35, 1.6, -0.5, 0.35], [0.3, 1.04, 1.05, 0.5], [-0.4, 1.04, 0.8, 0.4],
    [0.9, 0.85, 0.1, 0.4], [-0.9, 0.85, -0.1, 0.45], [0.1, 1.0, -1.4, 0.4], [0.5, 1.35, 0.45, 0.3],
  ];
  const coat = new THREE.Group();
  spots.forEach(([x, y, z, size], i) => {
    const blob = new THREE.Mesh(
      new THREE.SphereGeometry(size, 12, 8),
      new THREE.MeshStandardMaterial({ color: THEME.paints[i % THEME.paints.length], roughness: 0.2 }),
    );
    blob.scale.set(Math.abs(x) > 0.8 ? 0.2 : 1, Math.abs(x) > 0.8 ? 1 : 0.2, 1); // flat against the side or the top
    blob.position.set(x, y, z);
    coat.add(blob);
  });
  return coat;
}

function createBeam() {
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.22, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), // 1 m along +z
    new THREE.MeshBasicMaterial({ color: THEME.magnetBeam, transparent: true, opacity: 0.75 }),
  );
  beam.visible = false;
  return beam;
}

/** Without a car until dress() gives it one. */
export function createFighterView(fighter) {
  let carView = null;
  let shownLook = '';
  const shield = createShield();
  const coat = createPaintCoat();
  const beam = createBeam();
  const group = new THREE.Group();
  group.add(beam);
  let time = 0;

  function showBeam(pose) {
    beam.visible = Boolean(fighter.pull);
    if (!beam.visible) return;
    const { car } = fighter.pull.by;
    beam.position.set(pose.x, pose.y + 0.9, pose.z);
    beam.lookAt(car.x, car.y + 0.9, car.z);
    const wobble = 1 + Math.sin(time * 40) * 0.3;
    beam.scale.set(wobble, wobble, Math.hypot(car.x - pose.x, car.y - pose.y, car.z - pose.z));
  }

  return {
    group,
    /** The car of another driver, { kit, colours } as in cast.js; the same one stays as it is. */
    dress({ kit, colours }) {
      const look = JSON.stringify([kit, colours]);
      if (look === shownLook) return;
      shownLook = look;
      if (carView) {
        carView.group.remove(shield, coat); // these are kept
        group.remove(carView.group);
        carView.dispose();
      }
      carView = createCarView(colours, kit);
      carView.group.add(shield, coat);
      group.add(carView.group);
    },
    land(strength) { carView.land(strength); },
    show(pose, dt) {
      time += dt;
      carView.showDamage(damageLevel(fighter));
      carView.show(pose, dt, flipAngle(fighter.flipTime));
      carView.group.visible = fighter.safeTime <= 0 || Math.sin(time * 30) > -0.3; // a new car flickers while it is safe
      const isBlinking = fighter.shieldTime < SHIELD_WARNING && Math.sin(time * 25) < 0;
      shield.visible = fighter.shieldTime > 0 && !isBlinking;
      shield.rotation.y = time;
      coat.visible = fighter.paintTime > 0;
      showBeam(pose);
    },
  };
}
