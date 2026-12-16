// npm run check-fight: proves the power-ups without a browser: boxes, throws, hits, the shield and the aim line.
import { createArena, YARD_HALF } from '../src/arena.js';
import { createWorld, stepWorld } from '../src/world.js';
import { CAR, forwardSpeed } from '../src/car.js';
import { findBlockers, clearShare } from '../src/collisions.js';
import { autoTarget, lockOn, previewPath, spotAhead, throwSpot } from '../src/aim.js';
import { launch, stepFlight } from '../src/flight.js';
import { isRocket, isThrown, ITEMS, returnTime } from '../src/items.js';
import { readStick } from '../src/stick.js';
import { createNav } from '../src/nav.js';
import { report, finish } from './report.js';

const DT = 1 / 60;
const THROWN = Object.keys(ITEMS).filter(isThrown);
const arena = createArena();
const IDLE = { throttle: 0, steer: 0, isDrifting: false };

/** The same random numbers every run. */
function createRandom(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** Runs a world for some seconds; the player's controls come from the step's number. */
function run(world, seconds, controlsAt = () => IDLE, onStep = () => {}) {
  for (let step = 0; step < Math.round(seconds / DT); step++) {
    stepWorld(world, [controlsAt(step)], DT);
    onStep(world.events);
  }
}

const useOnce = (aim) => (step) => ({ ...IDLE, isUsing: step === 0, aim });

/** A player in the open middle facing a car some metres ahead, with no boxes about. */
function createDuel(item, { gap = 12, shieldTime = 0 } = {}) {
  const world = createWorld(arena, [{ x: 0, z: -gap / 2, yaw: 0 }, { x: 0, z: gap / 2, yaw: Math.PI / 2 }]);
  world.fighters[0].items = [item, null];
  world.fighters[1].shieldTime = shieldTime;
  world.boxes = [];
  return world;
}

function checkBoxes() {
  const blocked = arena.boxes.filter(({ x, y, z }) =>
    findBlockers(arena, { x, y, z, radius: CAR.radius + 0.4, height: CAR.height, stepUp: 0.4 }).length > 0);
  report('every box is clear of walls', blocked.length === 0, `${arena.boxes.length} boxes`);

  const spot = arena.boxes[0];
  const world = createWorld(arena, [{ x: spot.x, z: spot.z, yaw: 0 }]);
  run(world, DT);
  const isTaken = isRocket(world.fighters[0].items[0]) && world.boxes[0].waits > 0;
  world.fighters[0].car.x = 0;
  run(world, returnTime('rocket') - 0.1);
  const isStillAway = world.boxes[0].waits > 0;
  run(world, 0.2);
  report('a box is taken and comes back', isTaken && isStillAway && world.boxes[0].waits === 0, `a rocket after ${returnTime('rocket')} s`);

  const rockets = arena.boxes.filter(({ y, item }) => y === 0 && item === 'rocket');
  const toRocket = (spot) => Math.min(...rockets.map(({ x, z }) => Math.hypot(x - spot.x, z - spot.z)));
  const farthest = Math.max(...createNav(arena).freeSpots.map(toRocket));
  const fromStarts = arena.starts.map(toRocket);
  report('a rocket is near wherever you are', rockets.length === 10 && farthest < 55, `${rockets.length} on the ground, ${farthest.toFixed(0)} m at most`);
  report('no start spot is nearer to a rocket', Math.max(...fromStarts) - Math.min(...fromStarts) < 2, `${Math.max(...fromStarts).toFixed(0)} m`);

  const jump = createWorld(arena, [{ x: 2, z: -18, yaw: 0 }]);
  run(jump, 4, () => ({ ...IDLE, throttle: 1 }));
  report('a ramp jump reaches the roof box', jump.fighters[0].items.every(Boolean), jump.fighters[0].items.join(' + '));
}

function checkHits() {
  const tyre = createDuel('tyre');
  let fastest = 0;
  run(tyre, 1, useOnce({ x: 0, z: 10 }), () => {
    const { car } = tyre.fighters[1];
    fastest = Math.max(fastest, Math.hypot(car.vx, car.vz));
  });
  report('a tyre knocks a car', fastest > 8, `${fastest.toFixed(0)} m/s`);

  const boom = createDuel('boom');
  let highest = 0;
  run(boom, 2.7, useOnce({ x: 1, z: 6 }), () => { highest = Math.max(highest, boom.fighters[1].car.y); });
  report('a boom rocket throws a car up', highest > 0.6, `${highest.toFixed(1)} m`);

  const paint = createDuel('paint');
  run(paint, 1.8, useOnce({ x: 0, z: 6 }));
  report('a paint bomb paints its target only', paint.fighters[1].paintTime > 0 && paint.fighters[0].paintTime === 0, 'thrower stays clean');

  const magnet = createDuel('magnet', { gap: 24 });
  const [puller, pulled] = magnet.fighters.map((fighter) => fighter.car);
  let gap = Infinity; // the closest they get: they may bump and part again
  run(magnet, 2.5, useOnce({ x: 0, z: 12 }), () => { gap = Math.min(gap, Math.hypot(puller.x - pulled.x, puller.z - pulled.z)); });
  report('a magnet reels a car in', gap < 5, `24 m → ${gap.toFixed(1)} m`);
}

function checkSelfItems() {
  for (const item of THROWN) {
    const world = createDuel(item, { shieldTime: 5 });
    const target = world.fighters[1];
    const { x, z } = target.car;
    let blocks = 0;
    run(world, 1.9, useOnce({ x, z }), (events) => { blocks += events.filter((event) => event.type === 'block').length; });
    const isUnhurt = target.paintTime === 0 && Math.hypot(target.car.x - x, target.car.z - z) < 0.1;
    report(`a shield stops one ${item}`, blocks === 1 && target.shieldTime === 0 && isUnhurt, `${blocks} block`);
  }

  const world = createWorld(arena, [{ x: 6.5, z: 47, yaw: Math.PI }]);
  world.fighters[0].items = ['nitro', null];
  let best = 0;
  run(world, 1.5, (step) => ({ ...IDLE, throttle: 1, isUsing: step === 0 }), () => {
    best = Math.max(best, forwardSpeed(world.fighters[0].car));
  });
  report('nitro beats top speed', best > CAR.topSpeed + 3, `${(best * 3.6).toFixed(0)} km/h`);
}

function checkFlights() {
  // a container stands between these two spots
  const over = previewPath(arena, 'paint', { x: 25, y: 0, z: 25 }, { x: 25, y: 0, z: 9 }).at(-1);
  report('a paint bomb clears a container', Math.hypot(over.x - 25, over.z - 9) < 1.5, `lands at z ${over.z.toFixed(1)}, aimed at 9`);

  const random = createRandom(11);
  const randomSpot = () => ({ x: (random() - 0.5) * (YARD_HALF * 2 - 8), y: 0, z: (random() - 0.5) * (YARD_HALF * 2 - 8) });
  let through = 0;
  let outside = 0;
  let count = 0;
  let mostBounces = 0;
  while (count < 4000) {
    const car = randomSpot();
    if (findBlockers(arena, { ...car, radius: 1.2, height: CAR.height, stepUp: 0.4 }).length > 0) continue;
    const thrown = launch(THROWN[count++ % THROWN.length], car, randomSpot());
    let bounces = 0;
    while (!thrown.isDone) {
      const before = { x: thrown.x, y: thrown.y, z: thrown.z };
      const hasBounced = stepFlight(thrown, arena, DT);
      if (hasBounced) bounces++;
      else if (!thrown.isDone && clearShare(arena, before, thrown, 0) < 1) through++;
      if (Math.abs(thrown.x) > YARD_HALF || Math.abs(thrown.z) > YARD_HALF) outside++;
    }
    if (thrown.item === 'tyre') mostBounces = Math.max(mostBounces, bounces);
  }
  report('nothing flies through a wall', through === 0, `${through} of ${count} throws`);
  report('nothing leaves the yard', outside === 0, `${outside} steps`);
  report('a tyre breaks on its 4th wall', mostBounces === ITEMS.tyre.bounces + 1, `${mostBounces} at most`);
}

function checkAimLine() {
  let worst = 0;
  let compared = 0;
  for (const item of THROWN) {
    const world = createWorld(arena, [{ x: 0, z: 0, yaw: 0 }]);
    world.boxes = [];
    world.fighters[0].items = [item, null];
    const ahead = 17;
    const { car } = world.fighters[0];
    const path = previewPath(arena, item, car, throwSpot(arena, item, car, [], ahead));
    run(world, 0.8, (step) => ({ ...IDLE, isUsing: step === 0, ahead }), () => {
      const [thrown] = world.thrown;
      const drawn = thrown && path[Math.round(thrown.age / DT)];
      if (!drawn) return;
      compared++;
      worst = Math.max(worst, Math.hypot(drawn.x - thrown.x, drawn.y - thrown.y, drawn.z - thrown.z));
    });
  }
  report('the aim line is the real path', compared > 60 && worst < 0.01, `off by ${worst.toFixed(3)} m at most`);
}

/** Every mix of car speed, which way it slides while its nose points along z, and how far the throw should go. */
function* everyThrow() {
  for (const speed of [0, 6, 13, CAR.topSpeed, 29]) {
    for (const slide of [-1, -0.5, 0, 0.5, 1]) {
      for (const ahead of [0, 2, 6, 15, 34, 60]) yield { vx: Math.sin(slide) * speed, vz: Math.cos(slide) * speed, ahead };
    }
  }
}

/** Every throw goes straight along the nose, also in a drift and with a car beside the line; a lob lands ahead. */
function checkThrowsAhead() {
  const openYard = { ...arena, solids: [], ramps: [] }; // a wall may well stop a throw early
  let widest = 0; // radians off the nose
  let shortest = Infinity; // metres
  let overtaken = 0;
  let ownBlasts = 0;
  let count = 0;
  for (const item of THROWN) {
    for (const { vx, vz, ahead } of everyThrow()) {
      const car = { x: 0, y: 0, z: 0, yaw: 0, vx, vz };
      const beside = { x: 3, y: 0, z: 22, yaw: 0, vx: 9, vz: 0 };
      const path = previewPath(openYard, item, car, throwSpot(openYard, item, car, [beside], ahead));
      const end = path.at(-1);
      count++;
      shortest = Math.min(shortest, Math.hypot(end.x, end.z));
      widest = Math.max(widest, Math.abs(Math.atan2(end.x, end.z)));
      if (ITEMS[item].use !== 'lob') continue;
      const carZ = vz * (path.length - 1) * DT;
      if (end.z < carZ - 0.01) overtaken++;
      if (vz >= 10 && vx === 0 && Math.hypot(end.x, end.z - carZ) < ITEMS[item].reach) ownBlasts++;
    }
  }
  report('every throw goes straight along the nose', widest < 1e-6 && shortest > 4, `${count} throws, sliding or not, ${shortest.toFixed(0)} m at least`);
  report('no lob lands behind its own car or on it', overtaken + ownBlasts === 0, `${overtaken} behind, ${ownBlasts} too near`);
}

/** A phone has no mouse: the throw picks a car itself, but only one that is in plain sight and ahead. */
function checkAutoAim() {
  const openYard = { ...arena, solids: [], ramps: [] };
  const still = { y: 0, vx: 0, vz: 0, yaw: 0 };
  const car = { ...still, x: 0, z: 0 };
  const [ahead, farther, behind] = [[2, 20], [-3, 32], [0, -12]].map(([x, z]) => ({ ...still, x, z }));
  const picks = (yard, others) => autoTarget(yard, 'tyre', car, others)?.car;
  report('the own aim picks the nearest car ahead', picks(openYard, [behind, farther, ahead]) === ahead, 'out of three');
  report('the own aim leaves a car behind alone', picks(openYard, [behind]) === undefined, 'nothing picked');

  const [near, hidden] = [{ ...still, x: 25, z: 25, yaw: Math.PI }, { ...still, x: 25, z: 9 }]; // a container between them
  report('the own aim does not give away a hiding car', autoTarget(arena, 'paint', near, [hidden]) === null, 'nothing picked');

  let backwards = 0;
  let hits = 0;
  let count = 0;
  for (const item of THROWN) {
    for (const speed of [0, 12, CAR.topSpeed]) {
      const mover = { ...car, vz: speed };
      const end = previewPath(openYard, item, mover, throwSpot(openYard, item, mover, [], null)).at(-1);
      if (end.z <= 0) backwards++;
    }
    for (const vx of [-18, -8, 0, 8, 18]) {
      const world = createDuel(item, { gap: 26 });
      world.arena = openYard;
      const target = world.fighters[1].car;
      Object.assign(target, { yaw: Math.PI / 2, vx });
      let isHit = false;
      for (let step = 0; step < 120; step++) {
        stepWorld(world, [{ ...IDLE, isUsing: step === 0 }, IDLE], DT);
        if (!isHit) Object.assign(target, { vx, vz: 0 }); // it keeps its speed until it is hit
        isHit ||= world.events.some((event) => event.type === 'hit' && event.fighter.id === 1);
      }
      count++;
      if (isHit) hits++;
    }
  }
  report('without a car in sight it throws ahead', backwards === 0, `${backwards} backwards`);
  report('the own aim leads a driving car', hits / count > 0.6, `${hits} of ${count} crossing cars hit`);
}

/** Fired straight on, a rocket must still catch the car that has the mark. */
function checkMarkedCar() {
  const openYard = { ...arena, solids: [], ramps: [] };
  let hits = 0;
  let count = 0;
  for (const gap of [10, 16, 24, 34]) {
    for (const side of [-0.25, -0.12, 0, 0.12, 0.25]) {
      for (const vx of [-12, 0, 12]) {
        const world = createDuel('sky', { gap });
        world.arena = openYard;
        const [{ car }, { car: target }] = world.fighters;
        const start = { x: car.x + Math.sin(side) * gap, z: car.z + Math.cos(side) * gap, yaw: Math.PI / 2, vx };
        Object.assign(target, start);
        if (lockOn(openYard, 'sky', car, [target], spotAhead(car, 20)) !== target) continue;
        let isHit = false;
        run(world, 1.7, (step) => ({ ...IDLE, isUsing: step === 0, ahead: 20 }), (events) => {
          isHit ||= events.some(({ type }) => type === 'hit');
          if (!isHit) Object.assign(target, { vx, vz: 0 });
        });
        count++;
        if (isHit) hits++;
      }
    }
  }
  report('a rocket fired straight on catches the marked car', hits / count > 0.8, `${hits} of ${count}`);
}

function checkStick() {
  const drives = (x, y, throttle, steer) => {
    const controls = readStick({ x, y });
    return controls.throttle === throttle && Math.sign(controls.steer) === steer;
  };
  const isRight = drives(0, 1, 1, 0) && drives(1, 0, 1, -1) && drives(-0.7, 0.7, 1, 1) && drives(0, -1, -1, 0)
    && drives(-0.7, -0.7, -1, 1) && drives(0.1, 0.1, 0, 0) && readStick(null).throttle === 0;
  report('the thumb stick drives the way it is pushed', isRight, '7 pushes');
}

/** Six cars fighting at random: nobody may end up in a wall, outside, or with broken numbers. */
function checkChaos() {
  const random = createRandom(5);
  const world = createWorld(arena, [...arena.starts.slice(0, 4), { x: 10, z: 2, yaw: 0 }, { x: -10, z: -2, yaw: 2 }]);
  const counts = {};
  let controls = [];
  let badSteps = 0;
  for (let step = 0; step < 60 * 60 * 10; step++) {
    if (step % 30 === 0) {
      controls = world.fighters.map(({ car }) => ({
        throttle: Math.hypot(car.vx, car.vz) < 1.5 && random() < 0.5 ? -1 : 1,
        steer: Math.round(random() * 2 - 1),
        isDrifting: random() < 0.2,
      }));
    }
    const target = world.fighters[Math.floor(random() * world.fighters.length)].car;
    stepWorld(world, controls.map((each) => ({ ...each, isUsing: random() < 0.02, aim: { x: target.x + random(), z: target.z } })), DT);
    for (const { type } of world.events) counts[type] = (counts[type] ?? 0) + 1;
    for (const { car, health } of world.fighters) {
      if (!(health >= 0 && health <= 100)) badSteps++;
      const isInside = Math.abs(car.x) < YARD_HALF && Math.abs(car.z) < YARD_HALF && car.y >= 0 && car.y < 14;
      const isBuried = findBlockers(arena, { x: car.x, y: car.y, z: car.z, radius: 0.2, height: CAR.height, stepUp: 0.4 }).length > 0;
      if (!isInside || isBuried) badSteps++;
    }
  }
  const summary = Object.entries(counts).map(([type, count]) => `${type} ${count}`).join(', ');
  report('10 minutes of random fighting stay sane', badSteps === 0, `${badSteps} bad steps (${summary})`);
}

checkBoxes();
checkHits();
checkSelfItems();
checkFlights();
checkAimLine();
checkThrowsAhead();
checkAutoAim();
checkMarkedCar();
checkStick();
checkChaos();
finish();
