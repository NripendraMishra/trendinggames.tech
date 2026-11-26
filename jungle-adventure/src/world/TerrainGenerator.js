import {
  WORLD_SIZE, MAX_HEIGHT, SEA_LEVEL,
  BLOCK, CHUNK_SIZE, WORLD_CHUNKS
} from '../constants.js';
import { PalmTree } from '../structures/PalmTree.js';
import { MangoTree } from '../structures/MangoTree.js';

const FLAT_HEIGHT = 10; // constant surface level for the whole world

export class TerrainGenerator {
  constructor(world) {
    this.world = world;
    this.surfaceY = new Uint8Array(WORLD_SIZE * WORLD_SIZE);
    this.villageCenter = { x: Math.floor(WORLD_SIZE / 2), z: Math.floor(WORLD_SIZE / 2) };
  }

  generate(onProgress) {
    onProgress?.('Filling terrain…', 0.20);
    this._fillFlat();
    onProgress?.('Placing ores…', 0.55);
    this._placeOres();
    onProgress?.('Growing trees…', 0.75);
    this._placeTrees();
    onProgress?.('Done.', 1.00);
  }

  _fillFlat() {
    const h = FLAT_HEIGHT;
    for (let x = 0; x < WORLD_SIZE; x++) {
      for (let z = 0; z < WORLD_SIZE; z++) {
        this.surfaceY[x * WORLD_SIZE + z] = h;
        // Grass on top
        this.world.setVoxel(x, h, z, BLOCK.GRASS);
        // 2 dirt layers below
        this.world.setVoxel(x, h - 1, z, BLOCK.DIRT);
        this.world.setVoxel(x, h - 2, z, BLOCK.DIRT);
        // Stone all the way down
        for (let y = h - 3; y >= 0; y--)
          this.world.setVoxel(x, y, z, BLOCK.STONE);
      }
    }
  }

  _placeOres() {
    const ores = [
      { id: BLOCK.IRON_ORE,   minDepth: 3,  maxDepth: 7,  freq: 0.06 },
      { id: BLOCK.GOLD_ORE,   minDepth: 5,  maxDepth: 9,  freq: 0.03 },
      { id: BLOCK.SILVER_ORE, minDepth: 4,  maxDepth: 8,  freq: 0.025 },
      { id: BLOCK.BRONZE_ORE, minDepth: 3,  maxDepth: 8,  freq: 0.04 },
    ];
    for (let x = 0; x < WORLD_SIZE; x++) {
      for (let z = 0; z < WORLD_SIZE; z++) {
        for (const ore of ores) {
          if (Math.random() < ore.freq) {
            const dy = ore.minDepth + Math.floor(Math.random() * (ore.maxDepth - ore.minDepth));
            const y  = FLAT_HEIGHT - dy;
            if (y > 0 && this.world.getVoxel(x, y, z) === BLOCK.STONE)
              this.world.setVoxel(x, y, z, ore.id);
          }
        }
      }
    }
  }

  _placeTrees() {
    const vc = this.villageCenter;
    const VILLAGE_CLEAR = 20;
    for (let x = 3; x < WORLD_SIZE - 3; x += 1) {
      for (let z = 3; z < WORLD_SIZE - 3; z += 1) {
        const dx = x - vc.x, dz = z - vc.z;
        if (dx*dx + dz*dz < VILLAGE_CLEAR * VILLAGE_CLEAR) continue;
        const r = Math.random();
        if (r < 0.010) {
          PalmTree.build(this.world, x, FLAT_HEIGHT + 1, z);
        } else if (r < 0.016) {
          MangoTree.build(this.world, x, FLAT_HEIGHT + 1, z);
        }
      }
    }
  }

  getSurfaceY(x, z) {
    x = Math.floor(x); z = Math.floor(z);
    if (x < 0 || x >= WORLD_SIZE || z < 0 || z >= WORLD_SIZE) return FLAT_HEIGHT;
    return this.surfaceY[x * WORLD_SIZE + z];
  }
}
