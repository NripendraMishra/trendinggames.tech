// Blasts, paint splashes, tyre knocks and pickups, drawn from the list of what happened in each step.
import * as THREE from 'three';
import { createGroundMarks } from './ground-marks.js';
import { createParticles } from './particles.js';
import { groundHeightAt } from './collisions.js';
import { ITEMS, isRocket } from './items.js';
import { THEME } from './theme.js';

const WAVE_TIME = 0.4; // seconds
const HARD_BUMP = 6; // m/s: a nudge throws no sparks
const spread = (reach) => (Math.random() - 0.5) * 2 * reach;
const pick = (list) => list[Math.floor(Math.random() * list.length)];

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
      mesh.scale.setScalar(1 + ITEMS.boom.reach * 1.3 * Math.sqrt(Math.min(1, share)));
      mesh.material.opacity = 0.9 * (1 - share);
    },
  };
}

/** glow: where the flashes shine. */
export function createFightEffects(arena, glow) {
  const puffs = createParticles({
    geometry: new THREE.IcosahedronGeometry(0.5, 1), material: new THREE.MeshLambertMaterial({ emissive: '#555555' }),
    count: 90, gravity: -2, drag: 3,
  });
  const bits = createParticles({
    geometry: new THREE.BoxGeometry(0.2, 0.2, 0.2), material: new THREE.MeshBasicMaterial(), count: 160, gravity: 18, drag: 0.5,
  });
  const splats = createGroundMarks({ count: 14, size: ITEMS.paint.reach * 0.85, lift: 0.045 });
  const burns = createGroundMarks({ count: 12, size: 3.4, lift: 0.02, opacity: 0.6, roughness: 1 });
  const wave = createWave();
  const group = new THREE.Group();
  group.add(puffs.mesh, bits.mesh, splats.group, burns.group, wave.mesh);

  function scatter({ x, y, z }, { count, speed, lift, size, colours }) {
    for (let i = 0; i < count; i++) {
      bits.spawn({
        x, y: y + 0.3, z, vx: spread(speed), vy: lift * (0.4 + Math.random()), vz: spread(speed),
        size: size * (0.6 + Math.random() * 0.8), life: 0.45 + Math.random() * 0.4, colour: pick(colours),
      });
    }
  }

  const groundUnder = ({ x, y, z }) => groundHeightAt(arena, x, z, y + 0.1);

  function explode(event) {
    wave.start(event);
    const { x, y, z } = event;
    const [light, , fire] = THEME.blast;
    glow.flash({ x, y: y + 1.2, z }, light, 13, 0.8, 0.14);
    glow.flash({ x, y: y + 1.5, z }, fire, 11, 0.5, 0.5);
    burns.add({ x, y: groundUnder(event), z }, THEME.soot);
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
    glow.flash(event, colour, 7, 0.4, 0.22);
    scatter(event, { count: 34, speed: 8, lift: 8, size: 1.5, colours: [colour] });
  }

  /** A ring of smoke under a car that is shot into the air. */
  function liftOff({ x, y, z }) {
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      puffs.spawn({
        x, y: y + 0.3, z, vx: Math.cos(angle) * 9, vy: 1 + Math.random() * 3, vz: Math.sin(angle) * 9,
        size: 1 + Math.random(), life: 0.5 + Math.random() * 0.3, colour: i % 3 ? '#ffffff' : THEME.items.sky,
      });
    }
  }

  function ram(event) {
    scatter(event, { count: 40, speed: 13, lift: 10, size: 1.3, colours: [...THEME.hitSparks, THEME.items.turbo] });
    glow.flash({ ...event, y: event.y + 1 }, THEME.hitSparks[1], 10, 0.7, 0.2);
    for (let i = 0; i < 10; i++) {
      puffs.spawn({ x: event.x, y: event.y + 0.6, z: event.z, vx: spread(7), vy: 2 + Math.random() * 4, vz: spread(7), size: 1.2 + Math.random(), life: 0.6, colour: THEME.blast[i % 4] });
    }
  }

  function spark({ fighter, item }) {
    const spot = { ...fighter.car, y: fighter.car.y + 1 };
    glow.flash(spot, THEME.items[item], 5, 0.5, 0.2);
    if (item === 'tyre') pop(fighter, 18, THEME.hitSparks);
    if (isRocket(item)) pop(fighter, 26, [THEME.items[item], '#ffffff', ...THEME.hitSparks]);
    if (item === 'sky') liftOff(fighter.car);
  }

  function crash({ strength, fighters: [one, other] }) {
    if (strength < HARD_BUMP) return;
    const spot = { x: (one.car.x + other.car.x) / 2, y: one.car.y + 0.6, z: (one.car.z + other.car.z) / 2 };
    scatter(spot, { count: Math.min(26, Math.round(strength * 1.4)), speed: 9, lift: 7, size: 0.8, colours: THEME.hitSparks });
    glow.flash(spot, THEME.hitSparks[1], 4, 0.45, 0.14);
  }

  const reactions = {
    hit: spark,
    bump: crash,
    burst: (event) => (event.item === 'boom' ? explode(event) : splash(event)),
    wreck: explode,
    crash: ram,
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
