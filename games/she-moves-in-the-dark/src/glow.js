// Makes things shine for a moment: gold for a right answer, red to show what was missed.
import { Color } from 'three';

const COLOURS = { right: new Color(0xffb54a), missed: new Color(0xff2a1c) };
const STRENGTH = 0.42;
const BEAT = 1.1; // seconds

export function createGlow() {
  let shining = []; // { thing, wasVisible, materials: [{ material, emissive, emissiveIntensity }] }
  let seconds = 0;

  /**
   * colour: 'right' or 'missed'. A thing that is gone comes back while it shines. The things' own materials are changed and
   * put back: new ones would make the picture stop for a moment.
   */
  function start(things, colour) {
    stop();
    seconds = 0;
    shining = things.map((thing) => {
      const materials = new Set();
      thing.traverse((part) => {
        if (part.isMesh && !part.material.transparent) materials.add(part.material); // glass is shared, it does not shine
      });
      const wasVisible = thing.visible;
      thing.visible = true;
      return { thing, wasVisible, materials: [...materials].map((material) => {
        const own = { material, emissive: material.emissive.clone(), emissiveIntensity: material.emissiveIntensity };
        material.emissive.copy(COLOURS[colour]);
        return own;
      }) };
    });
    step(0);
  }

  function step(dt) {
    seconds += dt;
    const strength = STRENGTH * (0.55 - 0.45 * Math.cos((seconds * 2 * Math.PI) / BEAT));
    for (const { materials } of shining) for (const { material } of materials) material.emissiveIntensity = strength;
  }

  function stop() {
    for (const { thing, wasVisible, materials } of shining) {
      thing.visible = wasVisible;
      for (const { material, emissive, emissiveIntensity } of materials) {
        material.emissive.copy(emissive);
        material.emissiveIntensity = emissiveIntensity;
      }
    }
    shining = [];
  }

  return { start, step, stop };
}
