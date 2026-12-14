// Small pixel textures drawn in code (no image files): a base colour with per-pixel noise, shown with no
// smoothing and no mipmaps, like the PS1 (far textures shimmer, which is part of the look).
import * as THREE from 'three';

const SIZE = 32; // pixels per side

/** spread: how far (0..1) each pixel's brightness may move away from the base colour. */
export function createPixelTexture(baseColour, spread, seed) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d');
  // the canvas takes sRGB values; THREE.Color keeps linear ones, so read it back as sRGB
  const base = new THREE.Color(baseColour).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
  const random = seededRandom(seed);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const shade = 1 + (random() * 2 - 1) * spread;
      context.fillStyle = `rgb(${channel(base.r, shade)},${channel(base.g, shade)},${channel(base.b, shade)})`;
      context.fillRect(x, y, 1, 1);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function channel(value, shade) {
  return Math.round(Math.min(1, value * shade) * 255);
}

// the same seed gives the same texture every visit (repeatable screenshots)
function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
