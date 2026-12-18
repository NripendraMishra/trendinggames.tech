// The animals of the hillside: where they wait, when they come at the car, and what a hit does. Plain logic, no
// Three.js or DOM. They live in the road's own measures: s metres along, offset to the right, h metres above the road.
// The course's list, in order: { kind, at, side (-1 left, 1 right: where it waits), margin }.
//   kakar - a small deer on top of the cut rock: it leaps down, across the road just in front of the car, and over the edge
//           margin: metres it clears the bonnet by at a steady speed. A small one: only braking saves it
//   boulder - rolls down the hillside and across in the same way, slower and far heavier
//   dogs  - three wild dogs at the roadside, their eyes lit from afar. The first goes for the windscreen, the others
//           tear past and run after the car for a while
//   bats  - a flock into the windscreen: noise and dirt, no damage
//   swarm - the same, but all the bats of a tunnel
//           waits (these two): seconds after the car has come to 'at'

export const ANIMALS = {
  kakar: { speed: 8.5, beyond: 3.2, lands: 5.5, width: 0.35, damage: 6, slowdown: 4, margin: 3 },
  boulder: { speed: 6.5, beyond: 3.2, lands: 5.5, width: 0.7, damage: 14, slowdown: 5, margin: 5 },
  dogs: {
    spacing: 2.8, beyond: 0.7, seenFrom: 30, width: 0.3, damage: 6, slowdown: 4,
    aims: [0, 1.9, 2.1], // metres from the car's middle that each one heads for, towards their own side: the other side stays free
    comes: 6, sidestep: 4.5, // m/s, along the road and across it
    commits: 11, // metres from the bonnet: from there on they run straight, and a quick swerve dodges them
    leapsAt: 5.5, leapHeight: 0.75, // metres
    follows: 11.5, followsFor: 5, // m/s, seconds
  },
  bats: { hitAt: 0.75, lasts: 2.4 }, // seconds
  swarm: { hitAt: 0.6, lasts: 2.8 },
};
/** Those that only fly at the glass: they have no place on the road and do no damage. */
export const isFlock = (kind) => 'hitAt' in ANIMALS[kind];
const CAR = { front: 2.1, back: 1.9, halfWidth: 0.85 }; // metres, as in collisions.js
const BEHIND_START = 12; // metres: those nearer than this to where a try starts have already been
const FALL = 9.8;
const THROWN = { up: 3.2, share: 0.75, drag: 7, spin: 9 }; // m/s, share of the car's speed, m/s², rad/s

/** Returns { list, step(dt, car), goTo(s) }. list: what the pictures need of each animal. step answers what happened: [{ name, kind }]. */
export function createAnimals(road, ground, course = []) {
  const list = course.flatMap((visit) => (visit.kind === 'dogs' ? ANIMALS.dogs.aims.map((aim, i) => ({ ...visit, aim: aim * visit.side, index: i })) : { ...visit, index: 0 }));

  function goTo(s) {
    for (const animal of list) {
      const isPast = animal.at < s + BEHIND_START;
      // state: 'waiting', 'coming', 'following', 'thrown' or 'gone'. way: radians from the road's heading, + = left
      Object.assign(animal, { state: isPast ? 'gone' : 'waiting', age: 0, s: animal.at, offset: 0, h: 0, way: 0, spin: 0, up: 0, speed: 0, target: 0 });
      if (isFlock(animal.kind)) continue;
      const { beyond, spacing = 0 } = ANIMALS[animal.kind];
      animal.s += animal.index * spacing;
      animal.offset = animal.side * (road.halfWidthAt(animal.s) + beyond);
      animal.h = ground.at(animal.s, animal.side, beyond).y - road.at(animal.s, animal.offset).y;
      animal.from = { offset: animal.offset, h: animal.h };
      animal.way = animal.side * (Math.PI / 2); // facing the road
    }
  }

  function step(dt, car) {
    const events = [];
    for (const animal of list) {
      animal.age += dt;
      if (animal.state === 'gone') continue;
      if (animal.state === 'thrown') fly(animal, dt);
      else ({ kakar: stepLeaper, boulder: stepLeaper, dogs: stepDog, bats: stepFlock, swarm: stepFlock })[animal.kind](animal, dt, car, events);
    }
    return events;
  }

  function stepLeaper(animal, dt, car, events) {
    const { speed, lands, margin } = ANIMALS[animal.kind];
    const way = -animal.side;
    if (animal.state === 'waiting') {
      const toCross = Math.abs(car.offset - animal.offset) / speed;
      const arrives = (animal.s - car.s - CAR.front - (animal.margin ?? margin)) / Math.max(car.speed, 4);
      if (arrives > toCross) return;
      become(animal, 'coming');
      events.push({ name: 'leaps', kind: animal.kind });
    }
    animal.offset += way * speed * dt;
    const far = road.halfWidthAt(animal.s);
    const along = Math.abs(animal.offset - animal.from.offset);
    const beyond = way * animal.offset - far;
    if (along < lands) animal.h = animal.from.h * (1 - (along / lands) ** 2) + 1.4 * (along / lands) * (1 - along / lands);
    else animal.h = beyond > -1 ? 1.3 * Math.sin(Math.min(1, (beyond + 1) / 3) * Math.PI) - Math.max(0, beyond - 2) ** 2 * 0.35 : 0; // over the edge
    if (beyond > 7) return become(animal, 'gone');
    if (isTouching(animal, car)) hit(animal, car, events);
  }

  function stepDog(animal, dt, car, events) {
    const { seenFrom, comes, sidestep, commits, leapsAt, leapHeight, follows, followsFor } = ANIMALS.dogs;
    if (animal.state === 'waiting') {
      if (car.s < animal.at - seenFrom) return;
      become(animal, 'coming');
      if (animal.index === 0) events.push({ name: 'attack', kind: 'dogs' });
    }
    const ahead = animal.s - car.s - CAR.front;
    if (animal.state === 'following' || ahead > commits) animal.target = car.offset + animal.aim;
    const { target } = animal;
    const sideways = Math.max(-sidestep, Math.min(sidestep, (target - animal.offset) * 5));
    animal.offset += sideways * dt;
    if (animal.state === 'coming') {
      animal.s -= comes * dt;
      animal.way = Math.atan2(-sideways, -comes);
      animal.h = animal.from.h * Math.max(0, 1 - animal.age / 0.3) + (animal.index === 0 && ahead < leapsAt ? leapHeight * Math.min(1, (leapsAt - ahead) / leapsAt) : 0);
      if (isTouching(animal, car)) return hit(animal, car, events);
      if (animal.s < car.s - CAR.back - 1) become(animal, 'following');
      return;
    }
    animal.h = 0;
    animal.way *= Math.max(0, 1 - dt * 8); // turns round after the car
    animal.s = Math.min(animal.s + follows * dt, car.s - CAR.back - 1.2 - animal.index);
    if (animal.age > followsFor) become(animal, 'gone');
  }

  function stepFlock(animal, dt, car, events) {
    const { kind, waits = 0 } = animal;
    const { hitAt, lasts } = ANIMALS[kind];
    if (animal.state === 'waiting') {
      if (car.s < animal.at) animal.age = 0;
      if (car.s < animal.at || animal.age < waits) return;
      become(animal, 'coming');
      events.push({ name: 'attack', kind });
    } else if (animal.age >= hitAt && animal.age - dt < hitAt) events.push({ name: 'hit', kind });
    if (animal.age <= lasts) return;
    become(animal, 'gone');
    events.push({ name: 'leaves', kind });
  }

  const isTouching = ({ kind, s, offset, h }, car) =>
    h < 1.35 && Math.abs(offset - car.offset) < CAR.halfWidth + ANIMALS[kind].width && s < car.s + CAR.front + 0.35 && s > car.s - CAR.back;

  function hit(animal, car, events) {
    const { damage, slowdown } = ANIMALS[animal.kind];
    const speed = Math.max(0, car.speed);
    car.damage = Math.min(100, car.damage + damage);
    car.speed = Math.min(car.speed, Math.max(2, speed - slowdown));
    become(animal, 'thrown');
    Object.assign(animal, { speed: speed * THROWN.share + 3, up: THROWN.up, aside: Math.sign(animal.offset - car.offset || 1) * 1.6 });
    events.push({ name: 'hit', kind: animal.kind });
  }

  function fly(animal, dt) {
    animal.s += animal.speed * dt;
    animal.offset += animal.aside * dt;
    animal.up -= FALL * dt;
    animal.h += animal.up * dt;
    if (animal.h > 0) animal.spin += THROWN.spin * dt;
    else {
      Object.assign(animal, { h: 0, up: 0 });
      animal.speed = Math.max(0, animal.speed - THROWN.drag * dt);
      animal.aside *= Math.max(0, 1 - 4 * dt);
      animal.spin += (Math.PI / 2 + Math.round((animal.spin - Math.PI / 2) / (2 * Math.PI)) * 2 * Math.PI - animal.spin) * Math.min(1, dt * 12); // lies on its side
    }
  }

  const become = (animal, state) => Object.assign(animal, { state, age: 0 });

  goTo(0);
  return { list, step, goTo };
}
