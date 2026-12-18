// The picture of a soft glow round a light.
import * as THREE from 'three';

export function haloTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const draw = canvas.getContext('2d');
  const glow = draw.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, strength] of [[0, 0.9], [0.25, 0.42], [0.6, 0.1], [1, 0]]) glow.addColorStop(at, `rgba(255,255,255,${strength})`);
  draw.fillStyle = glow;
  draw.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
