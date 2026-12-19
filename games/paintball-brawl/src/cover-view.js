// The low cover: bright crates and striped barriers, each kind drawn in one go.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BARRIER, CRATE } from './arena.js';
import { paint } from './painted-parts.js';
import { THEME } from './theme.js';

// shades multiply the crate's own colour
const shade = (value) => new THREE.Color(value, value, value);
const SHADE = { panel: shade(0.72), frame: shade(1.05), cross: shade(0.95) };

function crateShape() {
  const half = CRATE / 2;
  const bar = 0.17;
  const edge = half - bar / 2;
  const parts = [paint(new THREE.BoxGeometry(CRATE - 0.1, CRATE - 0.1, CRATE - 0.1), SHADE.panel)];
  for (const a of [-edge, edge]) {
    for (const b of [-edge, edge]) {
      parts.push(
        paint(new THREE.BoxGeometry(CRATE, bar, bar).translate(0, a, b), SHADE.frame),
        paint(new THREE.BoxGeometry(bar, CRATE, bar).translate(a, 0, b), SHADE.frame),
        paint(new THREE.BoxGeometry(bar, bar, CRATE).translate(a, b, 0), SHADE.frame),
      );
    }
  }
  for (const turn of [0, 1, 2, 3]) { // a slanted board on each side
    parts.push(paint(new THREE.BoxGeometry(CRATE * 1.22, bar, 0.05).rotateZ(Math.PI / 4).translate(0, 0, half - 0.035).rotateY((turn * Math.PI) / 2), SHADE.cross));
  }
  return mergeGeometries(parts).translate(0, half, 0);
}

function barrierShape() {
  const { length, width, height } = BARRIER;
  const stripes = 6;
  const profile = new THREE.Shape([[-width / 2, 0], [width / 2, 0], [width / 2, 0.28], [width / 4, 0.5], [width / 4, height], [-width / 4, height], [-width / 4, 0.5], [-width / 2, 0.28]].map(([x, y]) => new THREE.Vector2(x, y)));
  return mergeGeometries(Array.from({ length: stripes }, (_, i) => paint(
    new THREE.ExtrudeGeometry(profile, { depth: length / stripes, bevelEnabled: false }).translate(0, 0, (i / stripes - 0.5) * length).rotateY(Math.PI / 2),
    THEME.barrier[i % 2],
  )));
}

function createInstances(shape, spots) {
  const mesh = new THREE.InstancedMesh(shape, new THREE.MeshLambertMaterial({ vertexColors: true }), spots.length);
  const stand = new THREE.Object3D();
  spots.forEach(({ x, y = 0, z, yaw }, i) => {
    stand.position.set(x, y, z);
    stand.rotation.y = yaw;
    stand.updateMatrix();
    mesh.setMatrixAt(i, stand.matrix);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export function createCoverView({ crates, barriers }) {
  const boxes = crates.flatMap((crate) => Array.from({ length: crate.levels }, (_, level) => ({ ...crate, y: level * CRATE })));
  const crateMesh = createInstances(crateShape(), boxes);
  const palette = THEME.crates.map((colour) => new THREE.Color(colour));
  boxes.forEach((_, i) => crateMesh.setColorAt(i, palette[(i * 3 + Math.floor(i / 4)) % palette.length]));
  const group = new THREE.Group();
  group.add(crateMesh, createInstances(barrierShape(), barriers));
  return group;
}
