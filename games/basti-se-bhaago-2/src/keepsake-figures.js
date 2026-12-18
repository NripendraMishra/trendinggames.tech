// The pictures of Naina's things: on the road, turning slowly in a faint warm light, and then held up before the driver.
import * as THREE from 'three';
import { haloTexture } from './halo.js';
import { SHOWN_FOR, isShown } from './keepsakes.js';

// part: in keepsakes.glb. held: times its size, before the driver's eyes
const LOOKS = {
  payal: { part: 'Payal', held: 0.42 },
  chunri: { part: 'Chunri', held: 0.17 },
  ticket: { part: 'Ticket', held: 0.4 },
  chitthi: { part: 'Chitthi', held: 0.4 },
  photo: { part: 'Photo', held: 0.4 },
};
const UP = 1.05; // metres over the road: the headlights reach it, and nothing lying there hides it
const ON_ROAD = 1.7; // times its size: it has to be seen from a moving car
const SWAY = { reach: 0.7, rate: 1.1, rises: 0.07 }; // radians either way (its face stays towards the car), rad/s, metres
const HALO = { size: 3.4, strength: 0.8, fades: 70 }; // metres, 0 to 1, metres from the car over which it comes up
const HELD = { at: [-0.2, 0.02, -0.48], comes: 0.35, goes: 0.5 }; // left of the road; seconds
// share of its colour that it gives out by itself, and that it throws back: the headlights would burn it white
const PLAIN = 0.45; // and what is not paper gives out less, or it loses its shape
const OVER_ALL = 30; // render order: what is held up is not hidden by what hangs from the mirror
const LIT = { onRoad: { own: 0.3, back: 0.1 }, held: { own: 0.42, back: 1 }, laid: 0.2 };

/** model: keepsakes.glb's scene. texture: the paper ones', printed. Returns { setPlace({ road, run }), update(dt, time), figureOf(kind) }: the last is another figure of it, for the ending. */
export function createKeepsakeFigures(model, texture, scene, camera) {
  texture.flipY = false;
  texture.needsUpdate = true;
  const make = (kind) => {
    const part = model.getObjectByName(LOOKS[kind].part).clone();
    const figure = new THREE.Group();
    figure.add(part);
    const materials = [];
    part.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const material = mesh.material.clone();
      if (material.name === 'paper') material.map = material.emissiveMap = texture;
      material.emissive = material.map ? new THREE.Color('#fff') : material.color.clone();
      material.side = THREE.DoubleSide;
      mesh.material = material;
      mesh.renderOrder = OVER_ALL;
      materials.push({ material, colour: material.color.clone() });
    });
    return { figure, materials };
  };
  const figures = Object.fromEntries(Object.keys(LOOKS).map((kind) => [kind, make(kind)]));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: '#ffb45e', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  halo.scale.setScalar(HALO.size);
  scene.add(halo);
  let keepsake = null;
  let car = null;
  let shown = null; // the figure of this level's
  const place = new THREE.Vector3();
  let heading = 0;

  function setPlace({ road, run }) {
    shown?.figure.removeFromParent();
    halo.visible = false;
    ({ keepsake, car } = run);
    shown = keepsake && figures[keepsake.kind];
    if (!keepsake) return;
    const at = road.at(keepsake.s, keepsake.offset);
    place.set(at.x, at.y + UP, at.z);
    heading = at.heading;
    scene.add(shown.figure);
  }

  function update(dt, time) {
    if (!keepsake) return;
    const isHeld = isShown(keepsake);
    const { figure, materials } = shown;
    figure.visible = isHeld || !keepsake.isTaken;
    halo.visible = !keepsake.isTaken;
    if (!figure.visible) return;
    const parent = isHeld ? camera : scene;
    if (figure.parent !== parent) parent.add(figure);
    const { own, back } = isHeld ? LIT.held : LIT.onRoad;
    for (const { material, colour } of materials) {
      material.emissiveIntensity = material.map ? own : own * PLAIN;
      material.depthTest = !isHeld;
      material.transparent = isHeld; // drawn last
      material.color.copy(colour).multiplyScalar(back);
    }
    if (isHeld) hold(figure, keepsake.age);
    else lie(figure, time);
  }

  function lie(figure, time) {
    figure.position.copy(place);
    figure.position.y += Math.sin(time * SWAY.rate * 1.7) * SWAY.rises;
    figure.rotation.set(0, heading + Math.sin(time * SWAY.rate) * SWAY.reach, 0);
    figure.scale.setScalar(ON_ROAD);
    halo.position.copy(figure.position);
    const near = 1 - THREE.MathUtils.smoothstep(keepsake.s - car.s, HALO.fades * 0.4, HALO.fades);
    halo.material.opacity = HALO.strength * near * (0.85 + 0.15 * Math.sin(time * 2.6));
  }

  /** Camera study: it stays off the road's middle, so the driver still sees where the car goes. */
  function hold(figure, age) {
    const comes = THREE.MathUtils.smoothstep(age, 0, HELD.comes);
    const goes = THREE.MathUtils.smoothstep(age, SHOWN_FOR - HELD.goes, SHOWN_FOR);
    figure.position.set(HELD.at[0] - (1 - comes) * 0.1, HELD.at[1] - (1 - comes) * 0.35 - goes * 0.5, HELD.at[2]);
    figure.rotation.set(0, Math.sin(age * 1.5 - 0.6) * 0.4, 0);
    figure.scale.setScalar(LOOKS[keepsake.kind].held);
  }

  function figureOf(kind) {
    const { figure, materials } = make(kind);
    for (const { material } of materials) material.emissiveIntensity = material.map ? LIT.laid : LIT.laid * PLAIN;
    return figure;
  }

  return { setPlace, update, figureOf };
}
