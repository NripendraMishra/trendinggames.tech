// The yard round the containers: painted ground, ramps, sky and clouds.
import * as THREE from 'three';
import { YARD_HALF } from './arena.js';
import { THEME } from './theme.js';

const GROUND_PIXELS = 2048;

function drawStar(ctx, radius) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const reach = i % 2 ? radius * 0.45 : radius;
    ctx.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
  }
  ctx.closePath();
  ctx.fill();
}

/** Concrete slabs, parking bays, lane lines and the pink ring in the middle; drawn in metres. */
function paintGround() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = GROUND_PIXELS;
  const ctx = canvas.getContext('2d');
  ctx.scale(GROUND_PIXELS / (YARD_HALF * 2), GROUND_PIXELS / (YARD_HALF * 2));
  ctx.translate(YARD_HALF, YARD_HALF);
  ctx.fillStyle = THEME.ground;
  ctx.fillRect(-YARD_HALF, -YARD_HALF, YARD_HALF * 2, YARD_HALF * 2);
  ctx.fillStyle = THEME.groundPatch;
  for (let i = -6; i < 6; i++) for (let j = -6; j < 6; j++) if ((i + j) % 2 === 0) ctx.fillRect(i * 10, j * 10, 10, 10);

  for (let turn = 0; turn < 4; turn++) {
    ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = THEME.line;
    ctx.lineWidth = 0.22;
    for (let bay = 0; bay < 6; bay++) { // parking bays along each wall
      ctx.beginPath();
      ctx.moveTo(18 + bay * 4, 53);
      ctx.lineTo(18 + bay * 4, 59);
      ctx.stroke();
    }
    ctx.strokeStyle = THEME.laneLine;
    ctx.lineWidth = 0.4;
    ctx.setLineDash([2.4, 1.8]);
    ctx.beginPath();
    ctx.moveTo(8, 17);
    ctx.lineTo(8, 52);
    ctx.lineTo(43.5, 52);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = THEME.line;
  ctx.beginPath();
  ctx.arc(0, 0, 9.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = THEME.middle;
  ctx.beginPath();
  ctx.arc(0, 0, 8.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = THEME.middleStar;
  drawStar(ctx, 7);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createGround() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(YARD_HALF * 2, YARD_HALF * 2).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: paintGround(), roughness: 0.9 }),
  );
  ground.receiveShadow = true;
  return ground;
}

/** Yellow with dark arrows pointing up the slope. */
function paintRamp() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = THEME.ramp;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = THEME.rampStripe;
  ctx.lineWidth = 24;
  for (const y of [70, 140, 210]) {
    ctx.beginPath();
    ctx.moveTo(50, y + 25);
    ctx.lineTo(128, y - 30);
    ctx.lineTo(206, y + 25);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createRamp({ x, z, yaw, halfX, halfZ, height }) {
  const side = new THREE.Shape([new THREE.Vector2(-halfZ, 0), new THREE.Vector2(halfZ, 0), new THREE.Vector2(halfZ, height)]);
  const body = new THREE.Mesh(
    // drawn in z-y and pushed out along x
    new THREE.ExtrudeGeometry(side, { depth: halfX * 2, bevelEnabled: false }).translate(0, 0, -halfX).rotateY(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: THEME.rampBody, roughness: 0.7 }),
  );
  const slope = Math.atan2(height, halfZ * 2);
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(halfX * 2, Math.hypot(height, halfZ * 2)).rotateX(-Math.PI / 2).rotateY(Math.PI).rotateX(-slope),
    new THREE.MeshStandardMaterial({ map: paintRamp(), roughness: 0.7 }),
  );
  deck.position.y = height / 2 + 0.02;
  const ramp = new THREE.Group();
  ramp.add(body, deck);
  ramp.traverse((part) => { part.castShadow = part.receiveShadow = true; });
  ramp.position.set(x, 0, z);
  ramp.rotation.y = yaw;
  return ramp;
}

function createSky() {
  const geometry = new THREE.SphereGeometry(400, 24, 16);
  const top = new THREE.Color(THEME.skyTop);
  const low = new THREE.Color(THEME.skyLow);
  const positions = geometry.attributes.position;
  const colours = new Float32Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    const rise = Math.min(1, Math.max(0, positions.getY(i) / 400) * 1.6);
    low.clone().lerp(top, rise ** 0.7).toArray(colours, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
}

function createClouds() {
  const puffs = [[0, 0, 0, 12], [12, -2, 2, 9], [-12, -2, -1, 8], [4, 5, 0, 9], [22, -4, 0, 6]];
  const clouds = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 3),
    new THREE.MeshBasicMaterial({ color: THEME.cloud, transparent: true, opacity: 0.92 }),
    puffs.length * 9,
  );
  const matrix = new THREE.Matrix4();
  for (let cloud = 0; cloud < 9; cloud++) {
    const angle = (cloud / 9) * Math.PI * 2 + (cloud % 3) * 0.25;
    const height = 75 + (cloud % 4) * 22;
    puffs.forEach(([x, y, z, size], i) => {
      matrix.makeScale(size, size * 0.6, size);
      matrix.setPosition(Math.cos(angle) * 270 + x, height + y, Math.sin(angle) * 270 + z);
      clouds.setMatrixAt(cloud * puffs.length + i, matrix);
    });
  }
  return clouds;
}

export function createYardView(arena) {
  const clouds = createClouds();
  const group = new THREE.Group();
  group.add(createGround(), createSky(), clouds, ...arena.ramps.map(createRamp));
  return {
    group,
    step(dt) { clouds.rotation.y += dt * 0.004; },
  };
}
