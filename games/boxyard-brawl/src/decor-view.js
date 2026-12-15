// Party dress for the yard: strings of fluttering flags, light masts and the game's banner on each wall.
// All of it hangs above the cars or on the walls, so nothing here can be driven into.
import * as THREE from 'three';
import { CONTAINER, YARD_HALF } from './arena.js';
import { joinPainted, paintedBar, paintedBox } from './painted-parts.js';
import { THEME } from './theme.js';

const MAST = { height: 9, corner: YARD_HALF + 1.5 }; // metres above the wall
const WALL_TOP = CONTAINER.height * 2;
const STACK_TOP = CONTAINER.height * 2 + 3; // metres: the pole on each corner's stack of two
const FLAGS = { every: 1.5, sag: 2.6, width: 0.9, height: 1.15 }; // metres
const BANNER = { width: 22, height: 3.3 };

const quarters = (x, z) => [[x, z], [z, -x], [-x, -z], [-z, x]];

/** Strings from the corner masts to the stacks and on, stack to stack, over the lanes. */
function stringEnds(stacks) {
  const mastTop = WALL_TOP + MAST.height;
  const masts = quarters(MAST.corner, MAST.corner);
  const walls = quarters(0, YARD_HALF + 1);
  return [0, 1, 2, 3].flatMap((i) => {
    const [stackX, stackZ] = stacks[i];
    const at = ([x, z], y) => new THREE.Vector3(x, y, z);
    const stack = new THREE.Vector3(stackX, STACK_TOP, stackZ);
    return [[at(masts[i], mastTop), stack], [stack, at(walls[i], WALL_TOP + 4)], [stack, at(walls[(i + 1) % 4], WALL_TOP + 4)]];
  });
}

function createFlags(ends) {
  const spots = ends.flatMap(([from, to]) => {
    const count = Math.floor(from.distanceTo(to) / FLAGS.every);
    const yaw = Math.atan2(-(to.z - from.z), to.x - from.x);
    return Array.from({ length: count }, (_, i) => {
      const share = (i + 0.5) / count;
      const spot = from.clone().lerp(to, share);
      spot.y -= FLAGS.sag * 4 * share * (1 - share);
      return { spot, yaw };
    });
  });
  const flag = new THREE.Shape([[-FLAGS.width / 2, 0], [FLAGS.width / 2, 0], [0, -FLAGS.height]].map(([x, y]) => new THREE.Vector2(x, y)));
  const mesh = new THREE.InstancedMesh(new THREE.ShapeGeometry(flag), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), spots.length);
  const colour = new THREE.Color();
  spots.forEach((_, i) => mesh.setColorAt(i, colour.set(THEME.flags[i % THEME.flags.length])));
  mesh.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Euler(0, 0, 0, 'YXZ');
  const size = new THREE.Vector3(1, 1, 1);
  const pose = new THREE.Quaternion();
  return {
    mesh,
    flutter(time) {
      spots.forEach(({ spot, yaw }, i) => {
        turn.set(0.35 + Math.sin(time * 3.1 + i * 0.7) * 0.4, yaw, 0);
        mesh.setMatrixAt(i, matrix.compose(spot, pose.setFromEuler(turn), size));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function createMasts(ends, stacks) {
  const parts = quarters(MAST.corner, MAST.corner).flatMap(([x, z]) => {
    const top = WALL_TOP + MAST.height;
    return [
      paintedBox([0.5, MAST.height, 0.5], [x, WALL_TOP + MAST.height / 2, z], THEME.mast),
      paintedBar([x - Math.sign(z) * 2.4, top, z + Math.sign(x) * 2.4].map((v, i) => (i === 1 ? top : v)), [x + Math.sign(z) * 2.4, top, z - Math.sign(x) * 2.4], 0.5, THEME.mast),
      ...[-1, 0, 1].map((i) => paintedBox([1.1, 1.1, 1.1], [x + Math.sign(z) * 1.9 * i, top + 0.7, z - Math.sign(x) * 1.9 * i], THEME.lamp)),
    ];
  });
  for (const [x, z] of stacks) parts.push(paintedBox([0.25, 3, 0.25], [x, STACK_TOP - 1.5, z], THEME.mast));
  for (const [x, z] of quarters(0, YARD_HALF + 1)) parts.push(paintedBox([0.3, 4, 0.3], [x, WALL_TOP + 2, z], THEME.mast));
  for (const [from, to] of ends) { // the strings themselves, in short straight pieces along the sag
    const spotAt = (share) => [from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share - FLAGS.sag * 4 * share * (1 - share), from.z + (to.z - from.z) * share];
    for (let i = 0; i < 8; i++) parts.push(paintedBar(spotAt(i / 8), spotAt((i + 1) / 8), 0.06, THEME.mast));
  }
  return joinPainted(parts);
}

function paintBanner() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 154;
  const ctx = canvas.getContext('2d');
  const [back, stripe, letters] = THEME.banner;
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, 1024, 154);
  ctx.fillStyle = stripe;
  for (let x = -20; x < 1024; x += 44) { // a warning-tape edge, top and bottom
    for (const y of [0, 134]) {
      ctx.beginPath();
      ctx.moveTo(x, y + 20);
      ctx.lineTo(x + 20, y);
      ctx.lineTo(x + 42, y);
      ctx.lineTo(x + 22, y + 20);
      ctx.fill();
    }
  }
  ctx.font = '900 92px "Arial Black", Impact, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = letters;
  ctx.fillText('BOXYARD BRAWL', 512, 82, 940);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createBanners() {
  const shape = new THREE.PlaneGeometry(BANNER.width, BANNER.height);
  const material = new THREE.MeshLambertMaterial({ map: paintBanner() });
  return [0, 1, 2, 3].map((side) => {
    const banner = new THREE.Mesh(shape, material);
    const yaw = (side * Math.PI) / 2;
    banner.position.set(Math.sin(yaw) * (YARD_HALF - 0.1), CONTAINER.height * 1.5, Math.cos(yaw) * (YARD_HALF - 0.1));
    banner.rotation.y = yaw + Math.PI;
    return banner;
  });
}

export function createDecorView(arena) {
  const { x, z } = arena.containers.find(({ levels }) => levels === 2);
  const stacks = quarters(x, z);
  const ends = stringEnds(stacks);
  const flags = createFlags(ends);
  const group = new THREE.Group();
  group.add(flags.mesh, createMasts(ends, stacks), ...createBanners());
  let time = 0;
  return {
    group,
    step(dt) {
      time += dt;
      flags.flutter(time);
    },
  };
}
