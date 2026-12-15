// The khet's drifting fog: low, pale patches floating slowly across the road (both versions). A few dozen patches
// are kept ahead of the car: one left behind is moved on ahead, so they last the whole level. A patch thins as
// the car drives into it, or it would fill the screen with one flat sheet.
import * as THREE from 'three';
import { seededRandom } from './random.js';
import { poseAt } from './course.js';

const PATCH = {
  count: 25,
  behind: 15, // metres behind the car a patch is moved on ahead
  ahead: 90, // metres ahead it is moved to
  across: 18, // metres either side of the road's middle it drifts over
  width: [8, 14], // metres
  height: [2, 3.5],
  lift: [0.5, 2], // metres from the ground to its middle
  driftSpeed: [0.4, 1.0], // m/s across the road
  thinFrom: 10, // metres from the eye it starts to thin, gone at thinTo
  thinTo: 3,
};
const COLOUR = { day: '#e4e8e6', night: '#3a3f48' };
const OPACITY = { day: 0.45, night: 0.5 };
const TEXTURE_SIZE = 16; // a coarse blob: PS1 sprites were low-res
const ALPHA_STEPS = 4;

/** levelId: the level the patches float in. Returns { group, update(dt, carS, eye) }: eye = the camera's world position. */
export function createDriftFog(course, levelId, isNight) {
  const levelIndex = course.levels.findIndex((level) => level.id === levelId);
  const start = course.levelStarts[levelIndex];
  const end = course.levelStarts[levelIndex + 1] ?? course.length;
  const random = seededRandom(1313);
  const between = ([low, high]) => low + random() * (high - low);
  const texture = blobTexture();
  const group = new THREE.Group();
  const patches = Array.from({ length: PATCH.count }, () => {
    const material = new THREE.SpriteMaterial({ map: texture, color: isNight ? COLOUR.night : COLOUR.day, depthWrite: false });
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(between(PATCH.width), between(PATCH.height), 1);
    group.add(sprite);
    const drift = between(PATCH.driftSpeed) * (random() < 0.5 ? -1 : 1);
    return { sprite, s: null, lateral: 0, lift: between(PATCH.lift), drift };
  });
  const opacity = isNight ? OPACITY.night : OPACITY.day;

  function update(dt, carS, eye) {
    for (const patch of patches) {
      if (patch.s === null || patch.s < carS - PATCH.behind) placeAhead(patch, carS);
      patch.lateral = wrapAcross(patch.lateral + patch.drift * dt);
      const isInLevel = patch.s >= start && patch.s < end;
      patch.sprite.visible = isInLevel;
      if (!isInLevel) continue;
      const pose = poseAt(course, patch.s, patch.lateral);
      patch.sprite.position.set(pose.x, patch.lift, pose.z);
      const distance = patch.sprite.position.distanceTo(eye);
      patch.sprite.material.opacity = opacity * THREE.MathUtils.smoothstep(distance, PATCH.thinTo, PATCH.thinFrom);
    }
  }

  // on the first call the patches are spread over the whole stretch ahead, then each goes to its far end
  function placeAhead(patch, carS) {
    const isFirst = patch.s === null;
    patch.s = carS + (isFirst ? -PATCH.behind + random() * (PATCH.ahead + PATCH.behind) : PATCH.ahead + random() * 10);
    patch.lateral = (random() * 2 - 1) * PATCH.across;
  }

  return { group, update };
}

function wrapAcross(lateral) {
  const width = PATCH.across * 2;
  return ((((lateral + PATCH.across) % width) + width) % width) - PATCH.across;
}

// a round soft patch, its edge fading in a few hard steps
function blobTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TEXTURE_SIZE;
  const context = canvas.getContext('2d');
  const image = context.createImageData(TEXTURE_SIZE, TEXTURE_SIZE);
  for (let y = 0; y < TEXTURE_SIZE; y++) {
    for (let x = 0; x < TEXTURE_SIZE; x++) {
      const dx = (x + 0.5) / TEXTURE_SIZE - 0.5;
      const dy = (y + 0.5) / TEXTURE_SIZE - 0.5;
      const fade = Math.max(0, 1 - Math.hypot(dx, dy) * 2);
      const alpha = Math.round(fade * ALPHA_STEPS) / ALPHA_STEPS;
      image.data.set([255, 255, 255, alpha * 255], (y * TEXTURE_SIZE + x) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return texture;
}
