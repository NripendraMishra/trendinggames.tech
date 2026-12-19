// The yard round the containers: painted ground, ramps, sky and clouds.
import * as THREE from 'three';
import { YARD_HALF } from './arena.js';
import { canvasTexture } from './canvas-texture.js';
import { THEME } from './theme.js';

const GROUND_PIXELS = 2560;
const SLAB = 6; // metres
const SPLATS = 70;

const random = (seed) => { // the same yard every time
  const value = Math.sin(seed * 91.7) * 43758.5453;
  return value - Math.floor(value);
};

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

/** One quarter's own colour, so a player knows which corner this is. */
function paintQuarter(ctx, colour) {
  ctx.fillStyle = colour;
  ctx.globalAlpha = 0.8;
  ctx.beginPath(); // all in one fill, or the overlaps come out darker
  for (const field of [[13.5, 12.5, 17, 18], [1.6, 20, 5.4, 12], [34, 3, 16, 32], [10, 37, 24, 13], [38, 38, 13, 13]]) ctx.roundRect(...field, 1.6);
  ctx.fill();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = THEME.line;
  for (let i = 0; i < 3; i++) { // arrows on the way to the middle
    ctx.beginPath();
    const at = 15 + i * 1.5;
    for (const [x, z] of [[at, at + 1.1], [at, at], [at + 1.1, at], [at + 1.1, at + 0.5], [at + 0.5, at + 0.5], [at + 0.5, at + 1.1]]) ctx.lineTo(x, z);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i * 1.5 < YARD_HALF * 2; i++) { // a kerb along the wall
    ctx.fillStyle = THEME.edge[i & 1];
    ctx.fillRect(i * 1.5 - YARD_HALF, YARD_HALF - 0.6, 1.5, 0.6);
  }
  ctx.strokeStyle = THEME.laneLine;
  ctx.lineWidth = 0.22;
  ctx.setLineDash([1.3, 1]);
  ctx.strokeRect(4 - YARD_HALF, YARD_HALF - 4, (YARD_HALF - 4) * 2, 0); // the way round, along the wall
  ctx.setLineDash([]);
}

/** Old paint on the floor: a blob with drops flung out of it. */
function paintSplat(ctx, seed) {
  ctx.fillStyle = THEME.splats[seed % THEME.splats.length];
  ctx.save();
  ctx.translate((random(seed) - 0.5) * YARD_HALF * 1.85, (random(seed + 0.3) - 0.5) * YARD_HALF * 1.85);
  const size = 0.5 + random(seed + 0.6) * 0.9;
  ctx.beginPath();
  for (let i = 0; i < 9; i++) {
    const angle = ((i + random(seed + i)) / 9) * Math.PI * 2;
    const reach = size * (0.5 + random(seed + i * 3.1) * 1.1);
    const drop = size * (0.1 + random(seed + i * 5.3) * 0.16);
    const [x, z] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
    ctx.moveTo(x + drop, z);
    ctx.arc(x, z, drop, 0, Math.PI * 2);
  }
  ctx.moveTo(size * 0.72, 0);
  ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Drawn in metres, with the yard's middle at (0, 0). */
function paintGround(ctx, pixels) {
  ctx.scale(pixels / (YARD_HALF * 2), pixels / (YARD_HALF * 2));
  ctx.translate(YARD_HALF, YARD_HALF);
  ctx.fillStyle = THEME.ground;
  ctx.fillRect(-YARD_HALF, -YARD_HALF, YARD_HALF * 2, YARD_HALF * 2);
  ctx.fillStyle = THEME.groundPatch;
  const slabs = YARD_HALF / SLAB;
  for (let i = -slabs; i < slabs; i++) for (let j = -slabs; j < slabs; j++) if ((i + j) % 2 === 0) ctx.fillRect(i * SLAB, j * SLAB, SLAB, SLAB);
  for (const colour of THEME.zones) {
    ctx.rotate(Math.PI / 2);
    paintQuarter(ctx, colour);
  }
  for (const [radius, colour] of [[6.9, THEME.line], [6.4, THEME.middle]]) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = THEME.middleStar;
  drawStar(ctx, 4.6);
  for (let seed = 0; seed < SPLATS; seed++) paintSplat(ctx, seed);
}

function createGround() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(YARD_HALF * 2, YARD_HALF * 2).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: canvasTexture(GROUND_PIXELS, paintGround) }),
  );
  ground.receiveShadow = true;
  return ground;
}

/** Yellow with dark arrows pointing up the slope. */
function paintRamp(ctx, size) {
  ctx.fillStyle = THEME.ramp;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = THEME.rampStripe;
  ctx.lineWidth = 13;
  for (let y = 20; y < size; y += 44) {
    ctx.beginPath();
    ctx.moveTo(60, y + 22);
    ctx.lineTo(size / 2, y);
    ctx.lineTo(size - 60, y + 22);
    ctx.stroke();
  }
}

function createRamps(ramps) {
  const bodyPaint = new THREE.MeshLambertMaterial({ color: THEME.rampBody });
  const deckPaint = new THREE.MeshLambertMaterial({ map: canvasTexture(256, paintRamp) });
  return ramps.map(({ x, z, yaw, halfX, halfZ, height }) => {
    const side = new THREE.Shape([new THREE.Vector2(-halfZ, 0), new THREE.Vector2(halfZ, 0), new THREE.Vector2(halfZ, height)]);
    // drawn in z-y and pushed out along x
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(side, { depth: halfX * 2, bevelEnabled: false }).translate(0, 0, -halfX).rotateY(-Math.PI / 2), bodyPaint);
    const slope = Math.atan2(height, halfZ * 2);
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(halfX * 2, Math.hypot(height, halfZ * 2)).rotateX(-Math.PI / 2).rotateY(Math.PI).rotateX(-slope), deckPaint);
    deck.position.y = height / 2 + 0.02;
    const ramp = new THREE.Group();
    ramp.add(body, deck);
    body.castShadow = body.receiveShadow = deck.receiveShadow = true;
    ramp.position.set(x, 0, z);
    ramp.rotation.y = yaw;
    return ramp;
  });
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
  group.add(createGround(), createSky(), clouds, ...createRamps(arena.ramps));
  return {
    group,
    step(dt) { clouds.rotation.y += dt * 0.004; },
  };
}
