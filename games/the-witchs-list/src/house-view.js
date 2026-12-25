// The house as one sees it: brings the files, builds the rooms and doors, and shows only what can be seen.
import { Group } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildFrame, createDoorView } from './door-view.js';
import { furnish } from './furniture.js';
import { ARCHES, ROOMS } from './plan.js';
import { buildShell } from './shell.js';
import { buildStairs } from './stairs.js';
import { createSurfaces } from './surfaces.js';

/** doors: see door.js. letShine: see lights.js. onShare(share): how much has come, 0 to 1. Returns { group, show(seen) }; seen: the ids of the rooms in sight. */
export async function createHouseView(doors, letShine, onShare) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // packed by art/shrink_models.mjs
  const names = [...new Set(ROOMS.flatMap(({ things }) => things.map(({ prop }) => prop.split('/')[0])))];
  const surfaces = createSurfaces();
  letShine(surfaces.brass);
  let here = 0;
  const sets = new Map(await Promise.all(names.map(async (name) => {
    const { scene } = await loader.loadAsync(`./models/${name}-props.glb`);
    onShare((here += 1) / names.length);
    return [name, scene];
  })));

  const group = new Group();
  const rooms = new Map(ROOMS.map((room) => {
    const whole = new Group();
    if (room.stairs) whole.add(buildStairs(room, surfaces));
    else whole.add(buildShell(room, surfaces), furnish(room, sets, letShine));
    whole.position.y = room.floor ?? 0;
    group.add(whole);
    return [room.id, whole];
  }));
  const doorViews = [
    ...doors.map((door) => ({ plan: door.plan, ...createDoorView(door, surfaces) })),
    ...ARCHES.map((plan) => ({ plan, group: buildFrame(plan, surfaces), show: () => {} })),
  ];
  group.add(...doorViews.map((view) => view.group));
  await surfaces.ready;

  function show(seen) {
    for (const [id, whole] of rooms) whole.visible = seen.has(id);
    for (const view of doorViews) {
      view.group.visible = view.plan.rooms.some((id) => seen.has(id));
      view.show();
    }
  }

  return { group, show };
}
