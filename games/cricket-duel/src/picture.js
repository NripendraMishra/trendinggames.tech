import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

/** A texture drawn by paint(ctx, width, height). repeat: whether it tiles. */
export function picture(width, height, paint, { repeat = false, anisotropy = 8 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = anisotropy;
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}
