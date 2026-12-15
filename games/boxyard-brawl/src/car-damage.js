// How beaten up a car looks: crumpled panels and soot that grow with the damage, down to a burnt-out shell.
import * as THREE from 'three';
import { isWrecked } from './fighter.js';
import { mergeMeshes } from './merge-meshes.js';
import { THEME } from './theme.js';

export const DAMAGE = { none: 0, dented: 1, broken: 2, wreck: 3 };
const DENTED_BELOW = 60; // health
const BROKEN_BELOW = 30;
const LOOKS = [{ depth: 0, soot: 0 }, { depth: 0.2, soot: 0.12 }, { depth: 0.36, soot: 0.38 }, { depth: 0.46, soot: 0.9 }]; // metres, share
// where the panels give way, spread over the corners so that it shows from every side
const DENTS = [
  [0.87, 0.9, 1.5], [-0.87, 0.95, -1.5], [-0.9, 0.8, 0.9], [0.65, 1.55, -0.8], [0.9, 0.85, -0.9], [-0.6, 1.5, 0.4], [0, 1.45, -1.6],
].map((spot) => new THREE.Vector3(...spot));
const DENT_REACH = 0.75; // metres
const CORE = new THREE.Vector3(0, 0.75, 0); // panels are pushed towards it

// burns and bare metal: [x, y, z, size, side it faces]; the first few show from a dent on, the rest when it is broken
const SCARS = {
  [DAMAGE.dented]: [[0.45, 1.03, 1.2, 0.34, 'y'], [-0.35, 1.58, -0.35, 0.36, 'y'], [0.35, 0.78, -1.6, 0.26, 'z'], [1.04, 0.95, 0.9, 0.26, 'x'], [-1.04, 0.95, -0.9, 0.28, 'x']],
  [DAMAGE.broken]: [[-0.45, 1.03, 0.85, 0.42, 'y'], [0.4, 1.58, -0.6, 0.32, 'y'], [-0.4, 0.72, -1.6, 0.3, 'z'], [-1.04, 0.92, 1.1, 0.3, 'x'], [1.04, 0.92, -1.1, 0.32, 'x'], [0.88, 0.72, 0, 0.3, 'x'], [-0.88, 0.72, 0, 0.34, 'x']],
};

/** Flat jagged burns on the body, each with bare metal scratched through it. */
function createScars(spots) {
  const burn = new THREE.MeshLambertMaterial({ color: THEME.soot, flatShading: true });
  const metal = new THREE.MeshLambertMaterial({ color: THEME.bareMetal });
  const scars = new THREE.Group();
  const addPatch = (material, [x, y, z, , side], across, along, thickness, aside) => {
    const patch = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), material);
    const isFlat = side === 'y'; // on the roof or bonnet: across is x, along is z
    patch.scale.set(isFlat ? across : along, across, along);
    patch.scale[side] = thickness;
    patch.position.set(x, y, z);
    patch.position[isFlat ? 'x' : 'y'] += aside;
    scars.add(patch);
  };
  for (const spot of spots) {
    const size = spot[3];
    addPatch(burn, spot, size * 0.5, size * 1.1, 0.06, 0);
    addPatch(metal, spot, size * 0.07, size * 0.95, 0.085, size * 0.14);
    addPatch(metal, spot, size * 0.06, size * 0.7, 0.085, size * -0.16);
  }
  return mergeMeshes(scars);
}

export function damageLevel(fighter) {
  if (isWrecked(fighter)) return DAMAGE.wreck;
  if (fighter.health < BROKEN_BELOW) return DAMAGE.broken;
  return fighter.health < DENTED_BELOW ? DAMAGE.dented : DAMAGE.none;
}

/** Remembers a car's parts as new, puts its scars on the body, and shows the damage level it is told to. */
export function createCarDamage(body, panels, allParts) {
  const scars = Object.entries(SCARS).map(([level, spots]) => ({ level: Number(level), model: createScars(spots) }));
  for (const { model } of scars) {
    model.visible = false;
    body.add(model);
  }
  const shapes = panels.map(({ geometry }) => ({
    geometry, points: geometry.attributes.position.array.slice(), normals: geometry.attributes.normal.array.slice(),
  }));
  const paints = [...new Set(allParts.map((part) => part.material))].map((material) => ({
    material, colour: material.color.clone(), glow: material.emissiveIntensity ?? 0,
  }));
  const soot = new THREE.Color(THEME.soot);
  const point = new THREE.Vector3();
  const inward = new THREE.Vector3();

  function crumple({ geometry, points, normals }, depth) {
    const { position, normal } = geometry.attributes;
    position.array.set(points);
    normal.array.set(normals);
    if (depth > 0) {
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i);
        const push = DENTS.reduce((most, dent) => Math.max(most, 1 - dent.distanceTo(point) / DENT_REACH), 0) * depth;
        inward.subVectors(CORE, point).setLength(push);
        position.setXYZ(i, point.x + inward.x, point.y + inward.y, point.z + inward.z);
      }
      geometry.computeVertexNormals(); // hard edges now, like bent metal
    }
    position.needsUpdate = true;
    normal.needsUpdate = true;
  }

  let shown = 0;

  function show(level) {
    shown = level;
    const look = LOOKS[level];
    for (const scar of scars) scar.model.visible = level >= scar.level && level !== DAMAGE.wreck; // a shell is black all over
    shapes.forEach((shape) => crumple(shape, look.depth));
    for (const { material, colour, glow } of paints) {
      material.color.copy(colour).lerp(soot, look.soot);
      if (glow) material.emissiveIntensity = level === DAMAGE.wreck ? 0 : glow;
    }
  }

  return {
    show,
    /** Gives one of the car's materials another colour, under the soot it has now. */
    repaint(material, colour) {
      paints.find((paint) => paint.material === material).colour.set(colour);
      show(shown);
    },
  };
}
