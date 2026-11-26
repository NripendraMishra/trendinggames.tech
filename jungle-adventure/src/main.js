import * as THREE from 'three';
import { createScene, createCamera, createRenderer, addLighting } from './rendering/SceneSetup.js';
import { VoxelWorld }       from './world/VoxelWorld.js';
import { TerrainGenerator } from './world/TerrainGenerator.js';
import { ChunkManager }     from './world/ChunkManager.js';
import { VillageHouse }     from './structures/VillageHouse.js';
import { AmmoWorld }        from './physics/AmmoWorld.js';
import { OimoWorld }        from './physics/OimoWorld.js';
import { Player }           from './entities/Player.js';
import { AnimalManager }    from './animals/AnimalManager.js';
import { Gun }              from './systems/Gun.js';
import { Inventory }        from './systems/Inventory.js';
import { HUD, setLoadingProgress, hideLoading } from './ui/HUD.js';
import { BLOCK, ITEM, WORLD_SIZE, MINE_RANGE, MINE_DURATION, SEA_LEVEL } from './constants.js';

// ── Helpers ──────────────────────────────────────────────────────────────────
function worldToChunk(x, z, chunkSize) {
  return { cx: Math.floor(x / chunkSize), cz: Math.floor(z / chunkSize) };
}

function screenToRay(camera) {
  const ray = new THREE.Raycaster();
  ray.setFromCamera({ x: 0, y: 0 }, camera);
  return ray;
}

// ── Bootstrap ────────────────────────────────────────────────────────────────
async function main() {
  setLoadingProgress('Initialising renderer…', 0.05);

  const scene    = createScene();
  const camera   = createCamera();
  const renderer = createRenderer(camera);
  addLighting(scene);

  setLoadingProgress('Initialising physics…', 0.10);

  const voxelWorld = new VoxelWorld();
  const terrain    = new TerrainGenerator(voxelWorld);

  // Generate terrain (fills voxelWorld)
  terrain.generate((msg, p) => setLoadingProgress(msg, 0.10 + p * 0.45));

  setLoadingProgress('Building village…', 0.58);
  const village = new VillageHouse(voxelWorld, terrain);
  village.build();

  setLoadingProgress('Meshing world…', 0.65);
  const chunkMgr = new ChunkManager(scene, voxelWorld);
  chunkMgr.buildAll();

  setLoadingProgress('Starting physics engine…', 0.75);

  // Build heightmap Float32Array for Ammo terrain body
  const hmap = new Float32Array(WORLD_SIZE * WORLD_SIZE);
  for (let x = 0; x < WORLD_SIZE; x++)
    for (let z = 0; z < WORLD_SIZE; z++)
      hmap[x * WORLD_SIZE + z] = terrain.getSurfaceY(x, z);

  const ammoWorld = new AmmoWorld();
  await ammoWorld.init(hmap);

  const oimoWorld = new OimoWorld();

  setLoadingProgress('Spawning entities…', 0.85);

  const inventory    = new Inventory();
  const player       = new Player(camera, renderer, ammoWorld, terrain, scene);
  player.spawnAt(village.spawnX, village.spawnY, village.spawnZ);

  const gun          = new Gun(scene, camera);
  const animalMgr    = new AnimalManager(scene, terrain, oimoWorld);
  animalMgr.spawnAll();

  const hud = new HUD();

  setLoadingProgress('Done!', 1.0);
  setTimeout(hideLoading, 400);

  // ── Mining state ────────────────────────────────────────────────────────────
  let mineTimer = 0;
  let mineTarget = null; // { x,y,z }

  // ── Input — shoot on click (while locked) ───────────────────────────────────
  let prevAliveMap = new Map();
  renderer.domElement.addEventListener('mousedown', e => {
    if (!player.isLocked) return;
    if (e.button === 0) {
      const result = gun.shoot(animalMgr, chunkMgr.getSolidMeshes());
      if (result?.hit === 'animal' && !result.animal.alive) {
        hud.addKill(result.animal.type);
      }
    }
  });

  // R key — reload
  window.addEventListener('keydown', e => {
    if (e.code === 'KeyR' && player.isLocked) gun.reload();
  });

  // ── Game loop ────────────────────────────────────────────────────────────────
  const clock = new THREE.Clock();

  function loop() {
    requestAnimationFrame(loop);
    const delta = Math.min(clock.getDelta(), 0.05);

    // ── Physics step ──────────────────────────────────────────────────────────
    ammoWorld.step(delta);
    oimoWorld.step(delta);

    // ── Player update ─────────────────────────────────────────────────────────
    player.update(delta);

    // ── Predator damage ───────────────────────────────────────────────────────
    const dmg = animalMgr.drainPlayerDamage();
    if (dmg > 0) player.takeDamage(dmg);

    // ── Animals ───────────────────────────────────────────────────────────────
    animalMgr.update(delta, player.position);

    // ── Auto-collect loot near player ─────────────────────────────────────────
    animalMgr.collectNearbyLoot(player.position, inventory);

    // ── Gun update ────────────────────────────────────────────────────────────
    gun.update(delta);

    // ── Mine with E key ───────────────────────────────────────────────────────
    if (player.isLocked && player.keys.e) {
      const ray = screenToRay(camera);
      const hits = ray.intersectObjects(chunkMgr.getSolidMeshes());
      if (hits.length > 0 && hits[0].distance < MINE_RANGE) {
        const pt = hits[0].point.clone().addScaledVector(hits[0].face.normal, -0.5);
        const bx = Math.floor(pt.x), by = Math.floor(pt.y), bz = Math.floor(pt.z);
        const blockId = voxelWorld.getVoxel(bx, by, bz);
        const oreMap = {
          [BLOCK.IRON_ORE]:   ITEM.IRON,
          [BLOCK.GOLD_ORE]:   ITEM.GOLD,
          [BLOCK.SILVER_ORE]: ITEM.SILVER,
          [BLOCK.BRONZE_ORE]: ITEM.BRONZE,
        };
        if (oreMap[blockId]) {
          const isSameTarget = mineTarget && mineTarget.x===bx && mineTarget.y===by && mineTarget.z===bz;
          if (!isSameTarget) { mineTimer = 0; mineTarget = { x:bx, y:by, z:bz, ore:oreMap[blockId] }; }
          mineTimer += delta * 1000;
          hud.setMiningProgress(mineTimer / MINE_DURATION);
          hud.setInteractPrompt('[E] Mining ore…');
          if (mineTimer >= MINE_DURATION) {
            inventory.add(mineTarget.ore, 1);
            voxelWorld.setVoxel(bx, by, bz, BLOCK.STONE);
            const { cx, cz } = worldToChunk(bx, bz, 32);
            chunkMgr.rebuildChunk(cx, cz);
            mineTimer = 0; mineTarget = null;
            hud.setMiningProgress(0);
            hud.setInteractPrompt('');
          }
        } else {
          mineTimer = 0; mineTarget = null;
          hud.setMiningProgress(0);
          const nearLoot = animalMgr.animals.some(a => !a.alive && a._lootDropped &&
            a.pos.distanceTo(player.position) < 3);
          hud.setInteractPrompt(nearLoot ? '[E] Collect loot' : '');
        }
      } else {
        mineTimer = 0; mineTarget = null;
        hud.setMiningProgress(0);
        hud.setInteractPrompt('');
      }
    } else {
      mineTimer = 0; mineTarget = null; hud.setMiningProgress(0);
      const nearLoot = animalMgr.animals.some(a =>
        !a.alive && a._lootDropped && a.pos.distanceTo(player.position) < 3
      );
      hud.setInteractPrompt(nearLoot ? '[E] Collect loot' : '');
    }

    // ── HUD update ────────────────────────────────────────────────────────────
    hud.update(player, gun);

    // ── Render ────────────────────────────────────────────────────────────────
    renderer.render(scene, camera);
  }

  loop();
}

main().catch(err => {
  console.error('Fatal init error:', err);
  document.getElementById('loading-msg').textContent = `Error: ${err.message}`;
});
