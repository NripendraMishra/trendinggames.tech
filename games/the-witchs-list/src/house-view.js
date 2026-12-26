// The house as one sees it: brings the rooms that the thief comes near, lets the far ones go, and shows only what can be seen.
import { Group } from 'three';
import { buildFrame, createDoorView } from './door-view.js';
import { furnish } from './furniture.js';
import { createMainDoorView } from './main-door-view.js';
import { ARCHES, MAIN_DOOR, ROOMS } from './plan.js';
import { buildShell } from './shell.js';
import { buildStairs } from './stairs.js';
import { createSurfaces } from './surfaces.js';

const MOST = 8; // rooms with their things in them, or more when more are needed; one that is not needed goes when another one wants its place
const TRY_AGAIN = 2000; // milliseconds after a file did not come

/** doors: see door.js, things: see things.js, letShine: see lights.js, workshop: see there.
 * Returns { group, bring(id, onThing), step(nearby), isReady(id), named(id, name), show(seen), openMainDoor(dt, share) }; ids and seen: of rooms; named: see furniture.js; nearby: see nearby.js.
 * openMainDoor(dt, share): 1 is wide open, 0 shut. */
export function createHouseView(doors, things, letShine, workshop) {
  const surfaces = createSurfaces(workshop.upload);
  letShine(surfaces.brass);
  const group = new Group();
  const rooms = new Map(ROOMS.map((plan) => {
    const whole = new Group();
    whole.position.y = plan.floor ?? 0;
    group.add(whole);
    return [plan.id, { plan, whole, props: [...new Set(plan.things.map(({ prop }) => prop))], walls: null, furniture: null, isReady: false, isFetched: false, neededAt: 0 }];
  }));
  const doorViews = [
    ...doors.map((door) => ({ plan: door.plan, ...createDoorView(door, surfaces) })),
    ...ARCHES.map((plan) => ({ plan, group: buildFrame(plan, surfaces), show: () => {} })),
  ];
  const named = (id, name) => rooms.get(id).furniture?.userData.named.get(name);
  const mainDoor = createMainDoorView(() => named(MAIN_DOOR.room, 'exit'), surfaces);
  group.add(...doorViews.map((view) => view.group), mainDoor.group);
  let isBringing = false;
  let time = 0; // counts the calls of step

  /** onThing() is called for each thing that has come. */
  async function bring(id, onThing = () => {}) {
    const room = rooms.get(id);
    const taken = room.props.map((prop) => things.take(prop));
    try {
      room.walls ??= buildWalls(room);
      const [, ...models] = await Promise.all([room.walls, ...taken.map((one) => one.then((model) => { onThing(); return model; }))]);
      room.furniture = furnish(room.plan, new Map(room.props.map((prop, i) => [prop, models[i]])));
      room.whole.add(room.furniture);
      room.isReady = true;
    } catch (error) {
      room.props.forEach(things.giveBack);
      throw error;
    }
  }

  /** They stay. In the distance they are enough, see nearby.js. */
  async function buildWalls(room) {
    const shell = room.plan.stairs ? buildStairs(room.plan, surfaces) : buildShell(room.plan, surfaces);
    await surfaces.ready;
    await workshop.warm(shell);
    room.whole.add(shell);
  }

  function letGo(room) {
    room.furniture.removeFromParent();
    room.furniture = null;
    room.isReady = false;
    room.props.forEach(things.giveBack);
  }

  /** For one more. Those that were not needed for the longest time go first. */
  function makePlace() {
    const ready = [...rooms.values()].filter(({ isReady }) => isReady);
    const spare = ready.filter(({ neededAt }) => neededAt < time).sort((a, b) => a.neededAt - b.neededAt);
    spare.slice(0, Math.max(0, ready.length + 1 - MOST)).forEach(letGo);
  }

  /** Brings one room after the other: first those that are needed, then the files of all others, so that later nobody waits for the internet. */
  async function step({ needed, later }) {
    time += 1;
    for (const id of needed) rooms.get(id).neededAt = time;
    if (isBringing) return;
    const next = needed.find((id) => !rooms.get(id).isReady);
    const toFetch = next ? null : later.find((id) => !rooms.get(id).isFetched);
    if (!next && !toFetch) return;
    isBringing = true;
    try {
      if (next) {
        makePlace();
        await bring(next);
      } else {
        await Promise.all(rooms.get(toFetch).props.map(things.fetch));
        rooms.get(toFetch).isFetched = true;
      }
    } catch (error) {
      console.warn(error.message);
      await new Promise((resolve) => { setTimeout(resolve, TRY_AGAIN); });
    }
    isBringing = false;
  }

  function show(seen) {
    for (const [id, { whole }] of rooms) whole.visible = seen.has(id);
    for (const view of doorViews) {
      view.group.visible = view.plan.rooms.some((id) => seen.has(id));
      view.show();
    }
  }

  return { group, bring, step, isReady: (id) => rooms.get(id).isReady, named, show, openMainDoor: mainDoor.step };
}
