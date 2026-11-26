import { BLOCK, WORLD_SIZE } from '../constants.js';
import { placeBox } from '../utils/VoxelBuilder.js';

export class VillageHouse {
  constructor(world, terrain) {
    this.world   = world;
    this.terrain = terrain;
  }

  build() {
    const cx = Math.floor(WORLD_SIZE / 2);
    const cz = Math.floor(WORLD_SIZE / 2);
    const baseY = this.terrain.getSurfaceY(cx, cz) + 1;

    const W = 12, H = 7, D = 10;
    const x0 = cx - Math.floor(W / 2);
    const z0 = cz - Math.floor(D / 2);

    // Flatten ground under house
    for (let dx = -2; dx < W + 2; dx++)
      for (let dz2 = -2; dz2 < D + 2; dz2++)
        this._flattenColumn(x0 + dx, z0 + dz2, baseY - 1);

    // Floor
    placeBox(this.world, x0, baseY, z0, W, 1, D, BLOCK.MUD);

    // Walls — hollow box
    for (let dy = 1; dy <= H; dy++) {
      for (let dx = 0; dx < W; dx++) {
        for (let dz2 = 0; dz2 < D; dz2++) {
          const isWall = dx === 0 || dx === W-1 || dz2 === 0 || dz2 === D-1;
          if (!isWall) continue;
          // Door: front centre-bottom 2 rows
          const isDoor = dz2 === D-1 && (dx === Math.floor(W/2)-1 || dx === Math.floor(W/2)) && dy <= 2;
          // Window: side walls, midheight
          const isWin = dy === 3 && (dz2 === Math.floor(D/2)) && (dx === 0 || dx === W-1);
          if (!isDoor && !isWin)
            this.world.setVoxel(x0 + dx, baseY + dy, z0 + dz2, BLOCK.MUD);
        }
      }
    }

    // Flat wooden roof
    placeBox(this.world, x0 - 1, baseY + H + 1, z0 - 1, W + 2, 1, D + 2, BLOCK.WOOD);
    // Roof edge wall (parapet)
    for (let dx = 0; dx < W + 2; dx++) {
      this.world.setVoxel(x0 - 1 + dx, baseY + H + 2, z0 - 1, BLOCK.MUD);
      this.world.setVoxel(x0 - 1 + dx, baseY + H + 2, z0 + D, BLOCK.MUD);
    }
    for (let dz2 = 0; dz2 < D + 2; dz2++) {
      this.world.setVoxel(x0 - 1, baseY + H + 2, z0 - 1 + dz2, BLOCK.MUD);
      this.world.setVoxel(x0 + W, baseY + H + 2, z0 - 1 + dz2, BLOCK.MUD);
    }

    // Wooden fence around village clearing
    const fR = 16;
    for (let angle = 0; angle < 360; angle += 2) {
      const rad = angle * Math.PI / 180;
      const fx = Math.round(cx + Math.cos(rad) * fR);
      const fz2 = Math.round(cz + Math.sin(rad) * fR);
      const fy = this.terrain.getSurfaceY(fx, fz2) + 1;
      this.world.setVoxel(fx, fy, fz2, BLOCK.WOOD);
      this.world.setVoxel(fx, fy + 1, fz2, BLOCK.WOOD);
    }

    // Store spawn position
    this.spawnX = cx + 0.5;
    this.spawnY = baseY + 2;
    this.spawnZ = cz + 0.5;
  }

  _flattenColumn(x, z, targetY) {
    for (let y = targetY + 1; y < targetY + 15; y++)
      this.world.setVoxel(x, y, z, BLOCK.AIR);
    this.world.setVoxel(x, targetY, z, BLOCK.GRASS);
    for (let y = targetY - 1; y >= Math.max(0, targetY - 2); y--)
      this.world.setVoxel(x, y, z, BLOCK.DIRT);
  }
}
