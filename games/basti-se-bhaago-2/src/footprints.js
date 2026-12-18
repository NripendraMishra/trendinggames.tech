// The pictures of her wet footprints on the road: the rules are in trails.js. One mesh for each trail, of which as many
// prints are drawn as there are steps so far.
import * as THREE from 'three';
import { TRAIL } from './trails.js';

// metres: larger than life, and drawn out along the road like the words painted on one. From the driver's seat they look right
const PRINT = { length: 1.15, width: 2.5 };
const FROM_EDGE = 0.75; // metres of road left free at each end of a trail
const APART = 0.45; // metres between the line of her left feet and that of her right
const UP = 0.07; // metres over the road's sides: its middle is that much higher

/** Returns { group, update() }. road: the one the trails lie on. */
export function createFootprints(road, trails) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    map: printTexture(), transparent: true, depthWrite: false, roughness: 0.22, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const meshes = trails.map((trail) => {
    const mesh = new THREE.Mesh(trailGeometry(road, trail), material);
    mesh.receiveShadow = true;
    group.add(mesh);
    return { mesh, trail };
  });
  const update = () => meshes.forEach(({ mesh, trail }) => mesh.geometry.setDrawRange(0, trail.shown * 6));
  return { group, update };
}

/** She sets out on the side her toes point to, and walks away from there. */
function trailGeometry(road, { s, side }) {
  const reach = road.halfWidthAt(s) - FROM_EDGE;
  const [positions, uvs, index] = [[], [], []];
  for (let i = 0; i < TRAIL.steps; i++) {
    const offset = side * reach * (1 - (2 * i) / (TRAIL.steps - 1));
    const foot = i % 2 ? 1 : -1;
    for (const [along, across, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { // v: 1 at the toes
      const at = road.at(s + foot * APART + (along * PRINT.width) / 2, offset + (side * across * PRINT.length) / 2);
      positions.push(at.x, at.y + UP, at.z);
      uvs.push(foot > 0 ? u : 1 - u, v);
    }
    const a = i * 4;
    if (side > 0) index.push(a, a + 2, a + 1, a, a + 3, a + 2);
    else index.push(a, a + 1, a + 2, a, a + 2, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** One bare foot, toes up: pale mud, wet. */
function printTexture() {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [128, 256];
  const draw = canvas.getContext('2d');
  const blot = (x, y, wide, high, turn = 0) => {
    draw.beginPath();
    draw.ellipse(x, y, wide, high, turn, 0, Math.PI * 2);
    draw.fill();
  };
  draw.fillStyle = '#b9b19d';
  blot(62, 214, 27, 34); // heel
  blot(76, 150, 19, 50, 0.08); // the outer edge: the arch leaves no mark
  blot(62, 98, 38, 30, -0.2); // ball
  for (const [x, y, size] of [[30, 48, 15], [56, 38, 11], [76, 43, 10], [93, 53, 9], [106, 68, 8]]) blot(x, y, size * 0.85, size * 1.2);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
