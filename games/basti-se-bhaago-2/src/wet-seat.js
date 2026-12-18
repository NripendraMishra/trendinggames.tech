// What she leaves on the back seat: the wet shape of somebody who sat there, drops on the vinyl, and water falling from its edge.
// In the car's own space; the seat itself is in art/props.py (BenchBase, BenchBack).
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import { createRandom } from './random.js';
import { DROPS } from './plots.js';

const X = 0.1; // where she sat
const SEAT = { at: [X, 0.501, 1.0], size: [0.95, 0.47], tilt: 0.105 };
const BACK = { at: [X, 0.8, 1.252], size: [0.6, 0.52], tilt: 0.244 };
const WATER = { // a pool on the seat, part metal: plain water would only be a black hole here. The back is soaked cloth
  pool: { color: '#45464a', roughness: 0.1, metalness: 0.6, bumpScale: 2.2 },
  soaked: { color: '#0e0a07', roughness: 0.42, metalness: 0, bumpScale: 1 },
};
const BEADS = 70;
const EDGE = { x: X + 0.03, y: 0.5, z: 0.765, floor: 0.06 };
const SWELLS = 0.5; // seconds that a drop hangs there before it lets go
const PIXELS = 256;

/** Returns { group, update(age) }. age: seconds into the shot that shows it, or null. */
export function createWetSeat() {
  const group = new THREE.Group();
  const random = createRandom(17);
  const seat = patch(SEAT.size, paintSeat(), WATER.pool);
  seat.position.set(...SEAT.at);
  seat.rotation.x = -Math.PI / 2 + SEAT.tilt;
  const back = patch(BACK.size, paintBack(), WATER.soaked);
  back.position.set(...BACK.at);
  back.rotation.set(BACK.tilt, Math.PI, 0, 'YXZ');
  const water = new THREE.MeshStandardMaterial({ color: '#8d99a6', roughness: 0.06, metalness: 0.7, transparent: true, opacity: 0.6 });
  seat.add(createBeads(random, water));
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 10, 8), water);
  group.add(seat, back, drop);

  function update(age) {
    drop.visible = age !== null;
    if (age === null) return;
    const since = (age - DROPS.first + DROPS.every) % DROPS.every; // since the last one let go
    const next = (since - DROPS.every + SWELLS) / SWELLS; // above 0: the next one is hanging at the edge
    const fallen = since / DROPS.falls;
    drop.visible = next > 0 || fallen < 1;
    drop.position.set(EDGE.x, next > 0 ? EDGE.y : EDGE.y - (EDGE.y - EDGE.floor) * fallen ** 2, EDGE.z);
    drop.scale.set(1, next > 0 ? next : 1.5, 1);
  }
  update(null);
  return { group, update };
}

function createBeads(random, water) {
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6), water, BEADS);
  const at = new THREE.Object3D();
  for (let i = 0; i < BEADS; i++) {
    const [angle, far, size] = [random() * 6.28, 0.45 + random() * 0.6, 0.002 + random() ** 3 * 0.007];
    at.position.set(Math.cos(angle) * far * SEAT.size[0] * 0.5, Math.sin(angle) * far * SEAT.size[1] * 0.46, 0.001);
    at.scale.set(size, size * (0.8 + random() * 0.4), size * 0.45);
    at.updateMatrix();
    beads.setMatrixAt(i, at.matrix);
  }
  return beads;
}

function patch([wide, long], { shape, bumps }, water) {
  return new THREE.Mesh(new THREE.PlaneGeometry(wide, long), new THREE.MeshStandardMaterial({ ...water, map: shape, bumpMap: bumps, transparent: true, depthWrite: false }));
}

const paintSeat = () => paint([[0.5, 0.42, 0.3], [0.34, 0.66, 0.17], [0.66, 0.66, 0.17], [0.34, 0.84, 0.13], [0.65, 0.84, 0.13]], 1);
const paintBack = () => paint([[0.5, 0.3, 0.13], [0.44, 0.5, 0.17], [0.58, 0.52, 0.17], [0.4, 0.78, 0.17], [0.62, 0.8, 0.17]], 3.2);

/** Pools that run into each other, with the ragged edge of water on cloth. pools: [x, y, radius], the picture's size being 1. runs: how many times longer than wide the edge is torn: it ran down the back. */
function paint(pools, runs) {
  const shape = canvas();
  const bumps = canvas();
  const [water, ripples] = [shape, bumps].map((draw) => draw.createImageData(PIXELS, PIXELS));
  const noise = new ImprovedNoise();
  const rough = (x, y, scale) => noise.noise(x * scale, y * scale, 3.7) + noise.noise(x * scale * 2.3, y * scale * 2.3, 9.1) * 0.5;
  for (let j = 0; j < PIXELS; j++) {
    for (let i = 0; i < PIXELS; i++) {
      const [x, y, k] = [i / PIXELS, j / PIXELS, (j * PIXELS + i) * 4];
      const depth = pools.reduce((sum, [px, py, r]) => sum + (r * r) / ((x - px) ** 2 + (y - py) ** 2 + 0.002), 0) + rough(x * runs, y, 9) * 0.55;
      const toRim = Math.min(x, y, 1 - x, 1 - y); // none of it is cut off by the picture's edge
      const wet = THREE.MathUtils.smoothstep(depth, 1.5, 1.75) * 0.5 + THREE.MathUtils.smoothstep(depth, 1.9, 2.7) * 0.36;
      const tone = 128 + rough(x, y, 14) * 46 + THREE.MathUtils.smoothstep(depth, 1.5, 2) * 60;
      water.data.set([255, 255, 255, 255 * wet * THREE.MathUtils.smoothstep(toRim, 0, 0.06)], k);
      ripples.data.set([tone, tone, tone, 255], k);
    }
  }
  shape.putImageData(water, 0, 0);
  bumps.putImageData(ripples, 0, 0);
  return { shape: new THREE.CanvasTexture(shape.canvas), bumps: new THREE.CanvasTexture(bumps.canvas) };
}

function canvas() {
  const one = document.createElement('canvas');
  one.width = one.height = PIXELS;
  return one.getContext('2d');
}
