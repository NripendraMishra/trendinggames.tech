// Blasts, paint splashes, tyre knocks and pickups, drawn from the list of what happened in each step.
import * as THREE from 'three';
import { createParticles } from './particles.js';
import { ITEMS } from './items.js';
import { THEME } from './theme.js';

const SPLATS = 14; // paint patches on the ground, the oldest making way
const WAVE_TIME = 0.4; // seconds
const spread = (reach) => (Math.random() - 0.5) * 2 * reach;
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** A lumpy round patch, one metre in radius, with drops round it. */
function splatShape() {
  const lumps = 26;
  const outline = Array.from({ length: lumps }, (_, i) => {
    const angle = (i / lumps) * Math.PI * 2;
    const reach = 0.62 + (i % 2) * 0.16 + Math.sin(i * 2.7) * 0.14;
    return new THREE.Vector2(Math.cos(angle) * reach, Math.sin(angle) * reach);
  });
  const blob = new THREE.Shape();
  blob.setFromPoints(new THREE.SplineCurve([...outline, outline[0]]).getPoints(90));
  const drops = [[0.95, 0.1, 0.09], [-0.8, 0.6, 0.11], [0.2, -1, 0.08], [0.55, 0.85, 0.07], [-0.95, -0.35, 0.07]].map(([x, y, size]) => {
    const drop = new THREE.Shape();
    drop.absarc(x, y, size, 0, Math.PI * 2);
    return drop;
  });
  return new THREE.ShapeGeometry([blob, ...drops]).rotateX(-Math.PI / 2);
}

function createSplats() {
  const shape = splatShape();
  const group = new THREE.Group();
  let next = 0;
  for (let i = 0; i < SPLATS; i++) {
    const splat = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -3 }));
    splat.receiveShadow = true;
    splat.visible = false;
    group.add(splat);
  }
  return {
    group,
    add({ x, y, z }, colour) {
      const splat = group.children[next % SPLATS];
      splat.visible = true;
      splat.material.color.set(colour);
      splat.position.set(x, y + 0.04 + (next % SPLATS) * 0.002, z); // a hair apart, or two on one spot flicker
      splat.rotation.y = Math.random() * 6;
      splat.scale.setScalar(ITEMS.paint.reach * 0.85);
      next++;
    },
  };
}

/** A ring that rushes out along the ground from a blast. */
function createWave() {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#fff3c0', transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  );
  let age = WAVE_TIME;
  mesh.visible = false;
  return {
    mesh,
    start({ x, y, z }) {
      mesh.position.set(x, y + 0.15, z);
      age = 0;
    },
    step(dt) {
      age += dt;
      mesh.visible = age < WAVE_TIME;
      const share = age / WAVE_TIME;
      mesh.scale.setScalar(1 + ITEMS.barrel.reach * Math.sqrt(Math.min(1, share)));
      mesh.material.opacity = 0.9 * (1 - share);
    },
  };
}

export function createFightEffects() {
  const puffs = createParticles({
    geometry: new THREE.IcosahedronGeometry(0.5, 1), material: new THREE.MeshLambertMaterial({ emissive: '#555555' }),
    count: 90, gravity: -2, drag: 3,
  });
  const bits = createParticles({
    geometry: new THREE.BoxGeometry(0.2, 0.2, 0.2), material: new THREE.MeshBasicMaterial(), count: 160, gravity: 18, drag: 0.5,
  });
  const splats = createSplats();
  const wave = createWave();
  const group = new THREE.Group();
  group.add(puffs.mesh, bits.mesh, splats.group, wave.mesh);

  function scatter({ x, y, z }, { count, speed, lift, size, colours }) {
    for (let i = 0; i < count; i++) {
      bits.spawn({
        x, y: y + 0.3, z, vx: spread(speed), vy: lift * (0.4 + Math.random()), vz: spread(speed),
        size: size * (0.6 + Math.random() * 0.8), life: 0.45 + Math.random() * 0.4, colour: pick(colours),
      });
    }
  }

  function explode(event) {
    wave.start(event);
    for (let i = 0; i < 26; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 12;
      puffs.spawn({
        x: event.x, y: event.y + 0.5, z: event.z,
        vx: Math.cos(angle) * speed, vy: 2 + Math.random() * 8, vz: Math.sin(angle) * speed,
        size: 1.6 + Math.random() * 2, life: 0.4 + Math.random() * 0.5, colour: THEME.blast[i % THEME.blast.length],
      });
    }
    scatter(event, { count: 30, speed: 14, lift: 11, size: 1.3, colours: THEME.blast });
  }

  function pop(fighter, count, colours) {
    scatter({ ...fighter.car, y: fighter.car.y + 1 }, { count, speed: 7, lift: 6, size: 1.1, colours });
  }

  function splash(event) {
    const colour = pick(THEME.paints);
    splats.add({ ...event, y: event.y - ITEMS.paint.radius }, colour);
    scatter(event, { count: 34, speed: 8, lift: 8, size: 1.5, colours: [colour] });
  }

  const reactions = {
    burst: (event) => (event.item === 'barrel' ? explode(event) : splash(event)),
    wreck: explode,
    bounce: (event) => scatter(event, { count: 6, speed: 4, lift: 4, size: 0.7, colours: THEME.hitSparks }),
    gone: (event) => scatter(event, { count: 10, speed: 5, lift: 5, size: 1, colours: [THEME.items[event.item], '#ffffff'] }),
    block: ({ fighter }) => pop(fighter, 24, [THEME.shield, '#ffffff']),
    return: ({ fighter }) => pop(fighter, 30, ['#ffffff', ...THEME.boostFlame]),
    pickup: ({ box }) => scatter({ ...box, y: box.y + 1 }, { count: 16, speed: 5, lift: 7, size: 1, colours: [THEME.items[box.item], '#ffffff'] }),
  };

  return {
    group,
    /** After every simulation step. */
    notice(events) {
      for (const event of events) reactions[event.type]?.(event);
    },
    step(dt) {
      puffs.step(dt);
      bits.step(dt);
      wave.step(dt);
    },
  };
}
