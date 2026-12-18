// Shows the ending (its rules: ending.js): the morning, the house, the wet seat, Naina's things and the papers, each shot through its camera.
import * as THREE from 'three';
import { createEnding } from './ending.js';
import { PLOTS, GIVES } from './plots.js';
import { createBloodInEyes } from './blood-in-eyes.js';
import { createFiveThings } from './five-things.js';
import { createMorning } from './morning.js';
import { createWetSeat } from './wet-seat.js';
import { createCarPapers } from './car-papers.js';
import { createEndingCamera } from './ending-camera.js';

const SEAT_LIGHT = { x: -0.05, y: 1.36, z: 0.62, intensity: 0.5 }; // in the car's own space: it glints on the water
const GLANCES = { arrives: 0.12, dawn: 0.26, returns: 0.62, drives: 0.46, locks: -0.75, grab: 1.05 }; // radians to the left: at the house, at Naina, at the door
const NECK = { from: 1.1, to: 1.24, roll: 1.5, yaw: -0.5 }; // seconds into 'grab', radians: it breaks
const MIRRORS = { mirror: 'seat', behind: 'her' }; // what the mirror shows in which shot: see cockpit.js
const RADIO_LIGHT = { x: 0.1, y: 0.95, z: -0.12, intensity: 0.25 };
const DOOR = { from: 1.1, to: 2.8, shuts: 6.6, shut: 7.5 }; // seconds into 'door'

/** stage: { renderer, scene, sky, moonlight }. body: the car's. naina: her figure's group. figureOf: see keepsake-figures.js. strike(shock): see scares.js. Returns { camera, view (the ending's, or null: none is on), begin(world, hasAll), clear(), step(dt), show(time), give(), isOver(), skip(), hasOwnCamera(), glance(), neck(), hasMirror() }: the last: the mirror is what this shot is about. */
export function createFinale(stage, body, cockpit, { naina, figureOf }, textures, { sound, strike }) {
  const morning = createMorning(stage);
  const seat = createWetSeat();
  const papers = createCarPapers(textures.carPapers);
  const { camera, place } = createEndingCamera(papers.placeOf, { naina: () => naina, home: () => world.home.group });
  camera.layers.enableAll();
  const things = createFiveThings(figureOf, camera, naina);
  const blood = createBloodInEyes(camera);
  seat.group.visible = papers.mesh.visible = things.group.visible = false;
  body.add(seat.group, papers.mesh, things.group, camera);
  let ending = null;
  let world = null;
  let hasOwnCamera = false;

  /** where: the world in which the last level has just been won. hasAll: Naina's things are all found. */
  function begin(where, hasAll) {
    world = where;
    const { road } = world.main;
    const { home } = world.course;
    ending = createEnding(road, world.run.car, home, hasAll ? PLOTS.secret : PLOTS.normal);
    world.home.setNainas(hasAll);
    morning.begin(road.at(home.stop).heading);
    cockpit.setShadows(true);
    sound.stopRecordings();
  }

  /** Back to the night, for the next level. */
  function clear() {
    if (!ending) return;
    ending = null;
    hasOwnCamera = seat.group.visible = papers.mesh.visible = things.group.visible = false;
    things.offer(null, 0, GIVES);
    things.wear(false);
    blood.update(null);
    morning.clear();
    cockpit.setShadows(false);
    cockpit.setMirrorView('road');
  }

  function step(dt) {
    ending.step(dt);
    for (const { name, red = 0, jolt = 0, mark } of ending.view.shocks) strike({ sounds: [[name]], red, jolt, mark });
  }

  /** Call it once the night's own light has been set for this frame. time: seconds, for what never stands still. */
  function show(time) {
    const { shot, age, dawn, isSecret, gives } = ending.view;
    morning.set(dawn);
    world.home.setDawn(dawn);
    hasOwnCamera = place(shot, age, time);
    seat.group.visible = hasOwnCamera && !isSecret;
    things.group.visible = isSecret && ['returns', 'asks', 'drives'].includes(shot);
    things.offer(gives, age, GIVES);
    things.wear(isSecret && ((shot === 'payal' && age > GIVES.reaches) || ['feet', 'door'].includes(shot)), ending.view.naina.gone);
    if (isSecret) welcome(shot, age, dawn);
    seat.update(shot === 'seat' ? age : null);
    papers.mesh.visible = shot === 'papers';
    papers.update(time);
    if (shot === 'seat') cockpit.setGlow(SEAT_LIGHT);
    cockpit.setMirrorView(MIRRORS[shot] ?? 'road');
    if (shot === 'radio') cockpit.setGlow(RADIO_LIGHT);
    blood.update(shot === 'dead' ? age : null);
  }

  /** A lamp burns behind Naina's door, which opens as she comes up the steps and shuts when she is gone. */
  function welcome(shot, age, dawn) {
    const { smoothstep } = THREE.MathUtils;
    const open = shot === 'door' ? smoothstep(age, DOOR.from, DOOR.to) * (1 - smoothstep(age, DOOR.shuts, DOOR.shut)) : 0;
    world.home.setDoor(open, dawn * open);
  }

  /** How far the driver's neck is turned, radians: { roll, yaw }. */
  function neck() {
    const { shot, age } = ending.view;
    const share = shot === 'grab' ? THREE.MathUtils.smoothstep(age, NECK.from, NECK.to) : 0;
    return { roll: NECK.roll * share, yaw: NECK.yaw * share };
  }

  return {
    camera, neck, begin, clear, step, show,
    get view() {
      return ending?.view ?? null;
    },
    isOver: () => ending.isOver(),
    skip: () => ending.skip(),
    give: () => ending.give(),
    hasMirror: () => !!ending && ending.view.shot in MIRRORS,
    hasOwnCamera: () => hasOwnCamera,
    glance: () => GLANCES[ending.view.shot] ?? 0,
  };
}
