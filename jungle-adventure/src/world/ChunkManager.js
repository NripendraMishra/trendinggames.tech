import { WORLD_CHUNKS } from '../constants.js';
import { meshChunk } from './ChunkMesher.js';

export class ChunkManager {
  constructor(scene, world) {
    this.scene  = scene;
    this.world  = world;
    this._meshes = new Map(); // key -> { solidMesh, waterMesh }
  }

  /** Build all chunk meshes (call after terrain generation). */
  buildAll() {
    for (let cx = 0; cx < WORLD_CHUNKS; cx++)
      for (let cz = 0; cz < WORLD_CHUNKS; cz++)
        this._buildChunk(cx, cz);
  }

  /** Rebuild a single chunk (after a voxel is modified). */
  rebuildChunk(cx, cz) {
    this._disposeChunk(cx, cz);
    this._buildChunk(cx, cz);
  }

  _buildChunk(cx, cz) {
    const key = `${cx},${cz}`;
    const { solidMesh, waterMesh } = meshChunk(this.world, cx, cz);
    if (solidMesh) this.scene.add(solidMesh);
    if (waterMesh) this.scene.add(waterMesh);
    this._meshes.set(key, { solidMesh, waterMesh });
  }

  _disposeChunk(cx, cz) {
    const key = `${cx},${cz}`;
    const entry = this._meshes.get(key);
    if (!entry) return;
    for (const mesh of [entry.solidMesh, entry.waterMesh]) {
      if (!mesh) continue;
      this.scene.remove(mesh);
      mesh.geometry.dispose();
    }
    this._meshes.delete(key);
  }

  /** Returns array of solid meshes for raycasting. */
  getSolidMeshes() {
    const out = [];
    for (const { solidMesh } of this._meshes.values())
      if (solidMesh) out.push(solidMesh);
    return out;
  }
}
