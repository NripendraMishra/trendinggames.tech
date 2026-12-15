// Everything that can happen to a car from outside: things thrown at it, blasts and bumps, up to its wreck.
import { bodyCircles, CAR } from './car.js';
import { bumpCars } from './contacts.js';
import { blockHit, isSheltered, isWrecked, isReeledInBy, knockFighter, wreckFighter } from './fighter.js';
import { bumpDamage, loseHealth } from './health.js';
import { ITEMS } from './items.js';

const BLAST_EDGE = 0.45; // share of the knock and the damage left at the edge of a blast
const BLAST_CORE = 2; // metres from the car's middle within which a blast does its full damage: a direct hit
const OWN_SHARE = 0.5; // of the damage, from your own blast

/** from: the spot the harm came from, for the arrow on the screen. */
function harm(world, fighter, amount, by, from) {
  const lost = loseHealth(fighter, amount);
  if (lost <= 0) return;
  world.events.push({ type: 'hurt', fighter, by, amount: lost, from: { x: from.x, z: from.z } });
  if (fighter.health > 0) return;
  wreckFighter(fighter);
  const { x, y, z } = fighter.car;
  world.events.push({ type: 'wreck', fighter, by, x, y, z });
}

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

function burstDamage(item, distance) {
  const { damage, reach } = ITEMS[item];
  if (item !== 'barrel') return damage; // paint is paint, near or far
  const farness = Math.max(0, distance - BLAST_CORE) / (reach - BLAST_CORE);
  return damage * (1 - (1 - BLAST_EDGE) * farness);
}

/** Lands a thrown thing on a fighter unless something protects it. */
function hitFighter(world, thrown, fighter, damage, applyHit) {
  if (isWrecked(fighter)) return;
  if (blockHit(fighter)) {
    world.events.push({ type: 'block', fighter });
    return;
  }
  applyHit();
  world.events.push({ type: 'hit', item: thrown.item, fighter, by: thrown.owner });
  const isOwn = thrown.owner === fighter;
  harm(world, fighter, damage * (isOwn ? OWN_SHARE : 1), thrown.owner, isOwn ? thrown : thrown.owner.car);
}

export function isTouching(thrown, car) {
  const { radius } = ITEMS[thrown.item];
  if (thrown.y + radius < car.y || thrown.y - radius > car.y + CAR.height) return false;
  return bodyCircles(car).some((circle) => Math.hypot(circle.x - thrown.x, circle.z - thrown.z) < radius + CAR.radius);
}

/** A rolling thing runs into a car. */
export function strike(world, thrown, target) {
  hitFighter(world, thrown, target, ITEMS[thrown.item].damage, () => strikeCar[thrown.item](thrown, target));
}

/** A lobbed thing goes off where it is. */
export function burst(world, thrown) {
  const { item } = thrown;
  const { reach, radius } = ITEMS[item];
  world.events.push({ type: 'burst', item, x: thrown.x, y: thrown.y, z: thrown.z });
  for (const fighter of world.fighters) {
    const { car } = fighter;
    const x = car.x - thrown.x;
    const z = car.z - thrown.z;
    const flat = Math.hypot(x, z);
    const distance = Math.hypot(flat, car.y - (thrown.y - radius));
    if (distance > reach) continue;
    const direction = flat > 0.01 ? { x: x / flat, z: z / flat } : { x: 1, z: 0 };
    hitFighter(world, thrown, fighter, burstDamage(item, distance), () => burstOnCar[item](fighter, direction, 1 - distance / reach));
  }
}

/** How fast each car is driving at the other, in m/s, 0 if it is not. */
function effortsOf(one, other) {
  const x = other.x - one.x;
  const z = other.z - one.z;
  const distance = Math.hypot(x, z) || 1;
  const towards = (car) => (car.vx * x + car.vz * z) / distance;
  return [Math.max(0, towards(one)), Math.max(0, -towards(other))];
}

function bump(world, one, other) {
  const efforts = effortsOf(one.car, other.car); // before the bump changes the speeds
  const strength = bumpCars(one.car, other.car);
  if (strength <= 0) return;
  world.events.push({ type: 'bump', strength, fighters: [one, other] });
  if (isWrecked(one) || isWrecked(other)) return;
  const damage = bumpDamage(strength, efforts);
  [[one, other, damage[0]], [other, one, damage[1]]].forEach(([fighter, by, amount]) => {
    // a car you reel in with a magnet must not hurt you; a shield stays up in a bump
    if (amount > 0 && !isSheltered(fighter) && !isReeledInBy(by, fighter)) harm(world, fighter, amount, by, by.car);
  });
}

export function bumpAll(world) {
  world.fighters.forEach((one, i) => {
    for (const other of world.fighters.slice(i + 1)) bump(world, one, other);
  });
}
