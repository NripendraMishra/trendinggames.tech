import { CHUNK_SIZE, WORLD_SIZE, MAX_HEIGHT, BLOCK } from '../constants.js';

export class VoxelWorld {
  constructor() {
    // Flat Uint8Array per chunk key "cx,cz"
    this._chunks = new Map();
    // Height cache [x * WORLD_SIZE + z]
    this._heights = new Int8Array(WORLD_SIZE * WORLD_SIZE).fill(-1);
  }

  _key(cx, cz) { return `${cx},${cz}`; }

  _chunkFor(x, z) {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const key = this._key(cx, cz);
    if (!this._chunks.has(key)) {
      this._chunks.set(key, new Uint8Array(CHUNK_SIZE * MAX_HEIGHT * CHUNK_SIZE));
    }
    return this._chunks.get(key);
  }

  _localIndex(x, y, z) {
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return (lx * MAX_HEIGHT + y) * CHUNK_SIZE + lz;
  }

  getVoxel(x, y, z) {
    if (x < 0 || x >= WORLD_SIZE || y < 0 || y >= MAX_HEIGHT || z < 0 || z >= WORLD_SIZE) return BLOCK.AIR;
    const chunk = this._chunkFor(x, z);
    return chunk[this._localIndex(x, y, z)];
  }

  setVoxel(x, y, z, v) {
    if (x < 0 || x >= WORLD_SIZE || y < 0 || y >= MAX_HEIGHT || z < 0 || z >= WORLD_SIZE) return;
    const chunk = this._chunkFor(x, z);
    chunk[this._localIndex(x, y, z)] = v;
    // Invalidate height cache for this column
    this._heights[x * WORLD_SIZE + z] = -1;
  }

  /** Returns the Y of the topmost solid (non-air, non-water) block in column x,z. */
  getHeightAt(x, z) {
    x = Math.floor(x); z = Math.floor(z);
    if (x < 0 || x >= WORLD_SIZE || z < 0 || z >= WORLD_SIZE) return 0;
    const idx = x * WORLD_SIZE + z;
    if (this._heights[idx] >= 0) return this._heights[idx];
    for (let y = MAX_HEIGHT - 1; y >= 0; y--) {
      const b = this.getVoxel(x, y, z);
      if (b !== BLOCK.AIR && b !== BLOCK.WATER) {
        this._heights[idx] = y;
        return y;
      }
    }
    this._heights[idx] = 0;
    return 0;
  }

  /** Returns true if position is solid (walkable surface). */
  isSolid(x, y, z) {
    const b = this.getVoxel(Math.floor(x), Math.floor(y), Math.floor(z));
    return b !== BLOCK.AIR && b !== BLOCK.WATER;
  }

  /** Get all chunk keys. */
  getChunkKeys() { return this._chunks.keys(); }

  /** Get raw chunk data for meshing. */
  getChunkData(cx, cz) { return this._chunks.get(this._key(cx, cz)) || null; }
}
