// What makes each driver's car its own: parts bolted on to the same body, by name.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const box = (x, y, z, round = 0.05) => new RoundedBoxGeometry(x, y, z, 2, round);
const pipe = (radius, length, sides = 14) => new THREE.CylinderGeometry(radius, radius, length, sides);

// add(geometry, material, x, y, z); materials: { paint, stripe, glass, trim, accent }
const EXTRAS = {
  /** A bar of yellow lamps on the roof. */
  You(add, { trim, accent }) {
    add(box(1.2, 0.1, 0.16), trim, 0, 1.68, 0.36);
    for (const x of [-0.42, -0.14, 0.14, 0.42]) add(new THREE.SphereGeometry(0.12, 12, 8), accent, x, 1.8, 0.38);
  },
  /** Two rockets on the roof. */
  Boomer(add, { trim, accent }) {
    for (const x of [-0.55, 0.55]) add(box(0.1, 0.12, 1.3), trim, x, 1.66, -0.2);
    for (const x of [-0.38, 0.38]) {
      add(pipe(0.24, 1.15).rotateX(Math.PI / 2), accent, x, 1.92, -0.25);
      add(new THREE.ConeGeometry(0.24, 0.42, 14).rotateX(Math.PI / 2), trim, x, 1.92, 0.53);
      for (const z of [-0.7, 0.1]) add(pipe(0.262, 0.1).rotateX(Math.PI / 2), trim, x, 1.92, z);
      add(box(0.06, 0.62, 0.26, 0.02), trim, x, 1.92, -0.78);
      add(box(0.62, 0.06, 0.26, 0.02), trim, x, 1.92, -0.78);
    }
  },
  /** A tall wing, a scoop and side skirts: low and quick. */
  Shadow(add, { trim, accent }) {
    add(box(2.05, 0.1, 0.55, 0.04), trim, 0, 2.05, -1.62);
    add(box(2.05, 0.05, 0.12, 0.02), accent, 0, 2.11, -1.4);
    for (const side of [-1, 1]) {
      add(box(0.08, 0.5, 0.62, 0.03), accent, side * 1.02, 2.02, -1.62);
      add(box(0.09, 0.75, 0.2, 0.03), trim, side * 0.6, 1.72, -1.58);
      add(box(0.12, 0.16, 1.2, 0.04), accent, side * 0.92, 0.42, 0);
    }
    add(box(0.6, 0.26, 0.6, 0.1), trim, 0, 1.12, 0.95);
  },
  /** A long scope on the roof. */
  Hawk(add, { trim, accent, glass }) {
    add(box(0.5, 0.22, 0.5), trim, 0, 1.7, -0.2);
    add(pipe(0.17, 1.5).rotateX(Math.PI / 2), trim, 0, 1.98, 0);
    add(pipe(0.27, 0.36).rotateX(Math.PI / 2), accent, 0, 1.98, 0.8);
    add(pipe(0.21, 0.4).rotateX(Math.PI / 2), glass, 0, 1.98, 0.81);
    add(pipe(0.22, 0.2).rotateX(Math.PI / 2), accent, 0, 1.98, -0.75);
    add(pipe(0.025, 1.1, 6), trim, 0.5, 2.1, -0.75);
    add(new THREE.SphereGeometry(0.08, 10, 8), accent, 0.5, 2.68, -0.75);
  },
  /** A ram with teeth in front and a hatch on top. */
  Tank(add, { trim, accent }) {
    add(box(2.2, 0.5, 0.3, 0.08), trim, 0, 0.62, 1.86);
    for (const x of [-0.82, -0.28, 0.28, 0.82]) add(new THREE.ConeGeometry(0.17, 0.5, 8).rotateX(Math.PI / 2), accent, x, 0.62, 2.22);
    for (const x of [-0.7, 0.7]) add(box(0.14, 0.6, 0.14), trim, x, 1.02, 1.72);
    add(box(1.6, 0.13, 0.14), trim, 0, 1.3, 1.72);
    add(pipe(0.42, 0.18, 8), trim, 0, 1.68, -0.2);
    add(pipe(0.3, 0.26, 8), accent, 0, 1.7, -0.2);
    for (const side of [-1, 1]) add(box(0.12, 0.42, 1.0), trim, side * 0.96, 0.68, 0);
  },
};

export const addExtras = (name, add, materials) => EXTRAS[name]?.(add, materials);
