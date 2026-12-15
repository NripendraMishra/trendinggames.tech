// The night sky (horror only): a dim moon, a few stars, and a faint glow low over the horizon, so the far trees
// and roofs stand out black against it. All of it moves with the eye, so it is always far away, and none of it
// is fogged; it is drawn before the world, which then covers it.
import * as THREE from 'three';
import { seededRandom } from './random.js';

export const MOON_DIRECTION = new THREE.Vector3(-0.4, 0.32, -0.85).normalize(); // ~18° up (the view reaches 30°), ahead-left at the start
const DISTANCE = 150; // metres: inside the camera's far plane (200)
const MOON = { radius: 7, sides: 10, colour: '#c8ccbc' };
const STARS = { count: 160, colour: '#8a8e9c', lowest: 0.15 }; // lowest: the stars start this far up (0 = horizon)
const GLOW = { below: -20, top: 45, segments: 24 }; // metres above the eye where the horizon glow fades out

/** horizon, sky: the colours low over the horizon and higher up. Returns { group, update(eye) }. */
export function createNightSky(horizon, sky) {
  const group = new THREE.Group();
  group.add(horizonGlow(horizon, sky), moon(), stars());
  for (const child of group.children) child.renderOrder = -2; // under the under-ground (-1) and everything else
  return { group, update: (eye) => group.position.copy(eye) };
}

function unfogged(material) {
  material.fog = false;
  material.depthWrite = false;
  return material;
}

// an open cylinder round the eye, its colour going from the glow at the bottom to the sky at the top
function horizonGlow(horizon, sky) {
  const height = GLOW.top - GLOW.below;
  const geometry = new THREE.CylinderGeometry(DISTANCE, DISTANCE, height, GLOW.segments, 1, true);
  geometry.translate(0, GLOW.below + height / 2, 0);
  const low = new THREE.Color(horizon);
  const high = new THREE.Color(sky);
  const positions = geometry.attributes.position;
  const colours = [];
  for (let i = 0; i < positions.count; i++) {
    const t = Math.max(0, positions.getY(i)) / GLOW.top; // the glow holds below the horizon
    const colour = low.clone().lerp(high, t);
    colours.push(colour.r, colour.g, colour.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const material = unfogged(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
  return new THREE.Mesh(geometry, material);
}

function moon() {
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(MOON.radius, MOON.sides),
    unfogged(new THREE.MeshBasicMaterial({ color: MOON.colour })),
  );
  mesh.position.copy(MOON_DIRECTION).multiplyScalar(DISTANCE * 0.95); // in front of the glow
  mesh.lookAt(0, 0, 0);
  return mesh;
}

function stars() {
  const random = seededRandom(4242);
  const positions = [];
  for (let i = 0; i < STARS.count; i++) {
    const turn = random() * Math.PI * 2;
    const up = STARS.lowest + random() * (1 - STARS.lowest); // sine of the height angle
    const across = Math.sqrt(1 - up * up);
    const radius = DISTANCE * 0.97;
    positions.push(Math.cos(turn) * across * radius, up * radius, Math.sin(turn) * across * radius);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = unfogged(new THREE.PointsMaterial({ color: STARS.colour, size: 1, sizeAttenuation: false }));
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}
