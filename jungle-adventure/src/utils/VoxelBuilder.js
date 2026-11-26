import { BLOCK } from '../constants.js';

/**
 * Fill a rectangular region in VoxelWorld with a block type.
 * All coordinates in world-space voxels.
 */
export function placeBox(world, x, y, z, w, h, d, blockId) {
  for (let dx = 0; dx < w; dx++)
    for (let dy = 0; dy < h; dy++)
      for (let dz = 0; dz < d; dz++)
        world.setVoxel(x + dx, y + dy, z + dz, blockId);
}

/** Fill a sphere of radius r centred at (cx,cy,cz). */
export function fillSphere(world, cx, cy, cz, r, blockId) {
  const ri = Math.ceil(r);
  for (let dx = -ri; dx <= ri; dx++)
    for (let dy = -ri; dy <= ri; dy++)
      for (let dz = -ri; dz <= ri; dz++)
        if (dx*dx + dy*dy + dz*dz <= r*r)
          world.setVoxel(cx + dx, cy + dy, cz + dz, blockId);
}

/** Draw a single-voxel-wide line using Bresenham 3D. */
export function placeLine(world, x1, y1, z1, x2, y2, z2, blockId) {
  let dx = Math.abs(x2-x1), dy = Math.abs(y2-y1), dz = Math.abs(z2-z1);
  const sx = x1<x2?1:-1, sy = y1<y2?1:-1, sz = z1<z2?1:-1;
  let x=x1, y=y1, z=z1;
  const dm = Math.max(dx,dy,dz);
  let i = dm, ex = dm/2, ey = dm/2, ez = dm/2;
  while (i-- >= 0) {
    world.setVoxel(x, y, z, blockId);
    ex -= dx; ey -= dy; ez -= dz;
    if (ex < 0) { x += sx; ex += dm; }
    if (ey < 0) { y += sy; ey += dm; }
    if (ez < 0) { z += sz; ez += dm; }
  }
}

// ─── Three.js voxel mesh builders (for animals / gun) ───────────────────────
import * as THREE from 'three';

/**
 * Build a THREE.Group representing an animal from a descriptor array.
 * Each descriptor: { x, y, z, w, h, d, color }
 * x/y/z are the part's LOCAL centre position.
 */
export function buildAnimalGroup(parts) {
  const group = new THREE.Group();
  for (const p of parts) {
    const geo = new THREE.BoxGeometry(p.w, p.h, p.d);
    const mat = new THREE.MeshLambertMaterial({ color: p.color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(p.x, p.y, p.z);
    if (p.name) mesh.name = p.name;
    group.add(mesh);
  }
  return group;
}

// ─── Animal part descriptors ───────────────────────────────────────────────

export const ANIMAL_PARTS = {

  rabbit: [
    { name:'body', x:0,   y:0.25, z:0,   w:0.40, h:0.30, d:0.60, color:0xCCCCCC },
    { name:'head', x:0,   y:0.55, z:0.22,w:0.28, h:0.28, d:0.28, color:0xCCCCCC },
    { name:'earL', x:-0.10,y:0.88,z:0.22,w:0.09, h:0.38, d:0.09, color:0xDDAAAA },
    { name:'earR', x: 0.10,y:0.88,z:0.22,w:0.09, h:0.38, d:0.09, color:0xDDAAAA },
    { name:'tail', x:0,   y:0.28, z:-0.35,w:0.12,h:0.12,d:0.12, color:0xEEEEEE },
  ],

  deer: [
    { name:'body', x:0,   y:0.60, z:0,   w:0.60, h:0.70, d:1.20, color:0x8B5A2B },
    { name:'neck', x:0,   y:1.15, z:0.40,w:0.28, h:0.50, d:0.28, color:0x8B5A2B },
    { name:'head', x:0,   y:1.55, z:0.60,w:0.38, h:0.38, d:0.45, color:0x8B5A2B },
    { name:'antL', x:-0.18,y:1.95,z:0.60,w:0.07, h:0.45, d:0.07, color:0x5A3000 },
    { name:'antR', x: 0.18,y:1.95,z:0.60,w:0.07, h:0.45, d:0.07, color:0x5A3000 },
    { name:'legFL',x:-0.20,y:0,   z:0.38,w:0.13, h:0.60, d:0.13, color:0x6B3A10 },
    { name:'legFR',x: 0.20,y:0,   z:0.38,w:0.13, h:0.60, d:0.13, color:0x6B3A10 },
    { name:'legBL',x:-0.20,y:0,   z:-0.38,w:0.13,h:0.60,d:0.13, color:0x6B3A10 },
    { name:'legBR',x: 0.20,y:0,   z:-0.38,w:0.13,h:0.60,d:0.13, color:0x6B3A10 },
  ],

  hen: [
    { name:'body', x:0,   y:0.30, z:0,   w:0.40, h:0.40, d:0.60, color:0xF0F0E0 },
    { name:'head', x:0,   y:0.78, z:0.22,w:0.28, h:0.25, d:0.28, color:0xF0F0E0 },
    { name:'beak', x:0,   y:0.76, z:0.38,w:0.09, h:0.09, d:0.13, color:0xFFCC00 },
    { name:'comb', x:0,   y:0.98, z:0.20,w:0.09, h:0.14, d:0.18, color:0xFF2200 },
    { name:'tail', x:0,   y:0.52, z:-0.36,w:0.28,h:0.38,d:0.13, color:0xE0E0D0 },
    { name:'wingL',x:-0.24,y:0.35,z:0,   w:0.08, h:0.30, d:0.50, color:0xDDDDCC },
    { name:'wingR',x: 0.24,y:0.35,z:0,   w:0.08, h:0.30, d:0.50, color:0xDDDDCC },
  ],

  goat: [
    { name:'body', x:0,   y:0.55, z:0,   w:0.55, h:0.65, d:0.95, color:0xE8E8D0 },
    { name:'head', x:0,   y:1.18, z:0.42,w:0.38, h:0.34, d:0.40, color:0xE8E8D0 },
    { name:'hornL',x:-0.16,y:1.52,z:0.42,w:0.07,h:0.28,d:0.07,  color:0x8B7355 },
    { name:'hornR',x: 0.16,y:1.52,z:0.42,w:0.07,h:0.28,d:0.07,  color:0x8B7355 },
    { name:'beard',x:0,   y:0.88, z:0.52,w:0.09,h:0.18,d:0.09,  color:0xCCCCAA },
    { name:'legFL',x:-0.18,y:0,   z:0.33,w:0.12,h:0.55,d:0.12,  color:0xD8D8C0 },
    { name:'legFR',x: 0.18,y:0,   z:0.33,w:0.12,h:0.55,d:0.12,  color:0xD8D8C0 },
    { name:'legBL',x:-0.18,y:0,   z:-0.33,w:0.12,h:0.55,d:0.12, color:0xD8D8C0 },
    { name:'legBR',x: 0.18,y:0,   z:-0.33,w:0.12,h:0.55,d:0.12, color:0xD8D8C0 },
  ],

  lion: [
    { name:'body', x:0,   y:0.80, z:0,   w:0.88, h:0.95, d:1.55, color:0xDAA520 },
    { name:'mane', x:0,   y:1.65, z:0.52,w:0.92, h:0.92, d:0.72, color:0x8B4513 },
    { name:'head', x:0,   y:1.72, z:0.78,w:0.70, h:0.68, d:0.70, color:0xDAA520 },
    { name:'snout',x:0,   y:1.60, z:1.05,w:0.40, h:0.32, d:0.30, color:0xC89A18 },
    { name:'legFL',x:-0.30,y:0,   z:0.55,w:0.22, h:0.80, d:0.22, color:0xC89A18 },
    { name:'legFR',x: 0.30,y:0,   z:0.55,w:0.22, h:0.80, d:0.22, color:0xC89A18 },
    { name:'legBL',x:-0.30,y:0,   z:-0.55,w:0.22,h:0.80,d:0.22,  color:0xC89A18 },
    { name:'legBR',x: 0.30,y:0,   z:-0.55,w:0.22,h:0.80,d:0.22,  color:0xC89A18 },
    { name:'tail', x:0,   y:1.10, z:-0.95,w:0.11,h:0.11,d:0.65,  color:0xDAA520 },
    { name:'tuft', x:0,   y:1.10, z:-1.35,w:0.18,h:0.18,d:0.18,  color:0x8B4513 },
  ],

  wolf: [
    { name:'body', x:0,   y:0.65, z:0,   w:0.55, h:0.75, d:1.15, color:0x808080 },
    { name:'head', x:0,   y:1.28, z:0.48,w:0.45, h:0.45, d:0.55, color:0x808080 },
    { name:'snout',x:0,   y:1.16, z:0.72,w:0.25, h:0.20, d:0.25, color:0x666666 },
    { name:'earL', x:-0.18,y:1.60,z:0.44,w:0.12,h:0.20,d:0.12,   color:0x707070 },
    { name:'earR', x: 0.18,y:1.60,z:0.44,w:0.12,h:0.20,d:0.12,   color:0x707070 },
    { name:'legFL',x:-0.20,y:0,   z:0.38,w:0.14,h:0.65,d:0.14,   color:0x707070 },
    { name:'legFR',x: 0.20,y:0,   z:0.38,w:0.14,h:0.65,d:0.14,   color:0x707070 },
    { name:'legBL',x:-0.20,y:0,   z:-0.38,w:0.14,h:0.65,d:0.14,  color:0x707070 },
    { name:'legBR',x: 0.20,y:0,   z:-0.38,w:0.14,h:0.65,d:0.14,  color:0x707070 },
    { name:'tail', x:0,   y:1.05, z:-0.78,w:0.12,h:0.12,d:0.55,  color:0x909090 },
  ],

  tiger: [
    { name:'body', x:0,   y:0.80, z:0,   w:0.90, h:1.00, d:1.55, color:0xFF6600 },
    { name:'strL', x:-0.46,y:0.80, z:0.25,w:0.10,h:1.00,d:0.22,  color:0x111111 },
    { name:'strR', x: 0.46,y:0.80, z:0.25,w:0.10,h:1.00,d:0.22,  color:0x111111 },
    { name:'strL2',x:-0.46,y:0.80, z:-0.25,w:0.10,h:1.00,d:0.22, color:0x111111 },
    { name:'strR2',x: 0.46,y:0.80, z:-0.25,w:0.10,h:1.00,d:0.22, color:0x111111 },
    { name:'head', x:0,   y:1.72, z:0.75,w:0.75, h:0.72, d:0.72, color:0xFF6600 },
    { name:'muzzle',x:0,  y:1.58, z:1.02,w:0.46,h:0.36,d:0.36,   color:0xFFEECC },
    { name:'earL', x:-0.30,y:2.05,z:0.72,w:0.16,h:0.20,d:0.12,   color:0xFF5500 },
    { name:'earR', x: 0.30,y:2.05,z:0.72,w:0.16,h:0.20,d:0.12,   color:0xFF5500 },
    { name:'legFL',x:-0.32,y:0,   z:0.58,w:0.24,h:0.80,d:0.24,   color:0xEE5500 },
    { name:'legFR',x: 0.32,y:0,   z:0.58,w:0.24,h:0.80,d:0.24,   color:0xEE5500 },
    { name:'legBL',x:-0.32,y:0,   z:-0.58,w:0.24,h:0.80,d:0.24,  color:0xEE5500 },
    { name:'legBR',x: 0.32,y:0,   z:-0.58,w:0.24,h:0.80,d:0.24,  color:0xEE5500 },
    { name:'tail', x:0,   y:1.15, z:-1.02,w:0.12,h:0.12,d:0.62,  color:0xFF6600 },
  ],
};
