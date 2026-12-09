// The bot snakes' brains, with no DOM. For a fan of headings a bot traces the curved path it would really drive
// (turning at its own turn rate) a little way ahead, and sees how far each stays clear of bodies, bigger heads and
// the wall. Of the clear ones it takes the one closest to its goal: food, or (when it is bigger and bold) a spot just
// in front of a smaller snake's head, with boost, to cut it off. With no clear path it takes the one clear longest.
import { radiusOf, turnRadiusOf, turnRateOf, speedOf, steerTo, setBoost, bodyNear } from './sim.js';

/** Three kinds of bot, mixed in every match: slow to react and timid → quick and bold. */
export const SKILLS = [
  { name: 'easy', react: 0.3, look: 120, bold: 0, miss: 0.25 },
  { name: 'normal', react: 0.16, look: 170, bold: 0.12, miss: 0.08 },
  { name: 'hard', react: 0.08, look: 230, bold: 0.35, miss: 0 },
];

const FAN = [0, -0.35, 0.35, -0.75, 0.75, -1.2, 1.2, -1.7, 1.7, -2.4, 2.4]; // heading offsets tried, best first
const FOOD_RANGE = 420; // world px a bot looks for food in
const HUNT_RANGE = 320; // world px a bold bot looks for smaller heads in
const CUT_AHEAD = 90; // world px in front of the prey's head that a hunter aims for
const PROBE_STEP = 0.05; // seconds of driving between two checks along a traced path
const PREY_SIZE = 1.6; // a hunter goes only after snakes this many times smaller than itself

export function createBrain(skill, random) {
  return { skill, wait: random() * skill.react, goal: null, hunting: null };
}

/** Thinks (every skill.react seconds) and steers the bot. */
export function thinkBot(world, snake, brain, dt) {
  brain.wait -= dt;
  if (brain.wait > 0) return;
  const { skill } = brain;
  brain.wait = skill.react * (0.7 + world.random() * 0.6);

  brain.hunting = skill.bold > 0 ? prey(world, snake, skill) : null;
  const goal = brain.hunting ? cutPoint(brain.hunting) : food(world, snake) ?? wander(snake);
  brain.goal = goal;
  const goalAngle = Math.atan2(goal.y - snake.y, goal.x - snake.x);

  // an easy bot sometimes does not look before it turns
  const careless = world.random() < skill.miss;
  // a big or boosting snake needs room to turn, so it looks further
  const look = Math.max(skill.look, turnRadiusOf(snake) * 1.6);
  let best = null;
  let bestScore = -Infinity;
  for (const offset of FAN) {
    const angle = snake.angle + offset;
    const room = careless ? 1 : clearance(world, snake, angle, look);
    // a fully clear path always beats a blocked one; among blocked ones, the one clear longest
    const score = (room === 1 ? 1000 : room * 900) - Math.abs(wrap(goalAngle - angle));
    if (score > bestScore) [best, bestScore] = [angle, score];
  }
  steerTo(snake, best);
  setBoost(snake, !!brain.hunting && bestScore > 990 && snake.mass > 30);
}

/**
 * How far (0 to 1 of look) the path the snake would drive, turning towards this heading at its own turn rate,
 * stays free of bodies, bigger heads and the wall. 1 = clear all the way.
 */
function clearance(world, snake, angle, look) {
  const r = radiusOf(snake.mass);
  const speed = speedOf(snake);
  const turn = turnRateOf(snake) * PROBE_STEP;
  const steps = Math.max(3, Math.ceil(look / (speed * PROBE_STEP)));
  let { x, y, angle: a } = snake;
  for (let i = 1; i <= steps; i++) {
    a += Math.max(-turn, Math.min(turn, wrap(angle - a)));
    x += Math.cos(a) * speed * PROBE_STEP;
    y += Math.sin(a) * speed * PROBE_STEP;
    if (Math.hypot(x, y) > world.radius - r * 2 || bodyNear(world, snake, x, y, r * 1.6)) return (i - 1) / steps;
  }
  return 1;
}

/** The best food within range: most value for the distance. */
function food(world, snake) {
  let best = null;
  let bestScore = 0;
  for (const f of world.food) {
    if (!f) continue;
    const d = Math.hypot(f.x - snake.x, f.y - snake.y);
    if (d > FOOD_RANGE) continue;
    // food behind the head costs a turn, so it counts for less
    const ahead = Math.cos(Math.atan2(f.y - snake.y, f.x - snake.x) - snake.angle);
    const score = (f.value / (d + 40)) * (1.4 + ahead);
    if (score > bestScore) [best, bestScore] = [f, score];
  }
  return best;
}

/** A smaller living snake whose head is close: worth cutting off (only some of the time, by how bold the bot is). */
function prey(world, snake, skill) {
  if (world.random() > skill.bold) return null;
  let best = null;
  let bestD = HUNT_RANGE;
  for (const s of world.snakes) {
    if (s === snake || !s.alive || s.mass * PREY_SIZE > snake.mass) continue;
    const d = Math.hypot(s.x - snake.x, s.y - snake.y);
    if (d < bestD) [best, bestD] = [s, d];
  }
  return best;
}

const cutPoint = (prey) => ({ x: prey.x + Math.cos(prey.angle) * CUT_AHEAD, y: prey.y + Math.sin(prey.angle) * CUT_AHEAD });
/** Nothing to eat in range: drift towards the middle of the arena, where the food is thicker on average. */
const wander = (snake) => ({ x: snake.x * 0.5 + Math.cos(snake.angle) * 200, y: snake.y * 0.5 + Math.sin(snake.angle) * 200 });
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
