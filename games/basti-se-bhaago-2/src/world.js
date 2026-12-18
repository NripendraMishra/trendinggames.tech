// One level's world: its road, the hillside, everything beside the road, and the run through it. Building one takes a
// moment, so it is done between levels.
import * as THREE from 'three';
import { createWays } from './ways.js';
import { createStretches } from './stretches.js';
import { createRun } from './run.js';
import { createMist } from './lights.js';
import { addTerrain } from './terrain.js';
import { addDressing } from './dressing.js';
import { addSigns } from './signs.js';
import { createFootprints } from './footprints.js';
import { addBridges } from './bridge.js';
import { addTunnel } from './tunnel.js';
import { addTown } from './townscape.js';
import { addHome } from './home.js';

const MIST_IN_HAZE = 0.24; // how thick the drifts are in a hazy level

/** assets: { models, textures, trees }, shared by all the levels. hasKeepsake: see run.js. road and ground: those the car is on. main: the main road's own. home: the house of the ending, see home.js, or null. Returns { home, course, road, ground, main, run, group, update(position, view), mist, updateFootprints(), updateTunnel(carS, power) or undefined, updateTown(dt, carS, power) or undefined, dispose() }. */
export function createWorld(course, { models, textures, trees }, hasKeepsake) {
  const ways = createWays(course);
  const built = ways.list.map((way) => {
    const own = createStretches(way.road);
    addTerrain(way.road, way.ground, textures, own);
    addDressing(way.road, way.ground, models, textures, trees, way.course, own);
    addBridges(way.road, models.bridge, own);
    addSigns(way.road, way.ground, own, way.course);
    return own;
  });
  const [stretches] = built; // the main road's
  const [{ road, ground }] = ways.list;
  const run = createRun(ways, hasKeepsake);
  const tunnel = road.tunnels.length ? addTunnel(road, ground, models.tunnel, textures, course, run.lamps, stretches) : null;
  const town = course.town ? addTown(road, models.town, textures, course, run, stretches) : null;
  const home = course.home ? addHome(road, models.home, textures, course.home) : null;
  built.forEach((own) => own.join());
  const mist = createMist((s, k) => {
    const at = ways.road.at(s, (k % 3) * 7 - 7);
    return new THREE.Vector3(at.x, at.y + 0.5, at.z);
  }, course.haze ? MIST_IN_HAZE : undefined);
  const footprints = createFootprints(road, run.trails);
  const group = new THREE.Group();
  group.add(...built.map((own) => own.group), mist.group, footprints.group);
  const update = (position, view) => built.forEach((own) => own.update(position, view));

  /** Frees the graphics chip's memory. What the levels share is simply sent to it again when the next one needs it. */
  function dispose() {
    group.removeFromParent();
    group.traverse((part) => {
      if (part.isInstancedMesh) part.dispose();
      if (!part.material) return;
      part.geometry.dispose();
      if (part.material.map?.isCanvasTexture) part.material.map.dispose(); // painted for this level
      part.material.dispose();
    });
  }

  if (tunnel) group.add(tunnel.group);
  if (town) group.add(town.group);
  if (home) group.add(home.group);
  return { home, course, road: ways.road, ground: ways.ground, main: ways.list[0], run, group, update, mist, updateFootprints: footprints.update, updateTunnel: tunnel?.update, updateTown: town?.update, dispose };
}
