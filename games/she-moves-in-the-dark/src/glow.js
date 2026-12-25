// Makes things shine for a moment: gold for a right answer, red to show what was missed.
import { Color } from 'three';

const COLOURS = { right: new Color(0xffb54a), missed: new Color(0xff2a1c) };
const STRENGTH = 0.42;
const BEAT = 1.1; // seconds

export function createGlow() {
  let shining = []; // { thing, wasVisible }
  let materials = []; // { material, emissive, emissiveIntensity }: as they were before
  let seconds = 0;

  /**
   * colour: 'right' or 'missed'. A thing that is gone comes back while it shines. The things' own materials are changed and
   * put back: new ones would make the picture stop for a moment.
   */
  function start(things, colour) {
    stop();
    seconds = 0;
    shining = things.map((thing) => ({ thing, wasVisible: thing.visible }));
    const found = new Set(); // one for all the things: two that share a material must not keep the shine as its own colour
    for (const thing of things) {
      thing.visible = true;
      thing.traverse((part) => {
        if (part.isMesh && !part.material.transparent) found.add(part.material); // glass is shared, it does not shine
      });
    }
    materials = [...found].map((material) => ({ material, emissive: material.emissive.clone(), emissiveIntensity: material.emissiveIntensity }));
    for (const { material } of materials) material.emissive.copy(COLOURS[colour]);
    step(0);
  }

  function step(dt) {
    seconds += dt;
    const strength = STRENGTH * (0.55 - 0.45 * Math.cos((seconds * 2 * Math.PI) / BEAT));
    for (const { material } of materials) material.emissiveIntensity = strength;
  }

  function stop() {
    for (const { thing, wasVisible } of shining) thing.visible = wasVisible;
    for (const { material, emissive, emissiveIntensity } of materials) {
      material.emissive.copy(emissive);
      material.emissiveIntensity = emissiveIntensity;
    }
    shining = [];
    materials = [];
  }

  return { start, step, stop };
}
