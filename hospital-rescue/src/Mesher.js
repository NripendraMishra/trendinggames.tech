import * as THREE from 'three';

// Faces of a cube (Left, Right, Bottom, Top, Back, Front)
const faces = [
  { dir: [ -1,  0,  0 ], corners: [ [0, 1, 0], [0, 0, 0], [0, 1, 1], [0, 0, 1] ], uvRow: 0 },
  { dir: [  1,  0,  0 ], corners: [ [1, 1, 1], [1, 0, 1], [1, 1, 0], [1, 0, 0] ], uvRow: 0 },
  { dir: [  0, -1,  0 ], corners: [ [1, 0, 1], [0, 0, 1], [1, 0, 0], [0, 0, 0] ], uvRow: 1 },
  { dir: [  0,  1,  0 ], corners: [ [0, 1, 1], [1, 1, 1], [0, 1, 0], [1, 1, 0] ], uvRow: 2 },
  { dir: [  0,  0, -1 ], corners: [ [1, 0, 0], [0, 0, 0], [1, 1, 0], [0, 1, 0] ], uvRow: 0 },
  { dir: [  0,  0,  1 ], corners: [ [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1] ], uvRow: 0 },
];

export function buildChunkGeometry(chunkX, chunkY, chunkZ, chunkSize, world) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const startX = chunkX * chunkSize;
  const startY = chunkY * chunkSize;
  const startZ = chunkZ * chunkSize;

  // Extremely basic pseudo-texture map simulation with UVs.
  // We'll map the X axis to voxel id. Y axis is 0.
  // e.g., an atlas that is a horizontal strip of 16x16 tiles.
  const atlasWidthTiles = 16;
  
  for (let y = 0; y < chunkSize; ++y) {
    const voxelY = startY + y;
    for (let z = 0; z < chunkSize; ++z) {
      const voxelZ = startZ + z;
      for (let x = 0; x < chunkSize; ++x) {
        const voxelX = startX + x;
        const voxel = world.getVoxel(voxelX, voxelY, voxelZ);
        if (voxel) {
          // ID mapping to UV
          const uvU = (voxel - 1) / atlasWidthTiles;
          const uHigh = uvU + 1/atlasWidthTiles;

          // Check all 6 directions
          for (const { dir, corners } of faces) {
            const neighbor = world.getVoxel(
              voxelX + dir[0],
              voxelY + dir[1],
              voxelZ + dir[2]
            );
            if (!neighbor) {
              const ndx = positions.length / 3;
              positions.push(
                voxelX + corners[0][0], voxelY + corners[0][1], voxelZ + corners[0][2],
                voxelX + corners[1][0], voxelY + corners[1][1], voxelZ + corners[1][2],
                voxelX + corners[2][0], voxelY + corners[2][1], voxelZ + corners[2][2],
                voxelX + corners[3][0], voxelY + corners[3][1], voxelZ + corners[3][2]
              );
              normals.push(
                ...dir, ...dir, ...dir, ...dir
              );
              uvs.push(
                uvU, 1, 
                uvU, 0, 
                uHigh, 1, 
                uHigh, 0
              );
              indices.push(ndx, ndx + 1, ndx + 2, ndx + 2, ndx + 1, ndx + 3);
            }
          }
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  return geometry;
}
