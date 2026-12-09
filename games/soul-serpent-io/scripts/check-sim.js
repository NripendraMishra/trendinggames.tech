// Headless checks of the rules: growing, body spacing, the arena; deaths (body, wall, head to head, own body safe),
// food left by the dead, boost; and a 3-minute bots-only match. Run: npm run check-sim
import { DT, ARENA_RADIUS, FOOD_COUNT, createWorld, addSnake, steerTo, setBoost, step, lengthOf, revive, spawnPoint } from '../src/sim.js';
import { SKILLS, createBrain, thinkBot } from '../src/bots.js';

let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failed++;
};

const world = createWorld(7);
const snake = addSnake(world, { x: 0, y: 0, angle: 0 });
const startMass = snake.mass;
let maxGap = 0;
let maxOut = 0;
for (let i = 0; i < 60 / DT; i++) {
  let best = null;
  let bestD = Infinity;
  for (const f of world.food) {
    const d = (f.x - snake.x) ** 2 + (f.y - snake.y) ** 2;
    if (d < bestD) [best, bestD] = [f, d];
  }
  steerTo(snake, Math.atan2(best.y - snake.y, best.x - snake.x));
  step(world, DT);
  for (let j = 1; j < snake.points.length; j++) {
    const a = snake.points[j - 1];
    const b = snake.points[j];
    maxGap = Math.max(maxGap, Math.hypot(a.x - b.x, a.y - b.y));
  }
  maxOut = Math.max(maxOut, Math.hypot(snake.x, snake.y) - ARENA_RADIUS);
}
const bodyLength = (snake.points.length - 1) * 8;
console.log(`mass ${startMass} → ${snake.mass} in 60 s, ${snake.points.length} points`);
check(snake.mass > startMass + 40, 'a food-chasing snake grows (more than 40 mass in 60 s)');
check(Math.abs(bodyLength - lengthOf(snake.mass)) <= 8, 'body length matches the mass');
check(maxGap <= 8.001, 'body points never more than one spacing apart');
check(maxOut <= 0, 'the head never leaves the arena');
check(world.food.length === FOOD_COUNT, 'eaten food is replaced');

// the wall kills
{
  const w = createWorld(3);
  const s = addSnake(w, { x: ARENA_RADIUS - 150, y: 0, angle: 0 });
  let died = null;
  for (let i = 0; i < 3 / DT && !died; i++) {
    step(w, DT);
    died = w.events.find((e) => e.type === 'death');
  }
  check(died && died.cause === 'wall' && !s.alive, 'driving into the wall kills');
}

// a head that runs into another snake's body dies; the body's owner gets the kill
{
  const w = createWorld(4);
  const wall = addSnake(w, { x: 0, y: 0, angle: Math.PI / 2, mass: 40 }); // body lies along y < 0 ... going down
  const runner = addSnake(w, { x: -200, y: -150, angle: 0, mass: 10 });
  steerTo(wall, Math.PI / 2);
  let died = null;
  for (let i = 0; i < 3 / DT && !died; i++) {
    steerTo(runner, 0);
    step(w, DT);
    died = w.events.find((e) => e.type === 'death');
  }
  check(died && died.snake === runner && died.cause === 'body' && wall.alive && wall.kills === 1, 'a head into another body dies, the other snake gets the kill');
}

// own body is safe: a snake turning in a tight circle forever never dies
{
  const w = createWorld(5);
  const s = addSnake(w, { x: 0, y: 0, angle: 0, mass: 200 });
  for (let i = 0; i < 20 / DT; i++) {
    steerTo(s, s.angle + 1.5);
    step(w, DT);
  }
  check(s.alive, 'a long snake circling through its own body stays alive');
}

// head to head: the shorter dies; the same length, both die
{
  const w = createWorld(6);
  const big = addSnake(w, { x: -60, y: 0, angle: 0, mass: 50 });
  const small = addSnake(w, { x: 60, y: 0, angle: Math.PI, mass: 20 });
  for (let i = 0; i < 1 / DT && big.alive && small.alive; i++) step(w, DT);
  check(big.alive && !small.alive, 'head to head: the shorter snake dies');
  const w2 = createWorld(6);
  w2.food.length = 0; // nothing to eat on the way, so both stay the same length
  const a = addSnake(w2, { x: -60, y: 0, angle: 0, mass: 30 });
  const b = addSnake(w2, { x: 60, y: 0, angle: Math.PI, mass: 30 });
  for (let i = 0; i < 1 / DT && (a.alive || b.alive); i++) step(w2, DT);
  check(!a.alive && !b.alive, 'head to head, same length: both die');
}

// a dead snake leaves food worth 75% of its mass
{
  const w = createWorld(8);
  const s = addSnake(w, { x: ARENA_RADIUS - 400, y: 0, angle: 0, mass: 120 });
  const before = w.food.reduce((t, f) => t + f.value, 0);
  let mass = 0;
  for (let i = 0; i < 3 / DT && s.alive; i++) {
    mass = s.mass;
    step(w, DT);
  }
  const added = w.food.reduce((t, f) => t + f.value, 0) - before;
  check(Math.abs(added - mass * 0.75) < 6, `a dead snake leaves ~75% of its mass as food (${added.toFixed(1)} of ${mass.toFixed(1)})`);
}

// boost: faster, costs mass, leaves crumbs, stops at the minimum mass
{
  const w = createWorld(9);
  w.food.length = 0; // nothing to eat on the way
  const a = addSnake(w, { x: -1000, y: -100, angle: 0, mass: 40 });
  const b = addSnake(w, { x: -1000, y: 100, angle: 0, mass: 40 });
  setBoost(a, true);
  for (let i = 0; i < 1 / DT; i++) step(w, DT);
  check(a.x - b.x > 150, `boost is faster (${(a.x - b.x).toFixed(0)} px ahead after 1 s)`);
  check(a.mass < 36 && a.mass > 34, `boost costs about 5 mass a second (${a.mass.toFixed(1)})`);
  check(w.food.length >= 2, 'boost leaves crumbs behind');
  for (let i = 0; i < 10 / DT; i++) step(w, DT);
  check(a.mass > 11 && a.mass <= 12.1, `boost stops at the minimum mass (${a.mass.toFixed(1)})`);
}

// a 3-minute match of 12 bots: no errors, bots eat and fight, they do not just crash into walls
{
  const w = createWorld(11);
  const brains = new Map();
  const skills = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2];
  for (let i = 0; i < 12; i++) {
    const s = addSnake(w, { ...spawnPoint(w), mass: 10 + Math.floor(w.random() * 60), look: i });
    brains.set(s, createBrain(SKILLS[skills[i]], w.random));
  }
  const deaths = { wall: 0, body: 0, head: 0 };
  const bySkill = [0, 0, 0];
  const down = new Map();
  let maxMass = 0;
  const t0 = performance.now();
  for (let i = 0; i < 180 / DT; i++) {
    for (const [s, br] of brains) if (s.alive) thinkBot(w, s, br, DT);
    step(w, DT);
    for (const e of w.events) {
      deaths[e.cause]++;
      bySkill[skills[e.snake.id]]++;
      down.set(e.snake, w.time);
    }
    for (const [s, t] of down) if (w.time - t > 2.5) (revive(s, spawnPoint(w)), down.delete(s));
    for (const s of w.snakes) maxMass = Math.max(maxMass, s.mass);
  }
  const ms = (performance.now() - t0) / (180 / DT);
  const total = deaths.wall + deaths.body + deaths.head;
  console.log(`bots match: deaths ${JSON.stringify(deaths)}, by skill easy/normal/hard ${bySkill.join('/')}, biggest ${maxMass.toFixed(0)}, ${ms.toFixed(2)} ms per step, ${w.food.length} food`);
  // about one death every 2-3 s among 12 bots: busy, like an .io arena; balance is tuned again in step 3
  check(total >= 6 && total <= 100, 'bots kill each other, but each bot lives about 20 s or more on average');
  check(deaths.wall <= total * 0.25, 'few deaths are into the wall (bots see it)');
  check(bySkill[0] / 4 >= bySkill[2] / 4, 'easy bots die at least as often as hard ones');
  check(maxMass > 150, 'some bot grows big');
  check(ms < 2, 'one step of a full match takes under 2 ms');
}

process.exit(failed ? 1 : 0);
