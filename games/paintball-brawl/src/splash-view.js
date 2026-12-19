// Where paint lands: a quick burst, and drops that fly off and fall.
import * as THREE from 'three';
import { createBlobs } from './blobs.js';

const MOST = { bursts: 60, drops: 420 };
const BURST = { time: 0.2, radius: 0.28 }; // seconds, metres
const DROP = { time: [0.3, 0.6], radius: [0.03, 0.075], speed: [1.5, 5], rise: 2, gravity: 15 };

const between = ([least, most]) => least + (most - least) * Math.random();
const UP = { x: 0, y: 1, z: 0 };

export function createSplashView() {
  const bursts = createBlobs(MOST.bursts);
  const drops = createBlobs(MOST.drops);
  const group = new THREE.Group();
  group.add(bursts.mesh, drops.mesh);
  const stand = new THREE.Object3D();
  let liveBursts = []; // { x, y, z, colour, size, age }
  let liveDrops = []; // { x, y, z, vx, vy, vz, colour, radius, time, age }

  const createDrop = ({ x, y, z, colour }, away) => {
    const speed = between(DROP.speed);
    const aside = () => (Math.random() - 0.5) * 1.6;
    return {
      x, y, z, colour, age: 0, time: between(DROP.time), radius: between(DROP.radius),
      vx: (away.x + aside()) * speed, vy: (away.y + aside()) * speed + DROP.rise, vz: (away.z + aside()) * speed,
    };
  };

  function moveDrop(drop, dt) {
    drop.age += dt;
    drop.vy -= DROP.gravity * dt;
    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;
    drop.z += drop.vz * dt;
  }

  return {
    group,
    /** away: the direction off the surface; size: 1 = one ball of paint. */
    splash(spot, { away = UP, size = 1, dropCount = 6 } = {}) {
      liveBursts.push({ ...spot, size, age: 0 });
      for (let i = 0; i < dropCount; i++) liveDrops.push(createDrop(spot, away));
    },
    show(dt) {
      for (const burst of liveBursts) burst.age += dt;
      liveBursts = liveBursts.filter(({ age }) => age < BURST.time).slice(-MOST.bursts);
      liveBursts.forEach(({ x, y, z, colour, size, age }, i) => {
        stand.position.set(x, y, z);
        stand.scale.setScalar(BURST.radius * size * Math.sin((age / BURST.time) * Math.PI * 0.85 + 0.3));
        bursts.put(i, stand, colour);
      });
      bursts.finish(liveBursts.length);

      for (const drop of liveDrops) moveDrop(drop, dt);
      liveDrops = liveDrops.filter(({ age, time, y }) => age < time && y > 0).slice(-MOST.drops);
      liveDrops.forEach(({ x, y, z, colour, radius, age, time }, i) => {
        stand.position.set(x, y, z);
        stand.scale.setScalar(radius * Math.min(1, (1 - age / time) * 2));
        drops.put(i, stand, colour);
      });
      drops.finish(liveDrops.length);
    },
  };
}
