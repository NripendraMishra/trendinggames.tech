// What stands along the road: deodars, rocks, the painted parapet, the crash barrier (torn open behind Naina: that is
// where the car threw her over) and the kilometre stones. Trees are instanced, stretch by stretch.
import * as THREE from 'three';
import { STRETCH } from './stretches.js';
import { createRandom } from './random.js';
import { HEAP } from './brakes.js';
import { EDGE_BEYOND, MILESTONE_BEYOND, hasEdge, layTree } from './roadside.js';

const PARAPET_EVERY = 3.1; // metres, block to block (2 m blocks, so there are gaps)
const BARRIER_LENGTH = 4;
const TORN_REACH = 12; // metres of barrier either side of the torn piece, placed by hand
const SIDES = [-1, 1];
const ROUND_ROCK = 2; // the kind of rock that lies on the road: as wide one way as the other, like its collision
const UP = new THREE.Vector3(0, 1, 0);
const UNSEEN = 20; // metres inside a tunnel: no trees from there on
const IN_TUNNEL = { share: 0.25, size: 0.35 }; // of the stones at the foot of the rock: fewer, and smaller, as share of the size
const FOOT_ROOM = 2; // metres of ground that the stones at the foot of the rock need
const BEHIND_HOUSES = 24; // metres: trees in a town
const LOG_LENGTH = 10; // metres
const ASKEW = 0.07; // radians: nobody left it quite straight
const GRAVEL = { along: 44, across: 12, height: 0.62, beyond: 0.75, colour: new THREE.Color(2.3, 2.35, 2.5) }; // rows; metres; metres past the road's edge
const ROCK_RADIUS = 0.8; // metres, at size 1

/** models: all the loaded scenes. trees: from createTrees(). course: { milestones, and where it has them: tornAt, rocks, fallenTrees, wrecks, carts, brakes }. */
export function addDressing(road, ground, models, textures, trees, course, stretches) {
  const random = createRandom(31);
  const tornAt = course.tornAt ?? -Infinity;
  const place = { road, ground, random, stretches, tornAt };
  plantTrees(place, trees);
  scatterRocks(place, models.rocks, textures.rock, course.rocks ?? []);
  buildParapet(place, models.roadside);
  for (const tree of course.fallenTrees ?? []) fellTree(place, models.fallen, tree);

  const leave = (model, { s, offset }, turn) => { // on the road
    const at = road.at(s, offset);
    const object = model.clone();
    object.position.set(at.x, at.y, at.z);
    object.rotation.set(Math.atan(road.slopeAt(s)), at.heading + turn, 0, 'YXZ');
    object.traverse((part) => (part.castShadow = part.receiveShadow = true));
    stretches.add(s, object);
  };
  for (const wreck of course.wrecks ?? []) leave(models.tunnel.getObjectByName('Wreck'), wreck, ASKEW);
  for (const heap of course.brakes?.heaps ?? []) pileGravel(place, textures.rock, heap);
  for (const cart of course.carts ?? []) leave(models.town.getObjectByName('Cart'), cart, -ASKEW);

  const stand = (name, s, side, beyond, turn = 0) => {
    const at = road.at(s, side * (road.halfWidthAt(s) + beyond));
    const object = models.roadside.getObjectByName(name).clone();
    object.position.set(at.x, at.y, at.z);
    object.rotation.set(Math.atan(road.slopeAt(s)) * (turn ? -1 : 1), at.heading + turn, 0, 'YXZ');
    object.traverse((part) => (part.castShadow = part.receiveShadow = true));
    stretches.add(s, object);
  };
  if (course.tornAt) { // a steel barrier; its torn end is right behind her
    for (const k of [-2.5, -1.5, 1.5, 2.5]) stand('Barrier', tornAt + k * BARRIER_LENGTH, 1, EDGE_BEYOND);
    stand('BarrierTorn', tornAt - 0.5 * BARRIER_LENGTH, 1, EDGE_BEYOND);
  }
  for (const side of SIDES) {
    for (let s = Math.max(0, road.from); s < road.end; s += BARRIER_LENGTH) {
      const isByHand = Math.abs(s - tornAt) < TORN_REACH + BARRIER_LENGTH / 2;
      if (!isByHand && hasEdge(road, s, side, 'barrier')) stand('Barrier', s, side, EDGE_BEYOND, side < 0 ? Math.PI : 0);
    }
  }
  for (const { s, number } of course.milestones ?? []) {
    stand('Milestone', s, -1, MILESTONE_BEYOND);
    stretches.add(s, milestoneText(road, s, number));
  }
}

function plantTrees({ road, ground, random, stretches, tornAt }, { kinds, needles }) {
  // one list for each kind of tree. Only the gorge's trees cast shadows: those up the hill fall away from the road,
  // out of sight, and drawing them cost half the frame. The woods' back rows stand in the dark: pictures will do there
  const places = { hill: [[], [], []], gorge: [[], [], []], back: [[], [], []] };
  const plant = (kind, s, side, beyond, size, { tree = Math.floor(random() * 3), height = 1 } = {}) => {
    if (beyond > ground.roomAt(s, side) - 1) return; // another stretch's ground
    const lean = (random() - 0.5) * 0.08;
    places[kind][tree].push({ s, matrix: matrix(ground.at(s, side, beyond), random() * 6.28, size, lean, height) });
  };
  const plantHill = (s, side) => {
    plant('hill', s + random() * 2, side, 6 + random() * 4, 0.55 + random() * 0.5);
    plant('hill', s + random() * 2, side, 10.5 + random() * 8, 0.7 + random() * 0.5);
    if (random() < 0.4) plant('hill', s, side, 19.5 + random() * 7, 0.8 + random() * 0.5);
  };
  // woodland: tall bare trunks next to the road, then a lane without any, where Naina runs (haunting.js), then the wood
  const plantWoods = (s, side) => {
    if (random() < 0.55) plant('hill', s + random() * 2, side, 2.7 + random() * 0.7, 0.62 + random() * 0.2, { tree: 2, height: 1.7 });
    plant('hill', s + random() * 2, side, 6.6 + random() * 5, 0.7 + random() * 0.4, { height: 1.25 });
    plant('back', s + random() * 2, side, 12 + random() * 8, 0.8 + random() * 0.5);
    if (random() < 0.5) plant('back', s, side, 20 + random() * 10, 0.9 + random() * 0.5);
  };
  const plantGorge = (s, side) => {
    // their tops frame the view, but not in front of the moonlit valley behind her, nor where the edge is open
    const isClear = Math.abs(s - tornAt) < 17 || road.edgeAt(s) === 'open';
    if (!isClear && random() < 0.42) plant('gorge', s, side, 7.5 + random() * 10, 0.7 + random() * 0.45);
    if (random() < 0.5) plant('gorge', s, side, 20 + random() * 24, 0.8 + random() * 0.5);
  };
  for (let s = road.from + 4; s < road.end - 2; s += 2.6) {
    if (road.tunnelDepthAt(s) > UNSEEN) continue;
    if (road.townAt(s) > 0.1) {
      for (const side of SIDES) plant('back', s + random() * 2, side, BEHIND_HOUSES + random() * 14, 0.8 + random() * 0.5);
      continue;
    }
    for (const side of SIDES) {
      const hill = road.hillAt(s, side);
      if (hill > 0.9 && road.forestAt(s) > 0.8) plantWoods(s, side);
      else if (hill > 0.45) plantHill(s, side);
      else if (hill < 0.3) plantGorge(s, side);
    }
  }
  for (const [kind, lists] of Object.entries(places)) {
    lists.forEach((list, k) => {
      const { trunk, crown, card } = kinds[k];
      const isBack = kind === 'back';
      addCopies(stretches, card.geometry, card.material, list, { castsShadow: false, shown: isBack ? 'always' : 'far' });
      if (isBack) return;
      const castsShadow = kind === 'gorge';
      addInstances(stretches, trunk.geometry, trunk.material, list, castsShadow);
      addInstances(stretches, crown.geometry, needles, list, castsShadow);
    });
  }
}

function buildParapet({ road, random, stretches, tornAt }, roadside) {
  const places = [[], [], []]; // one list for each kind of block
  for (const side of SIDES) {
    for (let s = road.from; s < road.end; s += PARAPET_EVERY) {
      if (Math.abs(s - tornAt) < TORN_REACH + 1.5 || !hasEdge(road, s, side, 'parapet')) continue;
      const at = road.at(s, side * (road.halfWidthAt(s) + EDGE_BEYOND));
      const turn = at.heading + (random() - 0.5) * 0.06;
      places[Math.floor(random() * 3)].push({ s, matrix: matrix(at, turn, 1, Math.atan(road.slopeAt(s))) });
    }
  }
  places.forEach((list, k) => {
    // a block is one mesh for each colour of paint
    roadside.getObjectByName('Parapet' + k).traverse((part) => part.isMesh && addCopies(stretches, part.geometry, part.material, list));
  });
}

function scatterRocks({ road, ground, random, stretches }, rocks, rockTexture, onRoad) {
  const places = [[], [], [], []];
  const drop = (s, at, size, kind = Math.floor(random() * 4)) => places[kind].push({ s, matrix: matrix(at, random() * 6.28, size, random()) });
  for (const side of SIDES) {
    for (let s = road.from; s < road.end; s += 1.1) {
      if (ground.roomAt(s, side) < FOOT_ROOM || road.bridgeAt(s) > 0) continue; // another road, or nothing to lie on
      const hill = road.hillAt(s, side);
      const isInTunnel = road.tunnelDepthAt(s) > 0;
      if (hill > 0.7 && road.forestAt(s) < 0.3 && road.townAt(s) < 0.1 && !(isInTunnel && random() > IN_TUNNEL.share)) { // fallen from the cut, at its foot
        const size = (0.1 + random() ** 3 * 0.55) * (isInTunnel ? IN_TUNNEL.size : 1);
        const foot = road.at(s, side * (road.halfWidthAt(s) + 0.65 + random() * 0.35));
        drop(s, { ...foot, y: foot.y - 0.1 + size * 0.2 }, size);
      }
      if (hill < 0.3 && random() < 0.4) drop(s, ground.at(s, side, 2 + random() * 2), 0.3 + random() * 0.8);
    }
  }
  for (const { s, offset, size } of onRoad) {
    const at = road.at(s, offset);
    drop(s, { ...at, y: at.y + size * 0.45 }, size / ROCK_RADIUS, ROUND_ROCK);
  }
  const stone = new THREE.MeshStandardMaterial({ map: rockTexture, roughness: 0.95 });
  places.forEach((list, k) => addCopies(stretches, withRockUv(rocks.getObjectByName('Rock' + k).geometry), stone, list));
}

// the rocks come without texture coordinates: the texture is laid on from the side
function withRockUv(geometry) {
  const at = geometry.attributes.position;
  const uv = Array.from({ length: at.count }, (_, i) => [at.getX(i) * 0.4 + at.getZ(i) * 0.25, at.getY(i) * 0.4 + at.getZ(i) * 0.2]);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2));
  return geometry;
}

/** A long low heap at the road's edge, for cars without brakes: see brakes.js. */
function pileGravel({ road, random, stretches }, texture, { s, side }) {
  const { along, across, height, beyond } = GRAVEL;
  const [positions, uv, index] = [[], [], []];
  for (let i = 0; i <= along; i++) {
    for (let k = 0; k <= across; k++) {
      const [u, v] = [i / along, k / across];
      const inner = -HEAP.reaches * Math.min(1, 0.45 + 2.2 * Math.sin(u * Math.PI)); // its ends are round
      const at = road.at(s + (u - 0.5) * HEAP.length, side * (road.halfWidthAt(s) + inner + (beyond - inner) * v));
      const up = height * Math.sin(u * Math.PI) ** 0.5 * Math.sin(v * Math.PI) ** 0.8;
      positions.push(at.x, at.y + 0.015 + up * (0.82 + random() * 0.36), at.z);
      uv.push(u * HEAP.length * 1.3, v * 4);
    }
  }
  for (let i = 0; i < along; i++) {
    for (let k = 0; k < across; k++) {
      const a = i * (across + 1) + k;
      const [b, c, d] = [a + 1, a + across + 1, a + across + 2];
      index.push(...(side > 0 ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const heap = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: texture, color: GRAVEL.colour, roughness: 1, flatShading: true, side: THREE.DoubleSide }));
  heap.castShadow = heap.receiveShadow = true;
  stretches.add(s, heap);
}

/** Lies from its root in the woods to its tip on the road: see roadside.js, which also makes it solid. */
function fellTree({ road, ground, stretches }, log, tree) {
  const { root, tip } = layTree(tree);
  const { x, y, z } = ground.at(root.s, root.side, root.beyond);
  const from = new THREE.Vector3(x, y + 0.15, z);
  const end = road.at(tip.s, tip.offset);
  const way = new THREE.Vector3(end.x, end.y + 0.3, end.z).sub(from);
  const fallen = log.clone();
  fallen.position.copy(from);
  fallen.quaternion.setFromUnitVectors(UP, way.clone().normalize());
  fallen.scale.set(1, way.length() / LOG_LENGTH, 1);
  fallen.traverse((part) => (part.castShadow = part.receiveShadow = true));
  stretches.add(tree.s, fallen);
}

/** height: stretches it upwards. */
function matrix(position, turn, size, tilt, height = 1) {
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, turn, 0, 'YXZ'));
  return new THREE.Matrix4().compose(position, rotation, new THREE.Vector3(size, size * height, size));
}

/** places: [{ s, matrix }]. Plain copies: the stretches join them into one mesh, so many small things cost one draw. */
function addCopies(stretches, geometry, material, places, { castsShadow = true, shown = 'always' } = {}) {
  for (const { s, matrix: at } of places) {
    const mesh = new THREE.Mesh(geometry, material);
    at.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.castShadow = castsShadow;
    mesh.receiveShadow = true;
    stretches.add(s, mesh, shown);
  }
}

/** places: [{ s, matrix }]. One instanced mesh for each stretch of road, shown while it is near. */
function addInstances(stretches, geometry, material, places, castsShadow) {
  for (const list of Map.groupBy(places, (place) => Math.floor(place.s / STRETCH)).values()) {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((place, i) => mesh.setMatrixAt(i, place.matrix));
    mesh.castShadow = castsShadow;
    mesh.receiveShadow = true;
    stretches.add(list[0].s, mesh, 'near');
  }
}

function milestoneText(road, s, number) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 300;
  const draw = canvas.getContext('2d');
  draw.fillStyle = '#15130f';
  draw.textAlign = 'center';
  draw.font = 'bold 92px "Nirmala UI", "Noto Sans Devanagari", sans-serif';
  draw.fillText('घर', 128, 120);
  draw.font = 'bold 100px system-ui, sans-serif';
  draw.fillText(String(number), 128, 240);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const text = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.45), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9 }));
  const at = road.at(s, -road.halfWidthAt(s) - MILESTONE_BEYOND);
  // on the face turned to the oncoming car
  text.position.set(at.x + Math.sin(at.heading) * 0.1, at.y + 0.27, at.z + Math.cos(at.heading) * 0.1);
  text.rotation.set(Math.atan(road.slopeAt(s)), at.heading, 0, 'YXZ');
  return text;
}
