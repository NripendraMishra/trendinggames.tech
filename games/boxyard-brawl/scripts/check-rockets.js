// npm run check-rockets: the four rockets without a browser: how they chase, how a car gets away, and what each does.
import { createArena, CONTAINER, YARD_HALF } from '../src/arena.js';
import { CAR } from '../src/car.js';
import { findBlockers } from '../src/collisions.js';
import { launch } from '../src/flight.js';
import { flipAngle, isHelpless } from '../src/helpless.js';
import { isRocket, ITEMS, ROCKETS } from '../src/items.js';
import { createWorld, stepWorld } from '../src/world.js';
import { report, finish } from './report.js';

const DT = 1 / 60;
const IDLE = { throttle: 0, steer: 0, isDrifting: false };
const arena = createArena();
const openYard = { ...arena, solids: [], ramps: [] };

/** Fighter 0 fires at fighter 1. */
function createDuel(item, starts, yard = arena) {
  const world = createWorld(yard, starts);
  world.fighters[0].items = [item, null];
  world.boxes = [];
  return world;
}

/** Fires in the first step. onStep(events) after each; driving: the target's controls. */
function fire(world, seconds, driving = IDLE, onStep = () => {}) {
  const { x, z } = world.fighters[1].car;
  for (let step = 0; step < Math.round(seconds / DT); step++) {
    stepWorld(world, [{ ...IDLE, isUsing: step === 0, aim: { x, z } }, driving], DT);
    onStep(world.events);
  }
}

const facing = (gap) => [{ x: 0, z: -gap / 2, yaw: 0 }, { x: 0, z: gap / 2, yaw: Math.PI / 2 }];

function checkBoxes() {
  const found = {};
  for (let i = 0; i < 400; i++) {
    const spot = arena.boxes.find(({ item }) => item === 'rocket');
    const world = createWorld(arena, [{ x: spot.x, z: spot.z, yaw: 0 }], () => i / 400);
    stepWorld(world, [], DT);
    const [item] = world.fighters[0].items;
    found[item] = (found[item] ?? 0) + 1;
  }
  report('a rocket box holds each of the four as often', ROCKETS.every((item) => found[item] === 100), JSON.stringify(found));
}

/** Share of cars hit that cross in front at speed and then do this. */
function hitShare(driving, gap) {
  let hits = 0;
  let count = 0;
  for (let speed = 10; speed <= 22; speed += 2) {
    for (const side of [-1, 1]) {
      const world = createDuel('sky', facing(gap), openYard);
      Object.assign(world.fighters[1].car, { yaw: (side * Math.PI) / 2, vx: side * speed });
      let isHit = false;
      fire(world, 2.2, driving(side), (events) => { isHit ||= events.some(({ type }) => type === 'hit'); });
      count++;
      if (isHit) hits++;
    }
  }
  return hits / count;
}

function checkChase() {
  const percent = (share) => `${Math.round(share * 100)}%`;
  const straight = hitShare(() => ({ ...IDLE, throttle: 1 }), 30);
  const turning = Math.min(...[1, -1].map((way) => hitShare((side) => ({ throttle: 1, steer: side * way, isDrifting: true }), 40)));
  const braking = hitShare(() => ({ ...IDLE, throttle: -1 }), 40);
  report('a car that drives straight on is hit', straight > 0.8, percent(straight));
  report('a hard turn or the brakes can shake a rocket off', turning < 0.75, `${percent(turning)} hit in a drift, ${percent(braking)} under the brakes`);

  const hidden = createDuel(null, [{ x: 25, z: 32, yaw: Math.PI }, { x: 25, z: 9, yaw: 0 }]); // it slipped behind a container in time
  const [thrower, prey] = hidden.fighters;
  hidden.thrown.push({ ...launch('boom', thrower.car, prey.car, prey), id: 1, owner: thrower });
  fire(hidden, 2);
  report('a container stops a rocket', prey.health === 100 && hidden.thrown.length === 0, 'the car behind it is unhurt');
}

function checkNoLeak() {
  let bad = 0;
  let count = 0;
  for (const item of ROCKETS) {
    for (const start of arena.starts) {
      for (const other of arena.starts) {
        if (other === start) continue;
        const world = createDuel(item, [{ ...start, yaw: Math.atan2(other.x - start.x, other.z - start.z) }, other]);
        count++;
        fire(world, 3, { ...IDLE, throttle: 1 }, () => {
          for (const { car } of world.fighters) {
            const isInside = Math.abs(car.x) < YARD_HALF && Math.abs(car.z) < YARD_HALF && car.y >= 0 && car.y < 14;
            if (!isInside || findBlockers(arena, { ...car, radius: 0.2, height: CAR.height, stepUp: 0.4 }).length > 0) bad++;
          }
          if (world.thrown.some(({ x, z }) => Math.abs(x) > YARD_HALF || Math.abs(z) > YARD_HALF)) bad++;
        });
        if (world.thrown.length > 0) bad++;
      }
    }
  }
  report('no rocket and no car it hits ends up in a wall', bad === 0, `${bad} bad steps in ${count} duels`);
}

function checkSky() {
  const world = createDuel('sky', facing(20));
  let highest = 0;
  fire(world, 3, IDLE, () => { highest = Math.max(highest, world.fighters[1].car.y); });
  const { health, car } = world.fighters[1];
  report('a sky rocket lifts a car over a container', highest > CONTAINER.height && car.y === 0, `${highest.toFixed(1)} m up, ${100 - health} health`);
}

function checkFlip() {
  const world = createDuel('flip', facing(20));
  const [, target] = world.fighters;
  let onRoof = 0;
  let helpless = 0;
  let fastest = 0; // afterwards
  fire(world, 5, { ...IDLE, throttle: 1 }, () => {
    if (!isHelpless(target)) {
      if (helpless > 0) fastest = Math.max(fastest, Math.hypot(target.car.vx, target.car.vz));
      return;
    }
    helpless += DT;
    if (Math.abs(Math.cos(flipAngle(target.flipTime)) + 1) < 0.01) onRoof += DT;
  });
  const isBack = flipAngle(target.flipTime) === 0 && fastest > 5;
  report('a flip rocket lays a car on its roof', onRoof > 1.4 && onRoof < 2 && isBack, `${onRoof.toFixed(1)} s on the roof, ${helpless.toFixed(1)} s in all, then it drives on`);
}

function checkTurbo() {
  const times = [];
  const speeds = [];
  let crashes = 0;
  let wrongHarm = 0;
  for (const start of arena.starts) {
    for (let turn = 0; turn < 8; turn++) {
      const yaw = (turn * Math.PI) / 4;
      const world = createDuel('turbo', [{ x: 0, z: 0, yaw: 0 }, { ...start, yaw }]);
      const [thrower, target] = world.fighters;
      world.thrown.push({ item: 'turbo', id: 1, owner: thrower, prey: null, x: start.x, y: 1, z: start.z, vx: 42, vy: 0, vz: 0, age: 0, isDone: false });
      let time = 0;
      let fastest = 0;
      for (let step = 0; step < 120 && (step < 2 || target.dash); step++) {
        stepWorld(world, [], DT);
        time += DT;
        fastest = Math.max(fastest, Math.hypot(target.car.vx, target.car.vz));
        if (world.events.some(({ type }) => type === 'crash')) crashes++;
      }
      times.push(time);
      speeds.push(fastest);
      if (Math.abs(100 - target.health - ITEMS.turbo.damage - ITEMS.turbo.crashDamage) > 0.01) wrongHarm++;
    }
  }
  const tries = times.length;
  report('a turbo rocket always ends in a crash', crashes === tries && wrongHarm === 0, `${crashes} of ${tries}, 40 health each`);
  report('the dash is short and very fast', Math.max(...times) < 1.5 && Math.max(...speeds) > CAR.topSpeed * 2.5,
    `${Math.min(...times).toFixed(1)} to ${Math.max(...times).toFixed(1)} s, up to ${(Math.max(...speeds) * 3.6).toFixed(0)} km/h, as a rule ${([...speeds].sort((a, b) => a - b)[tries >> 1] * 3.6).toFixed(0)}`);

  const queue = createDuel('turbo', [{ x: 0, z: -20, yaw: 0 }, { x: 0, z: 0, yaw: 0 }, { x: 0, z: 9, yaw: 0 }]);
  const [, dasher, met] = queue.fighters;
  fire(queue, 1, IDLE, () => { if (dasher.dash) dasher.dash.yaw = 0; });
  report('a car in the way of the dash is rammed', met.health < 100 && met.health >= 85 && !dasher.dash, `it loses ${(100 - met.health).toFixed(0)}`);
}

function checkPeace() {
  const kinds = ['sky', 'flip', 'turbo'];
  kinds.forEach((item, first) => {
    const world = createDuel(item, facing(20), openYard);
    const [thrower, target] = world.fighters;
    let robbed = 0; // seconds without the wheel, or in the air
    for (let step = 0; step < 60 * 12; step++) { // three rockets a second
      target.health = 100;
      thrower.items = [kinds[(first + Math.floor(step / 20)) % 3], null];
      Object.assign(thrower.car, { x: target.car.x, z: target.car.z - 20, yaw: 0, vx: 0, vz: 0 });
      stepWorld(world, [{ ...IDLE, isUsing: step % 20 === 0, aim: { x: target.car.x, z: target.car.z } }, { ...IDLE, throttle: 1 }], DT);
      if (isHelpless(target) || target.car.y > 1) robbed += DT;
    }
    report(`rockets in a row can't hold a car (${item} first)`, robbed > 1 && robbed < 7, `${robbed.toFixed(1)} s of 12 under fire all the time`);
  });

  const reset = createDuel('flip', facing(20));
  fire(reset, 1.6);
  report('only rockets are in the rocket list', Object.keys(ITEMS).filter(isRocket).length === ROCKETS.length && isHelpless(reset.fighters[1]), ROCKETS.join(', '));
}

checkBoxes();
checkChase();
checkNoLeak();
checkSky();
checkFlip();
checkTurbo();
checkPeace();
finish();
