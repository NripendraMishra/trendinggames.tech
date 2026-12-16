// npm run check-damage: proves health without a browser: what each hit costs, healing, shields, wrecks and new cars.
import { createArena } from '../src/arena.js';
import { createWorld, stepWorld } from '../src/world.js';
import { WRECK } from '../src/fighter.js';
import { FULL_HEALTH } from '../src/health.js';
import { ITEMS } from '../src/items.js';
import { launch } from '../src/flight.js';
import { report, finish } from './report.js';

const DT = 1 / 60;
const IDLE = { throttle: 0, steer: 0, isDrifting: false };
const arena = createArena();
const near = (value, wanted, slack = 0.5) => Math.abs(value - wanted) <= slack;
const lostBy = (fighter) => FULL_HEALTH - fighter.health;

/** Two cars in the open middle, a gap apart, with no boxes about. */
function createDuel({ gap = 12, items = [null, null] } = {}) {
  const world = createWorld(arena, [{ x: 0, z: -gap / 2, yaw: 0 }, { x: 0, z: gap / 2, yaw: Math.PI / 2 }]);
  world.fighters[0].items = items;
  world.boxes = [];
  return world;
}

function run(world, seconds, controlsAt = () => IDLE, onStep = () => {}) {
  for (let step = 0; step < Math.round(seconds / DT); step++) {
    stepWorld(world, [controlsAt(step)], DT);
    onStep(world.events);
  }
}

const useOnce = (aim) => (step) => ({ ...IDLE, isUsing: step === 0, aim });

function checkThrownDamage() {
  for (const item of ['tyre', 'boom', 'sky', 'flip', 'paint', 'magnet']) {
    const world = createDuel({ gap: 16, items: [item, null] });
    const [thrower, target] = world.fighters;
    run(world, 3, useOnce({ x: 0, z: 8 }));
    const bump = item === 'magnet' ? 15 : 0; // the reeled-in car also runs into its thrower
    const lost = lostBy(target);
    const isRight = lost >= ITEMS[item].damage - 0.5 && lost <= ITEMS[item].damage + bump + 0.5;
    report(`a ${item} costs its target health`, isRight && lostBy(thrower) === 0, `${lost.toFixed(0)} of 100, thrower ${lostBy(thrower)}`);
  }

  const edge = createDuel({ gap: 12 });
  edge.thrown.push({ ...launch('boom', { x: 0, y: 0, z: 0 }, { x: 0, z: 9 }), owner: edge.fighters[0], isDone: true });
  edge.fighters[1].car.z = 4.5; // beside the blast
  run(edge, DT);
  const lost = lostBy(edge.fighters[1]);
  report('a far blast costs less', lost > 15 && lost < 35, `${lost.toFixed(0)}`);

  const own = createWorld(arena, [{ x: 25, z: 22, yaw: Math.PI }]); // right in front of a container
  own.boxes = [];
  own.fighters[0].items = ['boom', null];
  run(own, 1, useOnce({ x: 25, z: 9 }));
  const ownLost = lostBy(own.fighters[0]);
  report('your own blast costs half', ownLost > 5 && ownLost <= 20, `${ownLost.toFixed(0)}`);
}

function checkBumps() {
  const ram = createDuel({ gap: 34 });
  run(ram, 2.5, () => ({ ...IDLE, throttle: 1 }));
  const [rammer, rammed] = ram.fighters.map(lostBy);
  report('ramming costs the rammer less', rammed > 8 && rammed <= 15 && rammer < rammed * 0.6, `rammed ${rammed.toFixed(0)}, rammer ${rammer.toFixed(0)}`);

  const shielded = createDuel({ gap: 34 });
  shielded.fighters[1].shieldTime = 9;
  run(shielded, 2.5, () => ({ ...IDLE, throttle: 1 }));
  report('a shield stops a bump and stays up', lostBy(shielded.fighters[1]) === 0 && shielded.fighters[1].shieldTime > 0, 'no harm');

  const wall = createWorld(arena, [{ x: 6.5, z: 47, yaw: 0 }]);
  run(wall, 4, () => ({ ...IDLE, throttle: 1 }));
  report('a wall costs nothing', lostBy(wall.fighters[0]) === 0, 'full health');
}

function checkHealing() {
  const world = createDuel({ items: ['repair', null] });
  const [fighter] = world.fighters;
  fighter.health = 30;
  run(world, ITEMS.repair.healTime / 2, useOnce());
  const half = fighter.health;
  run(world, ITEMS.repair.healTime);
  report('a repair kit heals over time', near(half, 55, 1.5) && near(fighter.health, 80), `30 → ${half.toFixed(0)} → ${fighter.health.toFixed(0)}`);

  const stopped = createDuel({ items: ['repair', null] });
  const [hurt, enemy] = stopped.fighters;
  hurt.health = 60;
  enemy.items = ['tyre', null];
  for (let step = 0; step < 240; step++) {
    stepWorld(stopped, [{ ...IDLE, isUsing: step === 0 }, { ...IDLE, isUsing: step === 45, aim: { x: 0, z: -6 } }], DT);
  }
  report('a hit breaks off the healing', hurt.healLeft === 0 && hurt.health < 70, `60 → ${hurt.health.toFixed(0)}, not 85`);

  const full = createDuel({ items: ['repair', null] });
  run(full, 0.1, useOnce());
  report('a kit is not wasted at full health', full.fighters[0].items[0] === 'repair', 'kept');
}

function checkWreck() {
  const world = createDuel({ gap: 16, items: ['tyre', 'tyre'] });
  const [winner, loser] = world.fighters;
  loser.health = 20;
  loser.items = ['shield', 'nitro'];
  const seen = [];
  let wait = 0;
  run(world, 1, useOnce({ x: 0, z: 8 }), (events) => seen.push(...events));
  const wreck = seen.find(({ type }) => type === 'wreck');
  report('no health left wrecks the car', wreck?.fighter === loser && wreck.by === winner && loser.items.every((item) => !item), 'credited to the thrower');
  const healthInWreck = loser.health;
  winner.items = ['tyre', null];
  run(world, 4, useOnce({ x: loser.car.x, z: loser.car.z }), (events) => {
    seen.push(...events);
    if (loser.wreckTime > 0) wait += DT;
  });
  const wrecks = seen.filter(({ type }) => type === 'wreck').length;
  report('a wreck is hit no more', wrecks === 1 && healthInWreck === 0, `${wrecks} wreck`);
  const gap = Math.hypot(loser.car.x - winner.car.x, loser.car.z - winner.car.z);
  report('a new car comes back far away', loser.health === FULL_HEALTH && gap > 40, `${gap.toFixed(0)} m off, after ${WRECK.time} s`);

  const safe = createDuel({ gap: 16, items: ['tyre', null] });
  safe.fighters[1].safeTime = WRECK.safeTime;
  run(safe, 1, useOnce({ x: 0, z: 8 }));
  report('a new car is safe at first', lostBy(safe.fighters[1]) === 0, `${WRECK.safeTime} s`);
}

checkThrownDamage();
checkBumps();
checkHealing();
checkWreck();
finish();
