// The low-poly props (houses, trees, pyres, lamps...), each built once from a few boxes and cones merged into one
// geometry with a colour per vertex, so a whole row of them draws as one InstancedMesh.
// Local axes: +y up, the prop's +x side faces the road (scenery.js turns each prop that way), -z = along the road.
// solid = shaded by the theme and the lights; glow = lit parts (windows, fire, lamp heads) that keep their colour.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THEME } from './theme.js';

const WOOD = '#6a5038';
const LEAVES = '#3f5a2a';
const STONE = '#6a625a';
const RAILING = '#8a7a62';
const BLOOD = '#6a0a08';
const CHARRED = '#3a2a20'; // not black: a black body is lost in the night even in the headlights
const BONE = '#ece4cc';

// the gore, drawn only in the horror version (scenery.js leaves these out by day)
export const GORE_KITS = ['corpse', 'bloodStain'];

export function createKits() {
  return {
    house: {
      solid: kit([
        [box(5, 3, 6), '#b89a72', [0, 1.5, 0]],
        [new THREE.ConeGeometry(4.4, 1.8, 4), '#7a4a35', [0, 3.9, 0], [0, Math.PI / 4, 0]],
        [box(0.1, 1.8, 1), '#4a3426', [2.52, 0.9, 0]], // door
      ]),
      glow: kit([
        [box(0.1, 0.7, 0.7), THEME.windowLight, [2.53, 1.9, -1.8]],
        [box(0.1, 0.7, 0.7), THEME.windowLight, [2.53, 1.9, 1.8]],
      ]),
    },
    peepal: {
      solid: kit([
        [new THREE.CylinderGeometry(0.3, 0.45, 4, 5), '#5a4632', [0, 2, 0]],
        [new THREE.IcosahedronGeometry(2.6, 0), LEAVES, [0, 5.2, 0]],
      ]),
    },
    swing: {
      solid: kit([
        [box(0.15, 2.6, 0.15), WOOD, [0, 1.3, -1]],
        [box(0.15, 2.6, 0.15), WOOD, [0, 1.3, 1]],
        [box(0.15, 0.15, 2.3), WOOD, [0, 2.6, 0]],
        [box(0.03, 1.8, 0.03), '#a89a7a', [0, 1.7, -0.35]],
        [box(0.03, 1.8, 0.03), '#a89a7a', [0, 1.7, 0.35]],
        [box(0.4, 0.06, 0.9), WOOD, [0, 0.8, 0]],
      ]),
    },
    crop: { solid: kit([[box(1.4, 0.7, 1.0), '#5e7a32', [0, 0.35, 0]]]) },
    scarecrow: {
      solid: kit([
        [box(0.1, 2.2, 0.1), '#5a4632', [0, 1.1, 0]],
        [box(1.6, 0.08, 0.08), '#5a4632', [0, 1.6, 0]], // arms across the road
        [box(0.5, 0.7, 0.25), '#8a3a2a', [0, 1.4, 0]], // old kurta
        [box(0.32, 0.32, 0.32), '#c8a878', [0, 2.0, 0]], // clay pot head
      ]),
    },
    haystack: { solid: kit([[new THREE.ConeGeometry(1.6, 2.4, 6), '#b89a4a', [0, 1.2, 0]]]) },
    hut: {
      solid: kit([
        [box(3, 2, 3), '#8a6a48', [0, 1, 0]],
        [new THREE.ConeGeometry(2.6, 1.6, 4), '#9a8a52', [0, 2.8, 0], [0, Math.PI / 4, 0]], // thatch
      ]),
    },
    pyre: {
      solid: kit([
        [box(2.4, 0.3, 2.4), STONE, [0, 0.15, 0]],
        [box(1.8, 0.25, 0.25), '#4a3424', [0, 0.45, 0]],
        [box(0.25, 0.25, 1.8), '#4a3424', [0, 0.7, 0]],
        [box(1.8, 0.25, 0.25), '#4a3424', [0, 0.95, 0]],
      ]),
      glow: kit([
        [new THREE.ConeGeometry(0.6, 1.4, 5), THEME.flame, [0, 1.7, 0]],
        [new THREE.ConeGeometry(0.35, 0.9, 4), '#ffb43a', [0.3, 1.9, 0.2]],
      ]),
    },
    // a half-burnt body pulled off a pyre, lying in its blood by the road: charred limbs, raw flesh, bone
    corpse: {
      solid: kit([
        [box(1.3, 0.02, 2.2), BLOOD, [0, 0.02, 0.1]], // the pool under it
        [box(0.4, 0.22, 0.75), CHARRED, [0, 0.13, 0]], // torso
        [box(0.3, 0.1, 0.5), '#b0221a', [0.06, 0.25, 0.05]], // burnt open: raw flesh
        [box(0.06, 0.05, 0.45), BONE, [0.1, 0.27, 0.05]], // ribs showing
        [box(0.06, 0.05, 0.45), BONE, [-0.02, 0.27, 0.05]],
        [box(0.22, 0.2, 0.24), CHARRED, [0.05, 0.12, -0.55]], // head
        [box(0.1, 0.06, 0.06), BONE, [0.17, 0.12, -0.6]], // teeth, the lips burnt away
        [box(0.1, 0.1, 0.7), CHARRED, [0.32, 0.06, 0.05], [0, 0.5, 0]], // an arm flung out
        [box(0.1, 0.1, 0.55), '#3a1a12', [-0.15, 0.06, 0.62], [0, -0.2, 0]], // legs
        [box(0.1, 0.1, 0.6), CHARRED, [0.12, 0.06, 0.65], [0, 0.25, 0]],
        [box(0.05, 0.05, 0.2), BONE, [0.18, 0.06, 1.0]], // the bone of a burnt-off foot
      ]),
      glow: kit([
        [box(0.12, 0.04, 0.12), THEME.flame, [-0.1, 0.25, 0.25]], // embers still in it
        [box(0.08, 0.04, 0.08), '#ff6a1a', [0.15, 0.1, 0.5]],
        [box(0.1, 0.04, 0.16), '#ff6a1a', [0.3, 0.12, 0.2]],
        [box(0.06, 0.05, 0.06), THEME.flame, [0.0, 0.2, -0.5]],
      ]),
    },
    // blood on the road, dragged towards the edge
    bloodStain: {
      solid: kit([
        [box(1.2, 0.01, 0.9), BLOOD, [0, 0.025, 0], [0, 0.4, 0]],
        [box(0.7, 0.01, 0.7), BLOOD, [0.5, 0.025, 0.4], [0, -0.3, 0]],
        [box(1.8, 0.01, 0.25), BLOOD, [1.3, 0.025, 0.2], [0, 0.15, 0]], // the drag mark
      ]),
    },
    deadTree: {
      solid: kit([
        [new THREE.CylinderGeometry(0.15, 0.3, 5, 5), '#3a3430', [0, 2.5, 0]],
        [box(0.12, 1.8, 0.12), '#3a3430', [0.5, 3.8, 0], [0, 0, -0.7]],
        [box(0.12, 1.4, 0.12), '#3a3430', [-0.4, 3.2, 0.2], [0, 0, 0.8]],
      ]),
    },
    wall: { solid: kit([[box(0.4, 1.1, 4), '#7a726a', [0, 0.55, 0]]]) },
    reeds: {
      solid: kit([
        [box(0.06, 2.4, 0.06), '#6a7a3a', [0, 1.2, 0]],
        [box(0.06, 2.0, 0.06), '#6a7a3a', [0.3, 1.0, 0.2]],
        [box(0.06, 2.6, 0.06), '#6a7a3a', [-0.2, 1.3, -0.3]],
        [box(0.06, 2.2, 0.06), '#7a7a42', [0.1, 1.1, -0.5]],
        [box(0.06, 1.9, 0.06), '#7a7a42', [-0.3, 0.95, 0.4]],
      ]),
    },
    boulder: { solid: kit([[new THREE.DodecahedronGeometry(0.9, 0), STONE, [0, 0.3, 0]]]) },
    railingPost: { solid: kit([[box(0.12, 1.0, 0.12), RAILING, [0, 0.5, 0]]]) },
    railingBar: { solid: kit([[box(0.08, 0.08, 2), RAILING, [0, 0.9, 0]]]) },
    bridgeBeam: { solid: kit([[box(0.3, 0.6, 2), '#6a5a48', [0, -0.3, 0]]]) },
    bridgePillar: { solid: kit([[box(1.2, 6, 1.2), STONE, [0, -3, 0]]]) },
    lamp: {
      solid: kit([
        [box(0.15, 6, 0.15), '#5a5a5a', [0, 3, 0]],
        [box(1.6, 0.1, 0.1), '#5a5a5a', [0.8, 6, 0]],
      ]),
      glow: kit([[box(0.5, 0.15, 0.3), THEME.lampLight, [1.5, 5.9, 0]]]),
    },
    laneDash: { solid: kit([[box(0.15, 0.02, 3), '#d8d8d0', [0, 0.02, 0]]]) },
    sign: {
      solid: kit([
        [box(0.12, 3, 0.12), '#5a5a5a', [-1.4, 1.5, 0]],
        [box(0.12, 3, 0.12), '#5a5a5a', [1.4, 1.5, 0]],
        [box(3.6, 1.4, 0.1), '#2e6a3a', [0, 3.3, 0]], // faces the oncoming driver
      ]),
    },
    // ---- what blocks the road: lying across it (along local x) ----
    fallenTree: {
      solid: kit([
        [new THREE.CylinderGeometry(0.3, 0.42, 8, 6), '#4a3a2a', [0, 0.4, 0], [0, 0, Math.PI / 2]],
        [box(0.15, 1.8, 0.15), '#4a3a2a', [-1.5, 1.1, 0.3], [0.4, 0, 0.3]],
        [box(0.15, 1.5, 0.15), '#4a3a2a', [1.2, 1.0, -0.3], [-0.5, 0, -0.2]],
        [new THREE.IcosahedronGeometry(1.4, 0), LEAVES, [3.3, 1.2, 0.2]],
        [new THREE.IcosahedronGeometry(1.0, 0), LEAVES, [2.2, 1.5, -0.5]],
        [box(1.0, 0.9, 1.1), '#5a4632', [-4.1, 0.4, 0]], // the torn-up root end
      ]),
    },
    bailgadi: {
      // an overturned bullock cart: the bed on its side, one wheel up in the air, the yoke pole on the ground
      solid: kit([
        [box(3.2, 1.4, 0.15), WOOD, [0, 0.7, 0.5]],
        [box(3.2, 0.12, 1.2), WOOD, [0, 0.06, -0.1]],
        [new THREE.CylinderGeometry(0.75, 0.75, 0.12, 8), '#4a3424', [-1.1, 0.75, 0.75], [Math.PI / 2, 0, 0]],
        [new THREE.CylinderGeometry(0.75, 0.75, 0.12, 8), '#4a3424', [1.0, 1.5, 0.1], [0.2, 0, 0]],
        [box(0.12, 0.12, 2.4), WOOD, [0.4, 0.1, -1.2], [0, 0.4, 0]],
      ]),
    },
    malba: {
      // rubble: a broken wall's bricks in a heap
      solid: kit([
        [new THREE.ConeGeometry(1.6, 1.2, 6), '#7a6e62', [0, 0.6, 0]],
        [box(0.5, 0.25, 0.25), '#8a4a3a', [0.6, 0.9, 0.3], [0, 0.4, 0.3]],
        [box(0.5, 0.25, 0.25), '#8a4a3a', [-0.5, 0.7, -0.6], [0.2, 1.1, 0]],
        [box(1.1, 0.6, 0.3), '#7a5a4a', [-0.3, 0.9, 0.5], [0.3, 0.2, 0.5]],
        [box(0.5, 0.25, 0.25), '#8a4a3a', [1.2, 0.2, -0.4], [0, 0.8, 0]],
      ]),
    },
    // the hint: a clay lamp on a short post at the mouth of the gali that leads on
    diya: {
      solid: kit([
        [box(0.12, 0.9, 0.12), '#5a4632', [0, 0.45, 0]],
        [new THREE.CylinderGeometry(0.16, 0.1, 0.1, 6), '#a85a32', [0, 0.95, 0]],
      ]),
      glow: kit([[new THREE.ConeGeometry(0.1, 0.3, 4), THEME.flame, [0, 1.15, 0]]]),
    },
    // ---- flat on the road ----
    pothole: {
      solid: kit([
        [new THREE.CylinderGeometry(0.6, 0.6, 0.03, 7), '#2a221c', [0, 0.012, 0]],
        [box(0.3, 0.05, 0.2), '#5e5650', [0.65, 0.02, 0.1], [0, 0.5, 0]], // broken edge chunks
        [box(0.2, 0.05, 0.25), '#5e5650', [-0.4, 0.02, 0.55], [0, 1.2, 0]],
      ]),
    },
    mud: {
      solid: kit([
        [box(5.2, 0.03, 14), '#3c2e20', [0, 0.012, 0]],
        [box(1.6, 0.03, 2.4), '#2a2a2e', [-0.8, 0.02, -3], [0, 0.3, 0]], // standing water
        [box(1.2, 0.03, 1.8), '#2a2a2e', [1.1, 0.02, 3.5], [0, -0.4, 0]],
      ]),
    },
  };
}

export function box(width, height, depth) {
  return new THREE.BoxGeometry(width, height, depth);
}

/** parts: [geometry, colour, position [x, y, z], rotation [x, y, z] (optional)]. Returns one merged geometry. */
export function kit(parts) {
  const pieces = parts.map(([geometry, colour, position, rotation = [0, 0, 0]]) => {
    // all non-indexed: merging needs every piece the same, and the round shapes come non-indexed
    const piece = geometry.toNonIndexed();
    piece.rotateX(rotation[0]).rotateY(rotation[1]).rotateZ(rotation[2]);
    piece.translate(position[0], position[1], position[2]);
    const { r, g, b } = new THREE.Color(colour);
    const colours = new Float32Array(piece.attributes.position.count * 3);
    for (let i = 0; i < colours.length; i += 3) colours.set([r, g, b], i);
    piece.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    return piece;
  });
  return mergeGeometries(pieces);
}
