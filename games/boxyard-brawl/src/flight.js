// How a thrown thing moves. The same steps draw the aim line and fly the real throw, so the line never lies.
import { ITEMS } from './items.js';
import { findBlockers, groundHeightAt } from './collisions.js';

const GRAVITY = 20;
const SLICES = 3; // a tyre does 0.7 m a step: in one go it could jump a container's thin wall
const BOUNCE_KEEPS = 0.9; // share of its speed
const LOB = { near: 5, far: 34, time: 1.12, timePerMetre: 0.018 }; // high enough to clear a container
const HAND_HEIGHT = { roll: 0.6, lob: 1.7, rocket: 2 }; // metres above the car's wheels
// height: metres over the ground, or over the wheels of its car; climb: per second, m/s at most
// It leaves the car straight on, so at first it may swing round hard to where its car will be.
const SWING = { turn: 3, time: 0.3 }; // rad/s, seconds
const ROCKET = { height: 0.9, climb: 7, fastestClimb: 16, skim: 0.1, losesAt: 1.2 }; // losesAt: radians off its way

const clamp = (value, least, most) => Math.max(least, Math.min(most, value));

/** A lob from a car towards a spot: how far it goes and how long it is in the air. It takes the car's speed along:
 *  what counts is how far the spot is from where the car will be, or a fast car would overtake its own paint bomb. */
export function planLob({ x, z, vx = 0, vz = 0 }, target) {
  const distance = Math.hypot(target.x - x, target.z - z) || 1;
  const speed = Math.max(0, (vx * (target.x - x) + vz * (target.z - z)) / distance); // towards the spot
  const time = LOB.time + LOB.timePerMetre * clamp(distance - speed * LOB.time, LOB.near, LOB.far);
  return { range: clamp(distance, LOB.near, LOB.far + speed * time), time };
}

/** A throw of item from a car towards a point on the ground. prey: the fighter a rocket goes after, if any. */
export function launch(item, car, target, prey = null) {
  const { use, speed } = ITEMS[item];
  const x = target.x - car.x;
  const z = target.z - car.z;
  const distance = Math.hypot(x, z) || 1;
  const thrown = { item, x: car.x, y: car.y + HAND_HEIGHT[use], z: car.z, age: 0, bouncesLeft: ITEMS[item].bounces, isDone: false };
  if (use === 'rocket') return { ...thrown, prey, vx: (x / distance) * speed, vy: 0, vz: (z / distance) * speed };
  if (use === 'roll') return { ...thrown, vx: (x / distance) * speed, vy: 0, vz: (z / distance) * speed };
  const { range, time } = planLob(car, target);
  return {
    ...thrown,
    vx: ((x / distance) * range) / time,
    vy: ((target.y ?? 0) - thrown.y) / time + (GRAVITY * time) / 2,
    vz: ((z / distance) * range) / time,
  };
}

const blockersOf = (thrown, arena, stepUp) => {
  const { radius } = ITEMS[thrown.item];
  return findBlockers(arena, { x: thrown.x, y: thrown.y - radius, z: thrown.z, radius, height: radius * 2, stepUp });
};

function rollSlice(thrown, arena, dt) {
  const { radius } = ITEMS[thrown.item];
  thrown.vy -= GRAVITY * dt;
  thrown.y += thrown.vy * dt;
  const ground = groundHeightAt(arena, thrown.x, thrown.z, thrown.y - radius + 0.4);
  if (thrown.y - radius <= ground) {
    thrown.y = ground + radius;
    thrown.vy = 0;
  }
  let hasBounced = false;
  for (const wall of blockersOf(thrown, arena, 0.3)) {
    thrown.x += wall.x * wall.depth;
    thrown.z += wall.z * wall.depth;
    const closing = -(thrown.vx * wall.x + thrown.vz * wall.z);
    if (closing <= 0) continue;
    thrown.vx = (thrown.vx + 2 * closing * wall.x) * BOUNCE_KEEPS;
    thrown.vz = (thrown.vz + 2 * closing * wall.z) * BOUNCE_KEEPS;
    hasBounced = true;
  }
  if (!hasBounced) return false;
  if (thrown.bouncesLeft === 0) thrown.isDone = true;
  else thrown.bouncesLeft--;
  return true;
}

function lobSlice(thrown, arena, heightBefore, dt) {
  thrown.vy -= GRAVITY * dt;
  thrown.y += thrown.vy * dt;
  const { radius } = ITEMS[thrown.item];
  const ground = groundHeightAt(arena, thrown.x, thrown.z, Math.max(0, heightBefore - radius));
  if (thrown.y - radius <= ground) {
    thrown.y = ground + radius;
    thrown.isDone = true;
  } else if (blockersOf(thrown, arena, 0).length > 0) {
    thrown.isDone = true;
  }
}

/** Bends a rocket towards where its car will be when it gets there; lets go of a car that has slipped past. */
function chase(thrown, dt) {
  const { speed, turn: usualTurn } = ITEMS[thrown.item];
  const turn = thrown.age < SWING.time ? SWING.turn : usualTurn;
  const { car } = thrown.prey;
  const time = Math.hypot(car.x - thrown.x, car.z - thrown.z) / speed;
  const heading = Math.atan2(thrown.vx, thrown.vz);
  const wanted = Math.atan2(car.x + car.vx * time - thrown.x, car.z + car.vz * time - thrown.z);
  const off = Math.atan2(Math.sin(wanted - heading), Math.cos(wanted - heading));
  if (Math.abs(off) > ROCKET.losesAt || thrown.prey.wreckTime > 0) {
    thrown.prey = null;
    return;
  }
  const next = heading + clamp(off, -turn * dt, turn * dt);
  thrown.vx = Math.sin(next) * speed;
  thrown.vz = Math.cos(next) * speed;
}

function rocketSlice(thrown, arena, dt) {
  const { radius } = ITEMS[thrown.item];
  const ground = groundHeightAt(arena, thrown.x, thrown.z, thrown.y - radius + 0.4);
  const wanted = Math.max(ground, thrown.prey?.car.y ?? 0) + ROCKET.height;
  thrown.vy = clamp((wanted - thrown.y) * ROCKET.climb, -ROCKET.fastestClimb, ROCKET.fastestClimb);
  thrown.y = Math.max(thrown.y + thrown.vy * dt, ground + radius + ROCKET.skim); // up a ramp it skims the planks
  if (blockersOf(thrown, arena, 0).length > 0) thrown.isDone = true;
}

/** One simulation step. Sets isDone when the flight is over; returns true if it bounced off a wall. */
export function stepFlight(thrown, arena, dt) {
  const { use, life } = ITEMS[thrown.item];
  const slice = dt / SLICES;
  let hasBounced = false;
  if (thrown.prey) chase(thrown, dt);
  for (let i = 0; i < SLICES && !thrown.isDone; i++) {
    const heightBefore = thrown.y;
    thrown.x += thrown.vx * slice;
    thrown.z += thrown.vz * slice;
    if (use === 'roll') hasBounced = rollSlice(thrown, arena, slice) || hasBounced;
    else if (use === 'rocket') rocketSlice(thrown, arena, slice);
    else lobSlice(thrown, arena, heightBefore, slice);
  }
  thrown.age += dt;
  if (life && thrown.age >= life) thrown.isDone = true;
  return hasBounced;
}
