// One drive along a road: the car under the player's controls until it falls into the gorge, its engine dies or the
// road ends. Plain logic, no Three.js or DOM: the game and the headless check both run it.
import { createCar, stepCar, isEngineDead } from './car.js';
import { createCollisions } from './collisions.js';
import { createEdges } from './edges.js';
import { whichever } from './ways.js';
import { createFall } from './fall.js';
import { findBlocks, findPosts, isForecourt } from './roadside.js';
import { LANE } from './road.js';

const STEP = 1 / 60; // seconds: longer ones are cut up, so a fast car cannot jump through a wall
const FRONT_AXLE = 1.2; // metres ahead of the car's middle: once it is over the edge, the car goes
const FALL_LASTS = 2.6; // seconds until the screen goes black
const BACK_UP = 40; // metres before the accident: where the next try starts
const BEFORE_FORK = 75; // metres: after a wrong road the choice comes again, with the signs that lead up to it
const START_SPEED = 6; // m/s
const ROOM = { before: 28, after: 8 }; // metres round a fallen tree or an old car in which no try starts: time to steer past it
const END_MARGIN = 70; // metres: the road ahead must still fill the view
const BEND_AHEAD = 5; // metres

/** Where a level is won, metres along. */
export const finishOf = (course, road) => course.home?.finish ?? road.end - END_MARGIN;

/** ways: the level's roads, see ways.js. Returns { car, state(), step(dt, controls), goTo(s), retry() }. state: 'driving', 'falling', 'fallen', 'dead' or 'finished'. */
export function createDrive(ways) {
  const { road, ground } = ways;
  const [{ course }] = ways.list;
  const edges = whichever(ways.list.map((way) => createEdges(way.road, way.ground, (s, side) => isForecourt(way.course, s, side), !!course.brakes)), ways.current);
  const collide = createCollisions(road, edges, ways.list.flatMap((way) => findPosts(way.road, way.course)));
  // what the views need besides the car's own state: where it is, how it leans, and how the road ahead bends
  const car = Object.assign(createCar(), { s: 0, offset: LANE, y: 0, pitch: 0, roll: 0, bend: 0 });
  let state = 'driving';
  let fall = null;
  let fallen = 0; // seconds
  goTo(0);

  function goTo(wanted) {
    ways.takeMain();
    const block = findBlocks(course).find((one) => wanted > one.s - ROOM.before && wanted < one.s + ROOM.after);
    const s = block ? block.s - ROOM.before : wanted;
    const { x, z, heading } = road.at(s, LANE);
    Object.assign(car, createCar(), { x, z, heading, s, speed: START_SPEED });
    state = 'driving';
    settle();
  }

  function retry() {
    if (state === 'finished') return goTo(0);
    goTo(Math.max(0, ways.current() ? road.from - BEFORE_FORK : car.s - BACK_UP));
  }

  /** Returns the hardest knock in this time, in m/s, so the view can shake the driver's head with it. */
  function step(dt, controls) {
    let hardest = 0;
    const count = Math.max(1, Math.ceil(dt / STEP - 1e-6));
    for (let i = 0; i < count; i++) hardest = Math.max(hardest, stepOnce(dt / count, controls));
    return hardest;
  }

  function stepOnce(dt, controls) {
    if (state === 'falling') return stepFall(dt);
    if (state !== 'driving') return 0;
    const before = { x: car.x, z: car.z };
    stepCar(car, controls, climb(), dt);
    const knock = collide(car, before, dt);
    settle();
    if (car.s < road.start + END_MARGIN / 2) car.speed = Math.max(car.speed, 0); // nothing to see back there
    const side = sideOverEdge();
    if (side) startFall(side);
    else if (car.s + FRONT_AXLE > road.breaksAt) startFall(0); // straight on, where the bridge has come down
    else if (isEngineDead(car) && Math.abs(car.speed) < 0.1) state = 'dead';
    else if (car.s > finishOf(course, road)) state = 'finished';
    return knock;
  }

  /** Puts the car on the ground where it now is. */
  function settle() {
    ways.follow(car);
    Object.assign(car, road.locate(car.x, car.z, car.s));
    const here = road.at(car.s, car.offset);
    const beyond = Math.abs(car.offset) - road.halfWidthAt(car.s);
    car.y = here.y + (beyond > 0 && road.bridgeAt(car.s) === 0 ? ground.heightAt(car.s, Math.sign(car.offset), beyond) : 0);
    const along = Math.cos(car.heading - here.heading); // 1 = the way the road runs
    const across = Math.sin(car.heading - here.heading);
    const [slope, bank] = [road.slopeAt(car.s), road.bankAt(car.s)];
    car.pitch = Math.atan(slope * along - bank * across);
    car.roll = Math.atan(bank * along + slope * across);
    car.bend = along > 0 ? (road.at(car.s + BEND_AHEAD).heading - here.heading) * 2 : 0;
  }

  const climb = () => road.slopeAt(car.s) * Math.cos(car.heading - road.at(car.s).heading);

  /** -1 or 1 when the front wheels are over the gorge on that side, else 0. */
  function sideOverEdge() {
    const front = road.locate(car.x - Math.sin(car.heading) * FRONT_AXLE, car.z - Math.cos(car.heading) * FRONT_AXLE, car.s);
    return [front, car].map(({ s, offset }) => {
      const side = Math.sign(offset);
      return side && Math.abs(offset) - road.halfWidthAt(s) > edges.dropAt(s, side) ? side : 0;
    }).find(Boolean) ?? 0;
  }

  function startFall(side) {
    state = 'falling';
    fallen = 0;
    fall = createFall(car, side, heightAnywhere);
  }

  function stepFall(dt) {
    const knock = fall.step(dt);
    fallen += dt;
    if (fallen > FALL_LASTS) state = 'fallen';
    return knock;
  }

  function heightAnywhere(x, z) {
    const { s, offset } = road.locate(x, z);
    const beyond = Math.abs(offset) - road.halfWidthAt(s);
    if (road.bridgeAt(s) > 0.5) return ground.at(s, Math.sign(offset) || 1, Math.max(beyond, 0)).y;
    return beyond > 0 ? ground.at(s, Math.sign(offset), beyond).y : road.at(s, offset).y;
  }

  return { car, state: () => state, step, goTo, retry };
}
