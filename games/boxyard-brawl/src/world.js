// The whole fight, one fixed step at a time: cars, boxes and everything in the air. No drawing and no keyboard:
// it takes each fighter's controls and leaves a list of what happened for the screen (and later the sound).
import { stepCar, bodyCircles, CAR } from './car.js';
import { bumpCars } from './contacts.js';
import { createFighter, stepFighter, takeItem, spendItem, swapItems, blockHit, knockFighter } from './fighter.js';
import { launch, stepFlight } from './flight.js';
import { helpAim } from './aim.js';
import { ITEMS } from './items.js';

export const BOX = { reach: 2, returnsAfter: 8 }; // metres, seconds
const BLAST_EDGE = 0.45; // share of the knock left at the edge of a blast
const IDLE = { throttle: 0, steer: 0, isDrifting: false };

export function createWorld(arena, starts) {
  return {
    arena,
    fighters: starts.map((start, id) => createFighter(id, start)),
    boxes: arena.boxes.map((spot) => ({ ...spot, waits: 0 })), // waits: seconds until it is back
    thrown: [],
    nextThrownId: 1,
    events: [], // what happened in the last step
  };
}

/** The cars a fighter can aim at. */
export const othersOf = (world, fighter) => world.fighters.filter((other) => other !== fighter).map((other) => other.car);

const placeOf = ({ x, y, z }) => ({ x, y, z });

const useOnSelf = {
  nitro(fighter) { fighter.car.boostTime = ITEMS.nitro.boostTime; },
  shield(fighter) { fighter.shieldTime = ITEMS.shield.shieldTime; },
};

function useItem(world, fighter, aim) {
  const item = spendItem(fighter);
  if (!item) return;
  if (useOnSelf[item]) {
    useOnSelf[item](fighter);
    world.events.push({ type: 'use', item, fighter });
    return;
  }
  const target = helpAim(world.arena, item, fighter.car, othersOf(world, fighter), aim);
  const thrown = launch(item, fighter.car, target);
  world.thrown.push({ ...thrown, id: world.nextThrownId++, owner: fighter, before: placeOf(thrown) });
  world.events.push({ type: 'throw', item, fighter });
}

function driveFighter(world, fighter, controls, dt) {
  stepFighter(fighter, world.arena, dt);
  stepCar(fighter.car, controls, world.arena, dt);
  if (controls.isSwapping) swapItems(fighter);
  if (controls.isUsing) useItem(world, fighter, controls.aim);
}

function stepBoxes(world, dt) {
  for (const box of world.boxes) {
    if (box.waits > 0) {
      box.waits = Math.max(0, box.waits - dt);
      continue;
    }
    const taker = world.fighters.find(({ car }) =>
      Math.hypot(car.x - box.x, car.z - box.z) < BOX.reach && Math.abs(car.y - box.y) < CAR.height);
    if (!taker || !takeItem(taker, box.item)) continue;
    box.waits = BOX.returnsAfter;
    world.events.push({ type: 'pickup', box, fighter: taker });
  }
}

function isTouching(thrown, car) {
  const { radius } = ITEMS[thrown.item];
  if (thrown.y + radius < car.y || thrown.y - radius > car.y + CAR.height) return false;
  return bodyCircles(car).some((circle) => Math.hypot(circle.x - thrown.x, circle.z - thrown.z) < radius + CAR.radius);
}

/** What each rolling thing does to the car it runs into. */
const strikeCar = {
  tyre(thrown, target) {
    const speed = Math.hypot(thrown.vx, thrown.vz) || 1;
    knockFighter(target, 'tyre', { x: thrown.vx / speed, z: thrown.vz / speed }, 1);
  },
  magnet(thrown, target) { target.pull = { by: thrown.owner, time: ITEMS.magnet.pullTime }; },
};

/** What each lobbed thing does to a car caught in its burst; nearness is 1 at the middle, 0 at the edge. */
const burstOnCar = {
  barrel(target, direction, nearness) {
    knockFighter(target, 'barrel', direction, BLAST_EDGE + (1 - BLAST_EDGE) * nearness);
  },
  paint(target) { target.paintTime = ITEMS.paint.paintTime; },
};

/** Lands a hit on a fighter unless a shield is in the way. */
function hitFighter(world, thrown, fighter, applyHit) {
  if (blockHit(fighter)) {
    world.events.push({ type: 'block', fighter });
    return;
  }
  applyHit();
  world.events.push({ type: 'hit', item: thrown.item, fighter, by: thrown.owner });
}

function burst(world, thrown) {
  const { item } = thrown;
  const { reach, radius } = ITEMS[item];
  world.events.push({ type: 'burst', item, ...placeOf(thrown) });
  for (const fighter of world.fighters) {
    const { car } = fighter;
    const x = car.x - thrown.x;
    const z = car.z - thrown.z;
    const flat = Math.hypot(x, z);
    const distance = Math.hypot(flat, car.y - (thrown.y - radius));
    if (distance > reach) continue;
    const direction = flat > 0.01 ? { x: x / flat, z: z / flat } : { x: 1, z: 0 };
    hitFighter(world, thrown, fighter, () => burstOnCar[item](fighter, direction, 1 - distance / reach));
  }
}

function stepThrown(world, dt) {
  for (const thrown of world.thrown) {
    const isLob = ITEMS[thrown.item].use === 'lob';
    thrown.before = placeOf(thrown);
    if (stepFlight(thrown, world.arena, dt)) world.events.push({ type: 'bounce', item: thrown.item, ...placeOf(thrown) });
    const target = world.fighters.find((fighter) => fighter !== thrown.owner && isTouching(thrown, fighter.car));
    if (target) thrown.isDone = true;
    if (target && !isLob) hitFighter(world, thrown, target, () => strikeCar[thrown.item](thrown, target));
    if (!thrown.isDone) continue;
    if (isLob) burst(world, thrown);
    else world.events.push({ type: 'gone', item: thrown.item, ...placeOf(thrown) });
  }
  world.thrown = world.thrown.filter((thrown) => !thrown.isDone);
}

function bumpAll(world) {
  world.fighters.forEach((one, i) => {
    for (const other of world.fighters.slice(i + 1)) {
      const strength = bumpCars(one.car, other.car);
      if (strength > 0) world.events.push({ type: 'bump', strength, fighters: [one, other] });
    }
  });
}

/**
 * One fixed step. controls[i] drives fighter i (none = it just stands there):
 * { throttle, steer, isDrifting } as in car.js, plus { isUsing, isSwapping, aim: { x, z } }.
 */
export function stepWorld(world, controls, dt) {
  world.events = [];
  world.fighters.forEach((fighter, i) => driveFighter(world, fighter, controls[i] ?? IDLE, dt));
  bumpAll(world);
  stepBoxes(world, dt);
  stepThrown(world, dt);
}
