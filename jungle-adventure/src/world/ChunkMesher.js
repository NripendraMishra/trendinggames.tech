import * as THREE from 'three';
import { CHUNK_SIZE, MAX_HEIGHT, BLOCK, BLOCK_COLOR } from '../constants.js';

// Face definitions: [normalDir, vertices (4 corners CCW), brightness]
// Brightness gives Minecraft-style shading: top=full, bottom=dark, sides=medium
const FACES = [
  { dir:[0,1,0],  corners:[[0,1,0],[1,1,0],[1,1,1],[0,1,1]], bright:1.00 }, // +Y top
  { dir:[0,-1,0], corners:[[1,0,0],[0,0,0],[0,0,1],[1,0,1]], bright:0.45 }, // -Y bottom
  { dir:[1,0,0],  corners:[[1,0,1],[1,1,1],[1,1,0],[1,0,0]], bright:0.75 }, // +X right
  { dir:[-1,0,0], corners:[[0,0,0],[0,1,0],[0,1,1],[0,0,1]], bright:0.65 }, // -X left
  { dir:[0,0,1],  corners:[[1,0,1],[0,0,1],[0,1,1],[1,1,1]], bright:0.80 }, // +Z front
  { dir:[0,0,-1], corners:[[0,0,0],[1,0,0],[1,1,0],[0,1,0]], bright:0.70 }, // -Z back
];

/**
 * Build a Three.js mesh for a single chunk.
 * Returns { solidMesh, waterMesh } — caller adds to scene.
 */
export function meshChunk(world, cx, cz) {
  const solidPos = [], solidCol = [], solidIdx = [];
  const waterPos = [], waterCol = [], waterIdx = [];

  const ox = cx * CHUNK_SIZE;
  const oz = cz * CHUNK_SIZE;

  for (let lx = 0; lx < CHUNK_SIZE; lx++) {
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let ly = 0; ly < MAX_HEIGHT; ly++) {
        const x = ox + lx, z = oz + lz, y = ly;
        const block = world.getVoxel(x, y, z);
        if (block === BLOCK.AIR) continue;

        const isWater = block === BLOCK.WATER;
        const pos = isWater ? waterPos : solidPos;
        const col = isWater ? waterCol : solidCol;
        const idx = isWater ? waterIdx : solidIdx;

        const color = new THREE.Color(BLOCK_COLOR[block] ?? 0xff00ff);

        for (const face of FACES) {
          const [nx, ny, nz] = face.dir;
          const neighbor = world.getVoxel(x + nx, y + ny, z + nz);

          // Skip face if neighbor is the same type or is solid (hidden)
          if (isWater) {
            if (neighbor === BLOCK.WATER) continue;
            if (neighbor !== BLOCK.AIR) continue; // only show surface water
            if (ny !== 1) continue; // only top face for water
          } else {
            if (neighbor !== BLOCK.AIR && neighbor !== BLOCK.WATER) continue;
          }

          const vi = pos.length / 3;
          const br = face.bright;
          for (const [cx2, cy2, cz2] of face.corners) {
            pos.push(x + cx2, y + cy2, z + cz2);
            col.push(color.r * br, color.g * br, color.b * br);
          }
          idx.push(vi, vi+1, vi+2, vi, vi+2, vi+3);
        }
      }
    }
  }

  return {
    solidMesh: _makeMesh(solidPos, solidCol, solidIdx, false),
    waterMesh: _makeMesh(waterPos, waterCol, waterIdx, true),
  };
}

function _makeMesh(pos, col, idx, transparent) {
  if (idx.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color',    new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    transparent,
    opacity: transparent ? 0.72 : 1,
    depthWrite: !transparent,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}
