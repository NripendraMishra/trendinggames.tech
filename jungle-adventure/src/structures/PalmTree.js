import { BLOCK } from '../constants.js';
import { placeLine } from '../utils/VoxelBuilder.js';

export class PalmTree {
  static build(world, x, y, z) {
    const height = 5 + Math.floor(Math.random() * 4);

    // Trunk — slight curve
    for (let i = 0; i < height; i++) {
      const lean = i > height - 2 ? 1 : 0;
      world.setVoxel(x + lean, y + i, z, BLOCK.WOOD);
    }

    // Crown at top
    const ty = y + height;
    const tx = x + 1; // leaning top
    const leafOffsets = [
      [0,0,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],
      [2,0,0],[-2,0,0],[0,0,2],[0,0,-2],
      [2,-1,1],[-2,-1,1],[2,-1,-1],[-2,-1,-1],
      [1,-1,2],[-1,-1,2],[1,-1,-2],[-1,-1,-2],
    ];
    for (const [dx,dy,dz2] of leafOffsets)
      world.setVoxel(tx + dx, ty + dy, z + dz2, BLOCK.PALM_LEAF);
  }
}
