// Headless check of the step-1 rules: a snake steered at the nearest food eats and grows, the body length
// follows the mass, the body points stay evenly spaced, and nothing leaves the arena. Run: npm run check-sim
import { DT, ARENA_RADIUS, FOOD_COUNT, createWorld, addSnake, steerTo, step, lengthOf } from '../src/sim.js';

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

// a snake that never steers runs into the wall and is held there (step 1; the wall kills from step 2)
const w2 = createWorld(3);
const s2 = addSnake(w2, { x: 0, y: 0, angle: 0.3 });
for (let i = 0; i < 20 / DT; i++) step(w2, DT);
check(Math.hypot(s2.x, s2.y) <= ARENA_RADIUS, 'a snake driving straight stays inside the wall');

process.exit(failed ? 1 : 0);
