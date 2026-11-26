import * as THREE from 'three';

export const CHUNK_SIZE = 32;

export class VoxelWorld {
  constructor(options = {}) {
    this.chunkSize = options.chunkSize || CHUNK_SIZE;
    this.chunks = new Map(); // 'x,y,z' -> Uint8Array
  }

  computeChunkId(x, y, z) {
    const chunkX = Math.floor(x / this.chunkSize);
    const chunkY = Math.floor(y / this.chunkSize);
    const chunkZ = Math.floor(z / this.chunkSize);
    return `${chunkX},${chunkY},${chunkZ}`;
  }

  computeVoxelOffset(vx, vy, vz) {
    const { chunkSize } = this;
    const voxelX = THREE.MathUtils.euclideanModulo(vx, chunkSize) | 0;
    const voxelY = THREE.MathUtils.euclideanModulo(vy, chunkSize) | 0;
    const voxelZ = THREE.MathUtils.euclideanModulo(vz, chunkSize) | 0;
    return voxelY * chunkSize * chunkSize + voxelZ * chunkSize + voxelX;
  }

  getChunkForVoxel(x, y, z) {
    return this.chunks.get(this.computeChunkId(x, y, z));
  }

  getVoxel(x, y, z) {
    const chunk = this.getChunkForVoxel(x, y, z);
    if (!chunk) return 0;
    const voxelOffset = this.computeVoxelOffset(x, y, z);
    return chunk[voxelOffset];
  }

  setVoxel(x, y, z, v) {
    let chunk = this.getChunkForVoxel(x, y, z);
    if (!chunk) {
      if (v === 0) return; // don't create new unallocated chunks just for empty space
      chunk = new Uint8Array(this.chunkSize * this.chunkSize * this.chunkSize);
      this.chunks.set(this.computeChunkId(x, y, z), chunk);
    }
    const voxelOffset = this.computeVoxelOffset(x, y, z);
    chunk[voxelOffset] = v;
  }
}
