// One run: the drive, the animals, the tunnel's lamps and gusts, and Naina together. Plain logic, no Three.js or DOM: the game and the headless checks both run it.
import { createDrive } from './drive.js';
import { isEngineDead } from './car.js';
import { createHaunting, HAUNTING } from './haunting.js';
import { createAnimals, isFlock } from './animals.js';
import { createLamps } from './lamps.js';
import { createGusts } from './gust.js';
import { createTrails } from './trails.js';
import { createPlanks } from './planks.js';
import { createTank } from './tank.js';
import { createBrakes } from './brakes.js';
import { createShutters } from './shutters.js';
import { createRooms } from './rooms.js';
import { createKeepsake } from './keepsakes.js';
import { createStuck } from './stuck.js';
import { findShops } from './roadside.js';

const LET_GO = { steer: 0, isBraking: true, isBoosting: false, isReversing: false }; // the driver's hands are off the wheel

const STRAIGHTENS = 5; // share of full steer for each radian that the car stands askew as it pulls up at the pump

const PULL = 0.6; // share of full steer with which she drags the wheel round: the driver can hold against it

const ANIMAL_KNOCK = 7; // m/s: how hard it shakes the driver

const DECIDED = 35; // metres into another road: from there on what waits on that one counts

/** ways: the level's roads, see ways.js. hasKeepsake(kind): was this thing of Naina's found before? Returns { car, course, naina, keepsake, animals, lamps, gusts, trails, tank, brakes, shutters, rooms, events, isStuck(): only reverse helps the car, state(), step(dt, controls, isLookingBack), goTo(s), retry() }. state: the drive's, or 'grabbed' and then 'caught', 'empty' (out of petrol) or 'dead': she comes for a driver who is stranded, too. events: what the animals, the lamps, the gusts, her feet, the bridges, the engine and the town did in the last step. */
export function createRun(ways, hasKeepsake = () => false) {
  const [{ road, ground, course }] = ways.list;
  const drive = createDrive(ways);
  const hauntings = ways.list.map((way) => createHaunting(way.road, way.course.naina));
  let stranded = null; // why the car will never move again: 'empty' or 'dead'. Then she comes
  let way = 0; // the road whose haunting this is
  const animals = createAnimals(road, ground, course.animals);
  const lamps = createLamps(road, course);
  const gusts = createGusts(course.gusts);
  const trails = createTrails(course.forks);
  const planks = createPlanks(ways.road);
  const tank = createTank(road, course.fuel);
  const brakes = createBrakes(road, course.brakes);
  const shutters = createShutters(findShops(course));
  const rooms = createRooms(course.town?.hotel);
  const keepsake = createKeepsake(course.keepsake, hasKeepsake(course.keepsake?.kind));
  const stuck = createStuck();
  const events = [];

  function state() {
    const { place, age } = hauntings[way].view;
    if (place === 'dark') return 'grabbed';
    if (place !== 'windscreen') return drive.state();
    return age < HAUNTING.lasts.windscreen ? 'grabbed' : stranded ?? 'caught';
  }

  /** Returns the hardest knock in this time, in m/s. */
  function step(dt, controls, isLookingBack = false) {
    events.length = 0;
    if (['caught', 'empty', 'dead'].includes(state())) return 0;
    const isGrabbed = state() === 'grabbed';
    const knock = drive.step(dt, isGrabbed ? LET_GO : tank.isHolding() ? pullUp() : inHerGrip(controls));
    tank.spill(knock);
    if (ways.current() !== way && drive.car.s > ways.road.from + DECIDED) {
      way = ways.current();
      hauntings[way].goTo(drive.car.s);
    }
    if (!isGrabbed && drive.state() === 'driving') stepTank(dt);
    if (drive.state() === 'driving') events.push(...brakes.step(dt, drive.car, controls.isBraking && !isGrabbed));
    if (isGrabbed || drive.state() === 'driving') hauntings[way].step(dt, drive.car, isLookingBack);
    if (drive.state() === 'driving' && way === 0) events.push(...animals.step(dt, drive.car), ...lamps.step(dt, drive.car.s), ...gusts.step(dt, drive.car.s), ...trails.step(dt, drive.car.s), ...shutters.step(dt, drive.car.s), ...rooms.step(dt, drive.car.s), ...(keepsake?.step(dt, drive.car) ?? []));
    if (!isGrabbed && state() !== 'grabbed') strand();
    if (drive.state() === 'driving') events.push(...planks.step(drive.car));
    stuck.step(dt, drive.car, state() === 'driving' && tank.isRunning() && !tank.isHolding() && !isEngineDead(drive.car) && !controls.isReversing);
    return events.some(({ name, kind }) => name === 'hit' && !isFlock(kind)) ? Math.max(knock, ANIMAL_KNOCK) : knock;
  }

  /** Once the car has stopped for good, the lights go out and she comes. */
  function strand() {
    const { car } = drive;
    if (drive.state() === 'dead') stranded = 'dead';
    else if (drive.state() === 'driving' && tank.isDry(car) && !tank.isHolding() && Math.abs(car.speed) < 0.1) stranded = 'empty';
    if (stranded) hauntings[way].comeOutOfDark();
  }

  /** What the car gets of it: without brakes, and with her hands on the wheel too. */
  function inHerGrip(controls) {
    const { pull } = hauntings[way].view;
    return { ...controls, hasNoBrakes: brakes.areGone(), steer: Math.max(-1, Math.min(1, controls.steer - pull * PULL)) };
  }

  /** At the pump she comes nearer while the car cannot move; as the engine starts she is at the window. */
  function stepTank(dt) {
    const happened = tank.step(dt, drive.car, ways.current() === 0);
    for (const { name } of happened) {
      if (name === 'rolls') hauntings[way].creep(drive.car);
      if (name === 'starts') hauntings[way].endCreep(course.fuel.gap);
    }
    events.push(...happened);
  }

  function pullUp() {
    const { s, heading } = drive.car;
    const off = road.at(s).heading - heading;
    return { ...LET_GO, isHeld: true, steer: Math.max(-1, Math.min(1, Math.atan2(Math.sin(off), Math.cos(off)) * STRAIGHTENS)) };
  }

  function goTo(s) {
    drive.goTo(tank.startFor(s));
    settle();
  }

  function retry() {
    const from = ways.current() ? null : tank.againFrom(drive.car); // the pump is not on a wrong road
    if (from === null) drive.retry();
    else drive.goTo(from);
    settle();
  }

  /** Everybody to where they are when the car is here. */
  function settle() {
    way = 0;
    stranded = null;
    stuck.reset();
    tank.goTo(drive.car);
    for (const one of [hauntings[way], animals, lamps, gusts, trails, planks, brakes, shutters, rooms]) one.goTo(drive.car.s);
  }

  tank.goTo(drive.car);
  return {
    car: drive.car,
    /** Of the road the car is on: its lines, cues and hushes. */
    get course() { return ways.list[way].course; },
    get naina() { return hauntings[way].view; },
    keepsake, animals: animals.list, lamps, gusts: gusts.list, trails: trails.list, tank, brakes, shutters: shutters.list, rooms: rooms.lit, events, isStuck: stuck.is, state, step, goTo, retry,
  };
}
