// The world along the course: the road, ground, river banks and water of each level as strips that follow
// the road, and each level's props set beside it. Built once at start; everything is seeded, so the village
// is the same on every visit.
import * as THREE from 'three';
import { THEME, IS_HORROR } from './theme.js';
import { makePs1 } from './ps1-material.js';
import { createPixelTexture } from './textures.js';
import { seededRandom } from './random.js';
import { poseAt, roadWidthAt } from './course.js';
import { createKits, GORE_KITS } from './props.js';
import { SIDE_GROUND } from './layout.js'; // the plain under-ground shows beyond it

const ROW = 2; // metres between strip rows along the road
const TILE = 4; // metres per texture repeat
const WATER_WIDTH = 60;
const INNER_LIMIT = 0.9; // a strip on the inside of a bend stops at 90% of the bend's radius, or it folds over itself

// Each level's own look (daytime colours: the theme's shade darkens them at night).
// fogScale: how far one sees there (khet = thick fog, shamshaan = ash). sides: where there is ground beside the road.
// water: which side has the river; waterHeight: its level below the road.
export const LEVEL_LOOKS = {
  basti: { ground: '#8a7a55', road: '#7a6648', fogScale: 1, sides: [1, -1], water: null },
  khet: { ground: '#6f7a3e', road: '#7d6a4a', fogScale: 0.55, sides: [1, -1], water: null },
  shamshaan: { ground: '#6b6560', road: '#5e5852', fogScale: 0.65, sides: [1, -1], water: null },
  nadi: { ground: '#6a5a3c', road: '#5c4a33', fogScale: 0.9, sides: [-1], water: 'left', waterHeight: -1.5 },
  pul: { ground: '#6a5a3c', road: '#7a5c3a', fogScale: 1, sides: [], water: 'under', waterHeight: -6 },
  highway: { ground: '#7d7a5a', road: '#3c3c3e', fogScale: 1.2, sides: [1, -1], water: null },
};

const WATER_COLOUR = '#2c4652';

/**
 * layout: from createLayout (layout.js). Returns { group, setWindowBrightness(0..1) }: a THREE.Group with the whole
 * course's world, and the house windows' light (window-lights.js makes it flicker at night).
 */
export function createScenery(course, layout, snapResolution) {
  const group = new THREE.Group();
  const shade = new THREE.Color(THEME.shade, THEME.shade, THEME.shade);
  const glow = makePs1(new THREE.MeshBasicMaterial({ vertexColors: true }), snapResolution);
  const windowGlow = makePs1(new THREE.MeshBasicMaterial({ vertexColors: true }), snapResolution); // its own: fire and lamps stay lit
  const solid = makePs1(new THREE.MeshLambertMaterial({ vertexColors: true, color: shade }), snapResolution);
  const kits = createKits();
  group.add(createUnderGround(course, snapResolution));
  course.levels.forEach((level, levelIndex) => {
    const span = levelSpan(course, levelIndex);
    for (const strip of levelStrips(course, span, LEVEL_LOOKS[level.id])) group.add(createStrip(course, span, strip, snapResolution));
  });
  const random = seededRandom(7); // only for the tints: the layout has its own seeds
  for (const { kit, poses } of layout) {
    if (!IS_HORROR && GORE_KITS.includes(kit)) continue;
    const materials = { solid, glow: kit === 'house' ? windowGlow : glow };
    for (const [part, material] of Object.entries(materials)) {
      const geometry = kits[kit][part];
      if (geometry) group.add(placeProps(geometry, material, poses, part === 'solid', random));
    }
  }
  const setWindowBrightness = (brightness) => windowGlow.color.setScalar(brightness);
  return { group, setWindowBrightness };
}

function levelSpan(course, levelIndex) {
  return { from: course.levelStarts[levelIndex], to: course.levelStarts[levelIndex + 1] ?? course.length };
}

// ---------- strips: road, ground, bank and water ----------

// inner / outer: lateral distance from the road edge (gap) or from the centre line (atCentre)
function levelStrips(course, span, look) {
  const shade = THEME.shade;
  const groundTexture = createPixelTexture(new THREE.Color(look.ground).multiplyScalar(shade), 0.25, 11 + span.from);
  const roadTexture = createPixelTexture(new THREE.Color(look.road).multiplyScalar(shade), 0.3, 23 + span.from);
  // ripples: brighter and darker specks, which catch the moon at night
  const waterTexture = createPixelTexture(new THREE.Color(WATER_COLOUR).multiplyScalar(shade), 0.4, 31 + span.from);
  const strips = [{ side: 1, inner: -1, outer: 0, y: [0.01, 0.01], texture: roadTexture, columns: 2, isRoad: true }];
  for (const side of look.sides) {
    strips.push({ side, inner: 0, outer: SIDE_GROUND, y: [0, 0], texture: groundTexture, columns: 6 });
  }
  if (look.water === 'left') {
    strips.push({ side: 1, inner: 0, outer: 3, y: [0, look.waterHeight - 0.1], texture: groundTexture, columns: 1 }); // the bank
    strips.push({ side: 1, inner: 2.5, outer: WATER_WIDTH, y: [look.waterHeight, look.waterHeight], waterTexture, columns: 6 });
  }
  if (look.water === 'under') {
    strips.push({ side: 1, inner: -1, outer: WATER_WIDTH, y: [look.waterHeight, look.waterHeight], waterTexture, columns: 6 });
    strips.push({ side: -1, inner: 0, outer: WATER_WIDTH, y: [look.waterHeight, look.waterHeight], waterTexture, columns: 6 });
  }
  return strips;
}

// lateral of a strip edge at s: inner -1 = the road's other edge (the road strip runs edge to edge)
function stripEdge(course, s, strip, distance) {
  const halfWidth = roadWidthAt(course, s) / 2;
  if (distance === -1) return -strip.side * halfWidth;
  const lateral = strip.side * (halfWidth + distance);
  return limitInsideBend(course, s, lateral);
}

function limitInsideBend(course, s, lateral) {
  const index = Math.min(Math.floor(s), course.points.length - 2);
  const curvature = course.points[index + 1].heading - course.points[index].heading; // per metre
  const isInside = curvature * lateral > 0;
  if (!isInside) return lateral;
  const limit = INNER_LIMIT / Math.abs(curvature);
  return Math.sign(lateral) * Math.min(Math.abs(lateral), limit);
}

function createStrip(course, span, strip, snapResolution) {
  const rows = Math.ceil((span.to - span.from) / ROW);
  const columns = strip.columns;
  const positions = [];
  const uvs = [];
  for (let row = 0; row <= rows; row++) {
    const s = Math.min(span.from + row * ROW, span.to);
    let a = stripEdge(course, s, strip, strip.inner);
    let b = stripEdge(course, s, strip, strip.outer);
    let [yA, yB] = strip.y;
    // columns always run towards the left, so every triangle faces up
    if (a > b) [a, b, yA, yB] = [b, a, yB, yA];
    for (let column = 0; column <= columns; column++) {
      const t = column / columns;
      const lateral = a + (b - a) * t;
      const pose = poseAt(course, s, lateral);
      positions.push(pose.x, yA + (yB - yA) * t, pose.z);
      uvs.push(lateral / TILE, s / TILE);
    }
  }
  const indices = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column;
      const b = a + 1;
      const c = a + columns + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = strip.texture
    ? new THREE.MeshLambertMaterial({ map: strip.texture })
    : new THREE.MeshLambertMaterial({ map: strip.waterTexture, emissive: THEME.waterGlow });
  return new THREE.Mesh(geometry, makePs1(material, snapResolution));
}

/**
 * One plain plane under the whole course, so there is ground beyond the strips. Drawn first and without
 * writing depth: then the river, set lower, still shows over it.
 */
function createUnderGround(course, snapResolution) {
  const xs = course.points.map((point) => point.x);
  const zs = course.points.map((point) => point.z);
  const margin = 300;
  const minX = Math.min(...xs) - margin;
  const maxX = Math.max(...xs) + margin;
  const minZ = Math.min(...zs) - margin;
  const maxZ = Math.max(...zs) + margin;
  const material = makePs1(new THREE.MeshLambertMaterial({ color: THEME.ground, depthWrite: false }), snapResolution);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, 20, 20), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set((minX + maxX) / 2, -0.05, (minZ + maxZ) / 2);
  mesh.renderOrder = -1;
  return mesh;
}

// ---------- props ----------

const UP = new THREE.Vector3(0, 1, 0);

function placeProps(geometry, material, poses, isTinted, random) {
  const mesh = new THREE.InstancedMesh(geometry, material, poses.length);
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const tint = new THREE.Color();
  poses.forEach((pose, i) => {
    rotation.setFromAxisAngle(UP, pose.yaw);
    matrix.compose(position.set(pose.x, pose.y, pose.z), rotation, scale.setScalar(pose.scale));
    mesh.setMatrixAt(i, matrix);
    if (isTinted) {
      const brightness = 0.85 + 0.25 * random(); // no two houses or trees quite the same
      mesh.setColorAt(i, tint.setRGB(brightness, brightness, brightness));
    }
  });
  return mesh;
}
