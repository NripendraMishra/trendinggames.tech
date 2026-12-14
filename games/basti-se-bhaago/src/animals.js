// The village's animals: goats and dogs in the basti, buffaloes in the khet, stray dogs in the shamshaan.
// Plain logic, no Three.js or DOM (the game and the Node checks use it).
// They rest by the road. At night the headlights set them off (a beam in their eyes from close by); by day the
// car itself does, coming near. Set off, they run after the car, and one that reaches it knocks it: damage and
// lost speed, so the chudail gains. At night, switching the lights off makes them lose the car after a while.
// At night an animal that hits the car is run over: it stays dead on the road (the view draws it in its blood).
import { seededRandom } from './random.js';
import { poseAt, roadWidthAt } from './course.js';
import { createDetours, isInDetour } from './detours.js';

// speed: m/s running. radius: metres, seen from above. damage and slowdown (m/s): what a knock does to the car.
export const ANIMAL_KINDS = {
  goat: { speed: 7, radius: 0.5, damage: 2, slowdown: 3 }, // damage halved with the car's (car.js)
  dog: { speed: 11, radius: 0.4, damage: 1, slowdown: 2 },
  buffalo: { speed: 7.5, radius: 1.1, damage: 6, slowdown: 6 },
};

// which animals each level has, and about how far apart they rest along the road
const HERDS = {
  basti: { kinds: ['goat', 'goat', 'dog'], spacing: 45 },
  khet: { kinds: ['buffalo'], spacing: 70 },
  shamshaan: { kinds: ['dog'], spacing: 55 },
};

const WAKE = {
  beamReach: 25, // metres: how far the headlights set an animal off
  beamHalfAngle: 0.35, // radians either side of straight ahead: the beam's spread
  nearReach: 10, // metres: by day, the car this close sets an animal off
  startle: 0.8, // seconds an animal set off stands, startled, before it runs: a moment to get past one ahead
};
const LOSE_IN_DARK = 3; // seconds after the lights go off before a chasing animal loses the car
const GIVE_UP_DISTANCE = 45; // metres: an animal this far behind gives up
const REST_AGAIN = 8; // seconds an animal stays calm after giving up or knocking the car
const WALK_HOME_SPEED = 1.5;
const CAR_RADIUS = 0.85; // as in collisions.js
const CAR_FRONT = 1.7; // metres ahead of the driver's eye: the front of the car

/**
 * Returns the animals: [{ kind, x, z, heading, home: { x, z }, state, ... }].
 * state: 'resting' -> 'startled' (set off) -> 'chasing' -> 'calming' (walking home) -> 'resting';
 * at night a knock ends in 'dead' instead of 'calming'.
 */
export function createAnimals(course) {
  const { detours } = createDetours(course);
  const random = seededRandom(401);
  const animals = [];
  course.levels.forEach((level, levelIndex) => {
    const herd = HERDS[level.id];
    if (!herd) return;
    const from = course.levelStarts[levelIndex];
    const to = course.levelStarts[levelIndex + 1] ?? course.length;
    for (let s = from + 40 + herd.spacing * random(); s < to - 10; s += herd.spacing * (0.7 + 0.6 * random())) {
      if (isInDetour(detours, s)) continue; // the galis have walls right at the road
      const side = random() < 0.5 ? 1 : -1;
      const pose = poseAt(course, s, side * (roadWidthAt(course, s) / 2 + 1 + 3 * random()));
      const kind = herd.kinds[Math.floor(random() * herd.kinds.length)];
      animals.push({
        kind,
        x: pose.x,
        z: pose.z,
        heading: random() * Math.PI * 2,
        home: { x: pose.x, z: pose.z },
        state: 'resting',
        startleTime: 0, // seconds left standing startled
        darkTime: 0, // seconds chasing with the car's lights off
        calmTime: 0, // seconds left before it can be set off again
      });
    }
  });
  return animals;
}

/**
 * One step for every animal. senses: { isLightOn, isDay }. Returns the knocks this step: [{ damage, slowdown }]
 * (an animal that touches the car knocks it once and then calms down).
 */
export function stepAnimals(animals, car, dt, senses) {
  const knocks = [];
  const front = { x: car.x - Math.sin(car.heading) * CAR_FRONT, z: car.z - Math.cos(car.heading) * CAR_FRONT };
  for (const animal of animals) {
    if (animal.state === 'dead') continue;
    const kind = ANIMAL_KINDS[animal.kind];
    animal.calmTime = Math.max(0, animal.calmTime - dt);
    if (animal.state === 'resting' && animal.calmTime === 0 && isSetOff(animal, car, senses)) {
      animal.state = 'startled';
      animal.startleTime = WAKE.startle;
    }
    if (animal.state === 'startled') {
      animal.startleTime -= dt;
      if (animal.startleTime <= 0) {
        animal.state = 'chasing';
        animal.darkTime = 0;
      }
    }
    if (animal.state === 'chasing') {
      animal.darkTime = senses.isDay || senses.isLightOn ? 0 : animal.darkTime + dt;
      const isLost = animal.darkTime > LOSE_IN_DARK || distance(animal, car) > GIVE_UP_DISTANCE;
      if (isLost) calmDown(animal);
      else moveTowards(animal, front, kind.speed, dt);
    }
    // a chasing animal that reaches the car, or a resting one the car runs into in the dark
    if (animal.state !== 'calming' && isTouchingCar(animal, car, front, kind)) {
      knocks.push({ damage: kind.damage, slowdown: kind.slowdown });
      if (senses.isDay) calmDown(animal);
      else animal.state = 'dead';
    }
    if (animal.state === 'calming' && moveTowards(animal, animal.home, WALK_HOME_SPEED, dt)) animal.state = 'resting';
  }
  return knocks;
}

function isSetOff(animal, car, senses) {
  const dx = animal.x - car.x;
  const dz = animal.z - car.z;
  const away = Math.hypot(dx, dz);
  if (senses.isDay) return away < WAKE.nearReach;
  if (!senses.isLightOn || away > WAKE.beamReach) return false;
  // the angle between the car's forward (-sin, -cos of the heading) and the way to the animal
  const along = (-Math.sin(car.heading) * dx - Math.cos(car.heading) * dz) / away;
  return along > Math.cos(WAKE.beamHalfAngle);
}

function calmDown(animal) {
  animal.state = 'calming';
  animal.calmTime = REST_AGAIN;
}

// Returns true once it is there.
function moveTowards(animal, target, speed, dt) {
  const dx = target.x - animal.x;
  const dz = target.z - animal.z;
  const away = Math.hypot(dx, dz);
  if (away < 0.1) return true;
  const step = Math.min(away, speed * dt);
  animal.x += (dx / away) * step;
  animal.z += (dz / away) * step;
  animal.heading = Math.atan2(-dx, -dz); // the same heading as the car's: 0 = towards -z
  return false;
}

// the car seen as a line from its back (near the eye) to its front, CAR_RADIUS wide
function isTouchingCar(animal, car, front, kind) {
  const lineX = front.x - car.x;
  const lineZ = front.z - car.z;
  const t = Math.max(0, Math.min(1, ((animal.x - car.x) * lineX + (animal.z - car.z) * lineZ) / (lineX ** 2 + lineZ ** 2)));
  const nearestX = car.x + lineX * t;
  const nearestZ = car.z + lineZ * t;
  return Math.hypot(animal.x - nearestX, animal.z - nearestZ) < CAR_RADIUS + kind.radius;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
