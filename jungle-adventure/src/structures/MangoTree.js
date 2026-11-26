import { BLOCK } from '../constants.js';
import { fillSphere } from '../utils/VoxelBuilder.js';

export class MangoTree {
  static build(world, x, y, z) {
    const height = 6 + Math.floor(Math.random() * 3);

    // Trunk
    for (let i = 0; i < height; i++)
      world.setVoxel(x, y + i, z, BLOCK.WOOD);

    // Canopy sphere
    const cy = y + height + 1;
    const r  = 3 + Math.floor(Math.random() * 2);
    fillSphere(world, x, cy, z, r, BLOCK.LEAVES);

    // Mango fruits scattered inside canopy
    const mangoCount = 4 + Math.floor(Math.random() * 6);
    for (let m = 0; m < mangoCount; m++) {
      const angle = Math.random() * Math.PI * 2;
      const dist  = 1 + Math.floor(Math.random() * (r - 1));
      const mx = Math.round(x + Math.cos(angle) * dist);
      const mz = Math.round(z + Math.sin(angle) * dist);
      const my = cy - 1 + Math.floor(Math.random() * 2);
      if (world.getVoxel(mx, my, mz) === BLOCK.LEAVES)
        world.setVoxel(mx, my, mz, BLOCK.MANGO);
    }
  }
}
