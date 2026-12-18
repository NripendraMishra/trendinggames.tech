// Night turning into morning at the end: the sky, the sun where the moon's light was, the haze, and what paint and water reflect.
import * as THREE from 'three';

const HAZE = { colour: new THREE.Color('#a79a98'), density: 0.0048 };
const REFLECTS = 0.75;
const SUN = { aside: -0.9, up: 0.27 }; // radians from where the road goes (to the right), and over the horizon

/** Returns { begin(heading), set(share), clear() }. share: 0 night, 1 morning. */
export function createMorning({ renderer, scene, sky, moonlight }) {
  const nightAir = scene.environment;
  let morningAir = null; // painted when it is needed first
  const sun = new THREE.Vector3(0, 1, 0);
  let density = 0;

  /** heading: of the road, where the car stands. */
  function begin(heading) {
    const to = heading + SUN.aside;
    sun.set(-Math.sin(to) * Math.cos(SUN.up), Math.sin(SUN.up), -Math.cos(to) * Math.cos(SUN.up));
    ({ density } = scene.fog);
    morningAir ??= paintAir();
  }

  /** The sky alone, as it will be. */
  function paintAir() {
    const place = sky.group.position.clone();
    const alone = new THREE.Scene();
    sky.setDawn(1, sun);
    sky.group.position.set(0, 0, 0);
    alone.add(sky.group);
    const { texture } = new THREE.PMREMGenerator(renderer).fromScene(alone, 0, 1, 2500);
    scene.add(sky.group);
    sky.group.position.copy(place);
    return texture;
  }

  /** Call it after the night's own light has been set for this frame. */
  function set(share) {
    sky.setDawn(share, sun);
    moonlight.setDawn(share, sun);
    scene.fog.color.lerp(HAZE.colour, share);
    scene.fog.density = density + (HAZE.density - density) * share;
    if (share === 0) return;
    scene.environment = morningAir;
    scene.environmentIntensity = REFLECTS * share;
  }

  function clear() {
    sky.setDawn(0, sun);
    moonlight.setDawn(0, sun);
    scene.environment = nightAir;
  }

  return { begin, set, clear };
}
