// Shows the valuables and match boxes that lie in the house, and the glint on them when a flame comes near: by it one knows them from the furniture.
import { AdditiveBlending, CanvasTexture, Group, MathUtils, Sprite, SpriteMaterial } from 'three';
import { VALUABLES } from './loot.js';
import { roomOf } from './plan.js';

const SMALL = 0.13; // metres: a thing this small throws no shadow that anyone would miss
const GLINT = { size: 0.21, far: 5.5, near: 1.5, before: 0.07, seconds: 2.1, sharp: 5, least: 0.2 }; // metres; before: how far before the thing, towards the eyes; sharp: how short it flashes; least: between two flashes

/** things: see things.js. Returns { group, modelOf(thing), step(dt, lying, eye, fire, isRoomInSight(id)) }; thing, lying: see loot.js, eye: a place in the house, fire: 0 to 1, how bright. */
export async function createLootView(things) {
  const kinds = [...Object.keys(VALUABLES), 'matches'].map((what) => `loot/${what}`);
  const models = new Map(await Promise.all(kinds.map(async (prop) => [prop, await things.take(prop)]))); // they stay: any of them may lie in any room
  const star = starPicture();
  const group = new Group();
  const shown = new Map(); // thing: { place, model, glint, phase }
  let time = 0;

  function put(thing) {
    const place = new Group();
    place.position.set(thing.x, (roomOf(thing.room).floor ?? 0) + thing.low, thing.z);
    const model = models.get(thing.prop).clone();
    model.rotation.y = MathUtils.degToRad(thing.turn);
    model.traverse((part) => { if (part.isMesh) part.castShadow &&= part.geometry.boundingSphere.radius > SMALL; });
    const glint = new Sprite(new SpriteMaterial({ map: star, blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
    place.add(model, glint);
    group.add(place);
    shown.set(thing, { place, model, glint, phase: shown.size * 0.37 });
  }

  function takeAway(thing) {
    const { place, glint } = shown.get(thing);
    place.removeFromParent();
    glint.material.dispose();
    shown.delete(thing);
  }

  function step(dt, lying, eye, fire, isRoomInSight) {
    time += dt;
    for (const thing of [...shown.keys()]) if (!lying.includes(thing)) takeAway(thing);
    for (const thing of lying) {
      if (!shown.has(thing)) put(thing);
      const { place, glint, phase } = shown.get(thing);
      place.visible = isRoomInSight(thing.room);
      if (place.visible) shine(glint, place.position, thing.high - thing.low, eye, fire, time / GLINT.seconds + phase);
    }
  }

  return { group, modelOf: (thing) => shown.get(thing).model, step };
}

function shine(glint, foot, height, eye, fire, turn) {
  const top = height * 0.8;
  glint.position.set(eye.x - foot.x, eye.y - foot.y - top, eye.z - foot.z);
  const away = glint.position.length();
  glint.position.multiplyScalar(GLINT.before / away);
  glint.position.y += top;
  const flash = GLINT.least + (1 - GLINT.least) * Math.sin(Math.PI * (turn % 1)) ** GLINT.sharp;
  glint.material.opacity = fire * MathUtils.clamp((GLINT.far - away) / (GLINT.far - GLINT.near), 0, 1) * flash;
  glint.material.rotation = 0.3 * Math.sin(turn);
  glint.scale.setScalar(GLINT.size * (0.6 + 0.4 * flash));
}

/** A star of four rays. */
function starPicture() {
  const size = 64;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const pen = canvas.getContext('2d');
  const dots = pen.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const [x, y] = [Math.abs(((i % size) + 0.5) / size - 0.5) * 2, Math.abs((Math.floor(i / size) + 0.5) / size - 0.5) * 2];
    const bright = Math.max(0, 1 - Math.hypot(x, y)) ** 2 * Math.min(1, 0.02 / (x * y + 0.012) + 0.6 * Math.max(0, 1 - Math.hypot(x, y) * 4));
    dots.data.set([255, 226, 170, 255 * bright], i * 4);
  }
  pen.putImageData(dots, 0, 0);
  return new CanvasTexture(canvas);
}
