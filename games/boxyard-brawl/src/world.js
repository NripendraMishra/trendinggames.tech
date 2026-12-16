// The whole fight, one fixed step at a time: cars, boxes and everything in the air. No drawing and no keyboard:
// it takes each fighter's controls and leaves a list of what happened for the screen (and later the sound).
import { stepCar, CAR } from './car.js';
import { createFighter, hasFreeHand, stepFighter, takeItems, spendItem, swapItems, isWrecked, replaceCar } from './fighter.js';
import { canHeal, startHealing } from './health.js';
import { hasCrashed, isHelpless } from './helpless.js';
import { isTouching, strike, burst, bumpAll, crash } from './hits.js';
import { launch, stepFlight } from './flight.js';
import { lockOn, spotAhead, throwSpot } from './aim.js';
import { ITEMS, openBox, returnTime } from './items.js';

const BOX_REACH = 2; // metres
const WRECK_DRAG = 3; // per second: without its wheels a wreck scrapes to a halt
export const IDLE = { throttle: 0, steer: 0, isDrifting: false };

/** random: () => 0..1, for what is in the rocket boxes. */
export function createWorld(arena, starts, random = Math.random) {
  return {
    arena,
    random,
    starts,
    fighters: starts.map((start, id) => createFighter(id, start)),
    boxes: arena.boxes.map((spot) => ({ ...spot, waits: 0 })), // waits: seconds until it is back
    thrown: [],
    nextThrownId: 1,
    events: [], // what happened in the last step
  };
}

/** Every car new on its first spot, every box full. The fighters and boxes stay the same objects. */
export function resetWorld(world) {
  world.fighters.forEach((fighter, id) => {
    replaceCar(fighter, world.starts[id]);
    fighter.safeTime = 0;
  });
  for (const box of world.boxes) box.waits = 0;
  world.thrown = [];
  world.events = [];
}

/** The cars a fighter can aim at. */
export const othersOf = (world, fighter) => world.fighters.filter((other) => other !== fighter && !isWrecked(other)).map((other) => other.car);

const placeOf = ({ x, y, z }) => ({ x, y, z });

const useOnSelf = {
  nitro(fighter) { fighter.car.boostTime = ITEMS.nitro.boostTime; },
  shield(fighter) { fighter.shieldTime = ITEMS.shield.shieldTime; },
  repair: startHealing,
};

function useItem(world, fighter, { aim, ahead = null }) {
  const [item] = fighter.items;
  if (!item) return;
  if (item === 'repair' && !canHeal(fighter)) {
    world.events.push({ type: 'refuse', fighter }); // kept for when it is needed
    return;
  }
  spendItem(fighter);
  if (useOnSelf[item]) {
    useOnSelf[item](fighter);
    world.events.push({ type: 'use', item, fighter });
    return;
  }
  const { car } = fighter;
  const others = othersOf(world, fighter);
  const locked = lockOn(world.arena, item, car, others, aim ?? (ahead === null ? null : spotAhead(car, ahead)));
  const prey = world.fighters.find((other) => other.car === locked);
  // a bot works its aim out for a throw from a standing car, so it must not take the car's speed along
  const thrown = aim
    ? launch(item, { ...car, vx: 0, vz: 0 }, aim, prey)
    : launch(item, car, throwSpot(world.arena, item, car, others, ahead), prey);
  world.thrown.push({ ...thrown, id: world.nextThrownId++, owner: fighter, before: placeOf(thrown) });
  world.events.push({ type: 'throw', item, fighter });
}

/** The start spot with the most room to the nearest other car. */
function safestStart(world, fighter) {
  const others = world.fighters.filter((other) => other !== fighter);
  const roomAt = (start) => Math.min(...others.map(({ car }) => Math.hypot(car.x - start.x, car.z - start.z)));
  return world.arena.starts.reduce((best, start) => (roomAt(start) > roomAt(best) ? start : best));
}

export function slideWreck(car, arena, dt) {
  stepCar(car, IDLE, arena, dt);
  if (!car.isGrounded) return;
  const kept = Math.exp(-WRECK_DRAG * dt);
  car.vx *= kept;
  car.vz *= kept;
}

function stepWreck(world, fighter, dt) {
  slideWreck(fighter.car, world.arena, dt);
  fighter.wreckTime -= dt;
  if (fighter.wreckTime > 0) return;
  replaceCar(fighter, safestStart(world, fighter));
  world.events.push({ type: 'return', fighter });
}

export const normalOf = ({ normalX, normalZ }) => ({ x: normalX, z: normalZ });

function driveFighter(world, fighter, controls, dt) {
  if (isWrecked(fighter)) {
    stepWreck(world, fighter, dt);
    return;
  }
  stepFighter(fighter, world.arena, dt);
  if (isHelpless(fighter)) {
    stepCar(fighter.car, IDLE, world.arena, dt);
    if (hasCrashed(fighter)) crash(world, fighter, normalOf(fighter.car.hit));
    return;
  }
  stepCar(fighter.car, controls, world.arena, dt);
  if (controls.isSwapping) swapItems(fighter);
  if (controls.isUsing) useItem(world, fighter, controls);
}

const isAtBox = (car, box) => Math.hypot(car.x - box.x, car.z - box.z) < BOX_REACH && Math.abs(car.y - box.y) < CAR.height;

function stepBoxes(world, dt) {
  for (const box of world.boxes) {
    if (box.waits > 0) {
      box.waits = Math.max(0, box.waits - dt);
      continue;
    }
    const taker = world.fighters.find((fighter) => !isWrecked(fighter) && isAtBox(fighter.car, box));
    if (!taker || !hasFreeHand(taker)) continue;
    takeItems(taker, openBox(box.item, world.random));
    box.waits = returnTime(box.item);
    world.events.push({ type: 'pickup', box, fighter: taker });
  }
}

function stepThrown(world, dt) {
  for (const thrown of world.thrown) {
    const isBlast = Boolean(ITEMS[thrown.item].reach);
    thrown.before = placeOf(thrown);
    if (stepFlight(thrown, world.arena, dt)) world.events.push({ type: 'bounce', item: thrown.item, ...placeOf(thrown) });
    const target = world.fighters.find((fighter) => fighter !== thrown.owner && isTouching(thrown, fighter.car));
    if (target) thrown.isDone = true;
    if (target && !isBlast) strike(world, thrown, target);
    if (!thrown.isDone) continue;
    if (isBlast) burst(world, thrown);
    else world.events.push({ type: 'gone', item: thrown.item, ...placeOf(thrown) });
  }
  world.thrown = world.thrown.filter((thrown) => !thrown.isDone);
}

/**
 * One fixed step. controls[i] drives fighter i (none = it just stands there):
 * { throttle, steer, isDrifting } as in car.js, plus { isUsing, isSwapping } and for a throw one of:
 * ahead: metres, straight on; nothing: at a car it picks itself, for a phone; aim: { x, z }, anywhere, for a bot.
 */
export function stepWorld(world, controls, dt) {
  world.events = [];
  world.fighters.forEach((fighter, i) => driveFighter(world, fighter, controls[i] ?? IDLE, dt));
  bumpAll(world);
  stepBoxes(world, dt);
  stepThrown(world, dt);
}
