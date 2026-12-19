// Everything that is drawn in 3D: the yard, the fighters, the paint. It is told what to show and decides nothing.
import * as THREE from 'three';
import { YARD_HALF } from './arena.js';
import { findSurface } from './collisions.js';
import { createFigureView } from './figure-view.js';
import { createMedicineView } from './medicine-view.js';
import { createPaintballView } from './paintball-view.js';
import { createSceneryView } from './scenery-view.js';
import { createSharpness } from './sharpness.js';
import { createSplashView } from './splash-view.js';
import { createStainView } from './stain-view.js';
import { THEME } from './theme.js';

const SUN = [34, 60, 22];
const SHADOW_REACH = YARD_HALF * 1.5; // metres: the whole yard, so no shadow pops up in the distance
// Shadow pixels: twice as many look hardly better and cost a third of the frame on a laptop's chip.
// shadowEvery: frames from one drawing of the shadows to the next; one frame late does not show.
const QUALITY = {
  computer: { shadowPixels: 2048, shadowEvery: 1, sharpness: { start: 1, least: 0.75 } },
  phone: { shadowPixels: 1024, shadowEvery: 2, sharpness: { start: 0.6, least: 0.45 } },
};
const STAIN = { ball: [0.32, 0.55], body: 1.5 }; // metres: of one ball, and under a player who has just joined
const HIDE_FIGURE = 0.9; // metres: nearer than this the camera would look into the player's head

function createSun(shadowPixels) {
  const light = new THREE.DirectionalLight(THEME.sun, THEME.sunLight);
  light.position.set(...SUN);
  light.castShadow = true;
  light.shadow.mapSize.set(shadowPixels, shadowPixels);
  Object.assign(light.shadow.camera, {
    left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 160,
  });
  light.shadow.normalBias = 0.05;
  return light;
}

export function createPicture(canvas, arena, playerCount, isPhone) {
  const quality = isPhone ? QUALITY.phone : QUALITY.computer;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false; // see draw
  let frame = 0;
  const sun = createSun(quality.shadowPixels);
  const sharpness = createSharpness(renderer, {
    ...quality.sharpness,
    onStruggle() { if (isPhone) sun.castShadow = false; }, // the last thing a weak phone can do without
  });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 900);
  const scenery = createSceneryView(arena);
  const figures = Array.from({ length: playerCount }, createFigureView);
  const paintballs = createPaintballView();
  const splashes = createSplashView();
  const stains = createStainView();
  const medicinePacks = createMedicineView(arena.medicines);
  scene.add(
    scenery.group, paintballs.group, splashes.group, stains.mesh, medicinePacks.group, ...figures.map(({ group }) => group),
    new THREE.HemisphereLight(THEME.skyLight, THEME.bounceLight, THEME.ambient), sun,
  );

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  function placeCamera({ position, target, fov }) {
    camera.position.copy(position);
    camera.lookAt(target.x, target.y, target.z);
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  return {
    camera,
    /** Seconds the last frame took: the picture gets softer when the graphics chip cannot keep up. */
    watchPace: sharpness.step,
    /** onFrame(now in milliseconds): before each picture. */
    start: (onFrame) => renderer.setAnimationLoop(onFrame),
    kick(id) { figures[id].kick(); },
    land(id, speed) { figures[id].land(speed); },

    /** A ball bursts: on the yard it leaves a stain, on a body more drops. event: the splash of match.js. */
    splash(event) {
      const { x, y, z, colour } = event;
      const [least, most] = STAIN.ball;
      const surface = event.target === null ? findSurface(arena, event, least + (most - least) * Math.random()) : null;
      if (surface) stains.add(surface, colour);
      splashes.splash({ x, y, z, colour }, { away: surface?.normal, dropCount: event.isStuck ? 10 : 5 });
    },

    /** A whole body changes its colour: paint everywhere. */
    soak({ x, y, z }, colour) {
      splashes.splash({ x, y: y + 1, z, colour }, { size: 4, dropCount: 60 });
      const ground = findSurface(arena, { x, y, z }, STAIN.body);
      if (ground) stains.add(ground, colour);
    },

    clean() { stains.clear(); },

    /**
     * poses: the players as they are to be seen; own: the number of the one whose shoulder the view is from.
     * rest: metres each ball still has to go until the newest step. fightDt: 0 while the fight stands still.
     */
    draw({ poses, own, view, balls, rest, medicines }, dt, fightDt) {
      placeCamera(view);
      figures.forEach((figure, id) => {
        figure.show(poses[id], fightDt);
        figure.group.visible = id !== own || view.room > HIDE_FIGURE;
      });
      paintballs.show(balls, rest);
      splashes.show(fightDt);
      medicinePacks.show(medicines, dt);
      scenery.step(dt);
      renderer.shadowMap.needsUpdate = frame++ % quality.shadowEvery === 0;
      renderer.render(scene, camera);
    },
  };
}
