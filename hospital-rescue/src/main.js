import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { createNoise2D } from 'simplex-noise';
import { VoxelWorld, CHUNK_SIZE } from './VoxelWorld';
import { buildChunkGeometry } from './Mesher';
import { PlayerController } from './PlayerController';

// --- Three.js Setup ---
const scene = new THREE.Scene();
scene.background = new THREE.Color('#87CEEB');
scene.fog = new THREE.Fog('#87CEEB', 20, 100);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);
const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(20, 50, 20);
scene.add(dirLight);

// --- Cannon-es Setup ---
const physicsWorld = new CANNON.World({
  gravity: new CANNON.Vec3(0, -20, 0),
});
// Basic physics material to prevent sliding endlessly
const groundMaterial = new CANNON.Material('ground');
const characterMaterial = new CANNON.Material('character');
const charGroundContact = new CANNON.ContactMaterial(groundMaterial, characterMaterial, {
  friction: 0.0,
  restitution: 0.0,
});
physicsWorld.addContactMaterial(charGroundContact);

// --- Voxel Engine Setup ---
const world = new VoxelWorld();
const noise2D = createNoise2D();

// Texture Atlas (Procedural generation for testing)
const canvas = document.createElement('canvas');
canvas.width = 16 * 16;
canvas.height = 16;
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#4CAF50'; ctx.fillRect(0, 0, 16, 16); // 1: Grass
ctx.fillStyle = '#795548'; ctx.fillRect(16, 0, 16, 16); // 2: Dirt
ctx.fillStyle = '#9E9E9E'; ctx.fillRect(32, 0, 16, 16); // 3: Stone
ctx.fillStyle = '#F5F5F5'; ctx.fillRect(48, 0, 16, 16); // 4: Floor
const texture = new THREE.CanvasTexture(canvas);
texture.magFilter = THREE.NearestFilter;
texture.minFilter = THREE.NearestFilter;
const material = new THREE.MeshLambertMaterial({ map: texture });

// Store meshes and bodies for dynamic updates
const chunkMeshes = new Map();
const chunkBodies = new Map();

function getChunkKey(cx, cz) {
  return `${cx},${cz}`;
}

function updateChunkMesh(cx, cz) {
  const key = getChunkKey(cx, cz);
  
  // Remove existing
  if (chunkMeshes.has(key)) {
    scene.remove(chunkMeshes.get(key));
    chunkMeshes.get(key).geometry.dispose();
  }
  if (chunkBodies.has(key)) {
    physicsWorld.removeBody(chunkBodies.get(key));
  }

  // Build Three.js Geometry
  const geometry = buildChunkGeometry(cx, 0, cz, CHUNK_SIZE, world);
  if (geometry.attributes.position.count === 0) return; // Empty chunk
  
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);
  chunkMeshes.set(key, mesh);

  // Build Cannon.js Compound Body (Significantly more stable than Trimesh for Voxels)
  const body = new CANNON.Body({ mass: 0, material: groundMaterial });
  const boxShape = new CANNON.Box(new CANNON.Vec3(0.5, 0.5, 0.5));
  
  const startX = cx * CHUNK_SIZE;
  const startZ = cz * CHUNK_SIZE;
  for (let y = 0; y < CHUNK_SIZE; ++y) {
    for (let z = 0; z < CHUNK_SIZE; ++z) {
      for (let x = 0; x < CHUNK_SIZE; ++x) {
        if (world.getVoxel(startX + x, y, startZ + z)) {
          let exposed = false;
          if (!world.getVoxel(startX+x-1, y, startZ+z) || 
              !world.getVoxel(startX+x+1, y, startZ+z) ||
              !world.getVoxel(startX+x, y-1, startZ+z) ||
              !world.getVoxel(startX+x, y+1, startZ+z) ||
              !world.getVoxel(startX+x, y, startZ+z-1) ||
              !world.getVoxel(startX+x, y, startZ+z+1)) {
            exposed = true;
          }
          if (exposed) {
            // Voxel origin is bottom-left-back, so center is +0.5
            body.addShape(boxShape, new CANNON.Vec3(startX + x + 0.5, y + 0.5, startZ + z + 0.5));
          }
        }
      }
    }
  }
  
  physicsWorld.addBody(body);
  chunkBodies.set(key, body);
}

// Generate chunks around origin
const worldSize = 3; 
for (let cz = 0; cz < worldSize; cz++) {
  for (let cx = 0; cx < worldSize; cx++) {
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    for (let z = 0; z < CHUNK_SIZE; ++z) {
      for (let x = 0; x < CHUNK_SIZE; ++x) {
        const worldX = startX + x;
        const worldZ = startZ + z;
        const height = Math.floor((noise2D(worldX * 0.03, worldZ * 0.03) * 0.5 + 0.5) * 8) + 5;
        for (let y = 0; y < height; ++y) {
          let blockType = 3; 
          if (y === height - 1) blockType = 1; 
          else if (y > height - 4) blockType = 2; 
          world.setVoxel(worldX, y, worldZ, blockType);
        }
      }
    }
    updateChunkMesh(cx, cz);
  }
}

// --- Player & Interactions ---
const player = new PlayerController(camera, document.body, physicsWorld);
player.body.material = characterMaterial;

let selectedBlockType = 4; // Default to Hospital Floor

document.addEventListener('mousedown', (event) => {
  if (document.pointerLockElement !== document.body) return;
  // Left click: 0 (Break), Right click: 2 (Place)
  if (event.button !== 0 && event.button !== 2) return;

  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  
  // Intersect against all chunk meshes
  const intersects = raycaster.intersectObjects(Array.from(chunkMeshes.values()));
  if (intersects.length > 0) {
    const intersect = intersects[0];
    
    // To find the voxel, we offset the hit point slightly back or forward along the normal
    const normalOffset = intersect.face.normal.clone().multiplyScalar(event.button === 0 ? -0.1 : 0.1);
    const p = intersect.point.clone().add(normalOffset);
    
    // Voxel integer coordinates
    const vx = Math.floor(p.x);
    const vy = Math.floor(p.y);
    const vz = Math.floor(p.z);

    if (vy < 0 || vy >= CHUNK_SIZE) return; // Out of bounds for simple engine
    
    // Determine which chunk we modified
    const cx = Math.floor(vx / CHUNK_SIZE);
    const cz = Math.floor(vz / CHUNK_SIZE);

    if (event.button === 0) { // Break
      world.setVoxel(vx, vy, vz, 0);
    } else { // Place
      world.setVoxel(vx, vy, vz, selectedBlockType);
    }

    // Rebuild this chunk
    updateChunkMesh(cx, cz);

    // Also rebuild neighboring chunks if we placed/broke a block on the chunk boundary
    const localX = THREE.MathUtils.euclideanModulo(vx, CHUNK_SIZE);
    const localZ = THREE.MathUtils.euclideanModulo(vz, CHUNK_SIZE);
    if (localX === 0) updateChunkMesh(cx - 1, cz);
    if (localX === CHUNK_SIZE - 1) updateChunkMesh(cx + 1, cz);
    if (localZ === 0) updateChunkMesh(cx, cz - 1);
    if (localZ === CHUNK_SIZE - 1) updateChunkMesh(cx, cz + 1);
  }
});

// --- Main Loop ---
const clock = new THREE.Clock();
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.1);
  
  physicsWorld.step(1/60, delta, 3);
  player.update(delta);
  
  renderer.render(scene, camera);
}
animate();
