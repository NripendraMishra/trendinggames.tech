// The game rules, with no DOM: the arena, snakes moving and growing, food. Runs the same in the browser and in
// headless checks (scripts/check-sim.js). Units are world pixels and seconds; the sim steps at a fixed DT.

export const DT = 1 / 60;
export const ARENA_RADIUS = 2200;
export const FOOD_COUNT = 650;

const SPEED = 230; // world px per second
const TURN_RATE = 4.4; // radians per second for a small snake
const TURN_SLOWDOWN = 0.0025; // big snakes turn more slowly: rate / (1 + mass * this)
const SPACING = 8; // distance between body points
const START_MASS = 10;
const START_LENGTH = 90; // world px at START_MASS 0
const LENGTH_PER_MASS = 6; // world px of body per unit of mass
const EAT_REACH = 6; // food this close to the head's edge is eaten
// Food near the head drifts into the mouth. Without it a snake circles a crumb it cannot turn tight enough to
// reach (turn radius = SPEED / TURN_RATE, about 52 px, is wider than the head's reach).
const MAGNET_REACH = 60; // world px beyond the head's edge
const MAGNET_SPEED = 260; // world px per second

/** A small seeded random generator, so a headless check can replay the same match. */
export function createRandom(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Body length in world px for a snake of this mass. */
export const lengthOf = (mass) => START_LENGTH + mass * LENGTH_PER_MASS;
/** Body radius in world px: grows slowly with mass. */
export const radiusOf = (mass) => 9 + Math.sqrt(mass) * 0.9;

export function createWorld(seed = 1) {
  const world = { random: createRandom(seed), time: 0, snakes: [], food: [] };
  for (let i = 0; i < FOOD_COUNT; i++) world.food.push(newFood(world));
  return world;
}

/** Adds a snake with its head at (x, y), facing angle; returns it. */
export function addSnake(world, { x = 0, y = 0, angle = 0, mass = START_MASS, look = 0 } = {}) {
  const snake = { id: world.snakes.length, x, y, angle, want: angle, mass, look, alive: true, points: [] };
  const count = pointCountOf(mass);
  for (let i = 0; i < count; i++) snake.points.push({ x: x - Math.cos(angle) * SPACING * i, y: y - Math.sin(angle) * SPACING * i });
  world.snakes.push(snake);
  return snake;
}

/** Points the snake wants to head towards (it turns there at its own turn rate). */
export function steerTo(snake, angle) {
  snake.want = angle;
}

export function step(world, dt = DT) {
  world.time += dt;
  for (const snake of world.snakes) if (snake.alive) move(snake, dt);
  for (const snake of world.snakes) if (snake.alive) eat(world, snake, dt);
}

function move(snake, dt) {
  const rate = TURN_RATE / (1 + snake.mass * TURN_SLOWDOWN);
  const turn = wrapAngle(snake.want - snake.angle);
  snake.angle = wrapAngle(snake.angle + Math.max(-rate * dt, Math.min(rate * dt, turn)));
  snake.x += Math.cos(snake.angle) * SPEED * dt;
  snake.y += Math.sin(snake.angle) * SPEED * dt;
  // step 1 only: the wall holds the snake in; from step 2 the wall kills
  const d = Math.hypot(snake.x, snake.y);
  const max = ARENA_RADIUS - radiusOf(snake.mass);
  if (d > max) {
    snake.x *= max / d;
    snake.y *= max / d;
  }
  follow(snake);
}

/** Each body point keeps SPACING behind the one in front (a chain), and the chain is as long as the mass says. */
function follow(snake) {
  const pts = snake.points;
  pts[0].x = snake.x;
  pts[0].y = snake.y;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d > SPACING) {
      b.x = a.x + (dx / d) * SPACING;
      b.y = a.y + (dy / d) * SPACING;
    }
  }
  const want = pointCountOf(snake.mass);
  while (pts.length < want) pts.push({ ...pts[pts.length - 1] });
  if (pts.length > want) pts.length = want;
}

function eat(world, snake, dt) {
  const head = radiusOf(snake.mass);
  const magnet = head + MAGNET_REACH;
  for (let i = 0; i < world.food.length; i++) {
    const f = world.food[i];
    const dx = snake.x - f.x;
    const dy = snake.y - f.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > magnet * magnet) continue;
    const d = Math.sqrt(d2);
    if (d < head + EAT_REACH + f.r) {
      snake.mass += f.value;
      world.food[i] = newFood(world);
      continue;
    }
    const pull = Math.min(d, MAGNET_SPEED * dt);
    f.x += (dx / d) * pull;
    f.y += (dy / d) * pull;
  }
}

function newFood(world) {
  const rnd = world.random;
  const a = rnd() * Math.PI * 2;
  const d = Math.sqrt(rnd()) * (ARENA_RADIUS - 40); // sqrt: even spread over the disc
  const value = rnd() < 0.85 ? 1 : 3;
  return { x: Math.cos(a) * d, y: Math.sin(a) * d, value, r: value === 1 ? 5 : 8, hue: Math.floor(rnd() * 6), phase: rnd() * Math.PI * 2 };
}

const pointCountOf = (mass) => Math.max(2, Math.ceil(lengthOf(mass) / SPACING));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
