// The containers: one closed and one open shape with real ribs, drawn many times over in the theme's colours.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONTAINER, YARD_HALF } from './arena.js';
import { THEME } from './theme.js';

const { length, width, height, wall } = CONTAINER;
const RIB = { size: 0.42, gap: 0.8, depth: 0.09 };
const FRAME = 0.28;
// shades multiply the container's own colour
const SHADE = { panel: 0.94, rib: 1.08, frame: 0.76, inside: 0.55, bar: 1.5 };

function part(sizeX, sizeY, sizeZ, x, y, z, shade) {
  const geometry = new THREE.BoxGeometry(sizeX, sizeY, sizeZ).translate(x, y, z);
  const colours = new Float32Array(geometry.attributes.position.count * 3).fill(shade);
  return geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}

function frameParts() {
  const parts = [];
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      parts.push(part(FRAME, height, FRAME, x * (length / 2 - FRAME / 2), height / 2, z * (width / 2 - FRAME / 2), SHADE.frame));
    }
  }
  for (const z of [-1, 1]) {
    const edge = z * (width / 2 - FRAME / 2);
    parts.push(part(length, FRAME, FRAME, 0, height - FRAME / 2, edge, SHADE.frame));
    parts.push(part(length, FRAME, FRAME, 0, FRAME / 2, edge, SHADE.frame));
  }
  for (const x of [-1, 1]) {
    parts.push(part(FRAME, FRAME, width, x * (length / 2 - FRAME / 2), height - FRAME / 2, 0, SHADE.frame));
  }
  return parts;
}

/** sides: which of the long sides get ribs. */
function sideRibs(sides = [-1, 1]) {
  const parts = [];
  const reach = length / 2 - FRAME - RIB.gap / 2;
  for (let x = -reach; x <= reach + 0.01; x += RIB.gap) {
    for (const z of sides) {
      const surface = z * (width / 2 - 0.12);
      parts.push(part(RIB.size, height - FRAME * 2, RIB.depth, x, height / 2, surface + (z * RIB.depth) / 2, SHADE.rib));
    }
    parts.push(part(RIB.size, 0.05, width - FRAME * 2, x, height - 0.03, 0, SHADE.rib)); // roof
  }
  return parts;
}

function doorParts() {
  const parts = [];
  for (const x of [-1, 1]) {
    const face = x * (length / 2 - 0.08);
    for (const z of [-1, 1]) parts.push(part(0.1, height - 0.7, width / 2 - 0.42, face, height / 2, z * 0.86, SHADE.rib));
    for (const z of [-1.25, -0.45, 0.45, 1.25]) parts.push(part(0.09, height - 0.6, 0.09, face + x * 0.08, height / 2, z, SHADE.bar));
  }
  return parts;
}

// Each container is a plain core, which casts the shadow, and its trim, which doesn't: the ribs would cost the
// graphics chip a lot in the shadow map and change nothing to be seen there.
function closedShapes() {
  return {
    core: part(length - 0.24, height - 0.1, width - 0.24, 0, height / 2, 0, SHADE.panel),
    trim: mergeGeometries([...frameParts(), ...sideRibs(), ...doorParts()]),
  };
}

/** The wall round the yard is only ever seen from inside: no ribs behind, no doors. */
const wallShapes = () => ({ core: closedShapes().core, trim: mergeGeometries([...frameParts(), ...sideRibs([-1])]) });

function openShapes() {
  const inner = width / 2 - wall;
  const parts = [part(length, 0.12, width - 0.24, 0, height - 0.12, 0, SHADE.panel)];
  for (const z of [-1, 1]) {
    parts.push(part(length - 0.1, height - 0.1, wall - 0.12, 0, height / 2, z * (inner + (wall - 0.12) / 2), SHADE.inside));
  }
  // the floor is only painted on: no step to drive over
  const floor = part(length, 0.02, inner * 2, 0, 0.02, 0, SHADE.frame);
  return { core: mergeGeometries(parts), trim: mergeGeometries([floor, ...frameParts(), ...sideRibs()]) };
}

/** The border: a wall of closed containers round the yard, two or three high. */
function borderSpots() {
  const spots = [];
  const middle = YARD_HALF + width / 2;
  for (let side = 0; side < 4; side++) {
    const yaw = (side * Math.PI) / 2;
    const count = Math.ceil((YARD_HALF + width) * 2 / length);
    for (let i = 0; i < count; i++) {
      const along = (i - (count - 1) / 2) * length;
      const levels = (i * 5 + side * 3) % 4 === 0 ? 3 : 2;
      for (let level = 0; level < levels; level++) {
        spots.push({
          x: Math.sin(yaw) * middle + Math.cos(yaw) * along,
          y: level * height,
          z: Math.cos(yaw) * middle - Math.sin(yaw) * along,
          yaw,
        });
      }
    }
  }
  return spots;
}

function createInstances(geometry, spots, material, colourOffset, castsShadow) {
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
  const palette = THEME.containers.map((colour) => new THREE.Color(colour));
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const size = new THREE.Vector3(1, 1, 1);
  const matrix = new THREE.Matrix4();
  spots.forEach((spot, i) => {
    turn.setFromAxisAngle(up, spot.yaw);
    mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(spot.x, spot.y, spot.z), turn, size));
    mesh.setColorAt(i, palette[(i * 5 + Math.floor(i / 6) + colourOffset) % palette.length]);
  });
  mesh.castShadow = castsShadow;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export function createContainerView(arena) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const stacked = (containers) =>
    containers.flatMap(({ x, z, yaw, levels }) =>
      Array.from({ length: levels }, (_, level) => ({ x, z, yaw, y: level * height })));
  const closed = stacked(arena.containers.filter((container) => !container.isOpen));
  const open = stacked(arena.containers.filter((container) => container.isOpen));
  const group = new THREE.Group();
  const add = ({ core, trim }, spots, colourOffset) => group.add(
    createInstances(core, spots, material, colourOffset, true),
    createInstances(trim, spots, material, colourOffset, false),
  );
  add(closedShapes(), closed, 0);
  add(wallShapes(), borderSpots(), 2);
  add(openShapes(), open, 1);
  return group;
}
