// The game rules, with no DOM: the arena, snakes moving, growing, boosting and dying, food. Runs the same in the
// browser and in headless checks (scripts/check-sim.js). Units are world pixels and seconds; fixed step DT.
// Death: a head that touches ANOTHER snake's body, or the wall. A snake's own body is safe. Head to head: the
// shorter snake dies; the same length, both die. A dead snake turns into food along its body.

export const DT = 1 / 60;
export const ARENA_RADIUS = 2200;
export const FOOD_COUNT = 650;

const SPEED = 230; // world px per second
const TURN_RATE = 4.4; // radians per second for a small snake
const TURN_SLOWDOWN = 0.0012; // big snakes turn more slowly: rate / (1 + mass * this)
const SPACING = 8; // distance between body points
const START_MASS = 10;
const START_LENGTH = 90; // world px at START_MASS 0
const LENGTH_PER_MASS = 6; // world px of body per unit of mass
const EAT_REACH = 6; // food this close to the head's edge is eaten
// Food near the head drifts into the mouth. Without it a snake circles a crumb it cannot turn tight enough to
// reach (turn radius = SPEED / TURN_RATE, about 52 px, is wider than the head's reach).
const MAGNET_REACH = 60; // world px beyond the head's edge
const MAGNET_SPEED = 260; // world px per second
const BOOST_SPEED = 1.85; // times SPEED
const BOOST_COST = 5; // mass per second
export const BOOST_MIN_MASS = 12; // below this a snake cannot boost
const BOOST_DROP = 2; // mass lost per food crumb left behind (the rest is gone)
const DEATH_SHARE = 0.75; // share of a dead snake's mass left as food
const DROP_LIFE = 45; // seconds a dropped crumb lasts
const HIT_HEAD = 0.75; // head reach as a share of its radius, when it hits a body (a little forgiving)
const HIT_BODY = 0.85; // body reach as a share of its radius
const CELL = 64; // collision grid cell, world px
const HEAD_AHEAD = 0.3; // seconds: how far ahead bodyNear expects other heads to be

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
/** World px per second, now. */
export const speedOf = (snake) => SPEED * (snake.boosting ? BOOST_SPEED : 1);
/** Radians per second at full turn: big snakes turn more slowly. */
export const turnRateOf = (snake) => TURN_RATE / (1 + snake.mass * TURN_SLOWDOWN);
/** Turn radius in world px: how wide a circle the snake drives at full turn (wider when big or boosting). */
export const turnRadiusOf = (snake) => speedOf(snake) / turnRateOf(snake);
/** Body radius in world px: grows slowly with mass. */
export const radiusOf = (mass) => 9 + Math.sqrt(mass) * 0.9;

/** radius = the arena's size in world px; foodCount = how much food lies about (kept topped up). */
export function createWorld(seed = 1, { radius = ARENA_RADIUS, foodCount = FOOD_COUNT } = {}) {
  // events: what happened in the last step (eats, deaths), for the view, sound and the match; cleared every step
  const world = { random: createRandom(seed), radius, time: 0, snakes: [], food: [], events: [] };
  for (let i = 0; i < foodCount; i++) world.food.push(newFood(world));
  return world;
}

/** Adds a snake with its head at (x, y), facing angle; returns it. */
export function addSnake(world, { x = 0, y = 0, angle = 0, mass = START_MASS, look = 0 } = {}) {
  const snake = { id: world.snakes.length, look, alive: false, points: [], kills: 0 };
  world.snakes.push(snake);
  revive(snake, { x, y, angle, mass });
  return snake;
}

/** Brings a snake (back) to life at (x, y), small again. */
export function revive(snake, { x, y, angle = 0, mass = START_MASS }) {
  Object.assign(snake, { x, y, angle, want: angle, mass, alive: true, boost: false, boosting: false, boostDebt: 0, bornAt: null });
  snake.points = [];
  for (let i = 0; i < pointCountOf(mass); i++) snake.points.push({ x: x - Math.cos(angle) * SPACING * i, y: y - Math.sin(angle) * SPACING * i });
}

/** A place for a new snake: inside the arena, as far as it can find from every living head and body. */
export function spawnPoint(world, tries = 24) {
  const rnd = world.random;
  let best = null;
  let bestGap = -1;
  for (let i = 0; i < tries; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * world.radius * 0.8;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    let gap = Infinity;
    for (const s of world.snakes) {
      if (!s.alive) continue;
      for (let j = 0; j < s.points.length; j += 4) gap = Math.min(gap, Math.hypot(s.points[j].x - x, s.points[j].y - y));
    }
    if (gap > bestGap) [best, bestGap] = [{ x, y, angle: Math.atan2(-y, -x) }, gap]; // face the middle
  }
  return best;
}

/** Points the snake wants to head towards (it turns there at its own turn rate). */
export function steerTo(snake, angle) {
  snake.want = angle;
}

/** Holds or lets go of boost (faster, but it costs mass). */
export function setBoost(snake, on) {
  snake.boost = on;
}

export function step(world, dt = DT) {
  world.time += dt;
  world.events.length = 0;
  for (const snake of world.snakes) if (snake.alive) move(world, snake, dt);
  collide(world);
  for (const snake of world.snakes) if (snake.alive) eat(world, snake, dt);
  ageDrops(world);
}

function move(world, snake, dt) {
  snake.boosting = snake.boost && snake.mass > BOOST_MIN_MASS;
  const rate = turnRateOf(snake);
  const turn = wrapAngle(snake.want - snake.angle);
  snake.angle = wrapAngle(snake.angle + Math.max(-rate * dt, Math.min(rate * dt, turn)));
  const speed = speedOf(snake);
  snake.x += Math.cos(snake.angle) * speed * dt;
  snake.y += Math.sin(snake.angle) * speed * dt;
  if (snake.boosting) {
    snake.mass -= BOOST_COST * dt;
    snake.boostDebt += BOOST_COST * dt;
    const tail = snake.points[snake.points.length - 1];
    while (snake.boostDebt >= BOOST_DROP) {
      snake.boostDebt -= BOOST_DROP;
      world.food.push(drop(world, tail.x, tail.y, 1));
    }
  }
  follow(snake);
}

/** Head against wall, other bodies and other heads. Deaths are decided first and applied together. */
function collide(world) {
  const grid = buildGrid(world);
  world.grid = grid; // kept for bodyNear (the bots' eyes) until the next step
  const dead = new Map(); // snake → { cause, killer }
  for (const s of world.snakes) {
    if (!s.alive) continue;
    const r = radiusOf(s.mass);
    if (Math.hypot(s.x, s.y) > world.radius - r * HIT_HEAD) {
      dead.set(s, { cause: 'wall', killer: null });
      continue;
    }
    const hit = bodyHit(grid, s, r);
    if (hit) dead.set(s, { cause: 'body', killer: hit });
  }
  for (let i = 0; i < world.snakes.length; i++) {
    const a = world.snakes[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < world.snakes.length; j++) {
      const b = world.snakes[j];
      if (!b.alive) continue;
      const reach = radiusOf(a.mass) + radiusOf(b.mass);
      if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 > reach * reach) continue;
      if (a.mass <= b.mass && !dead.has(a)) dead.set(a, { cause: 'head', killer: b });
      if (b.mass <= a.mass && !dead.has(b)) dead.set(b, { cause: 'head', killer: a });
    }
  }
  for (const [snake, { cause, killer }] of dead) kill(world, snake, cause, killer);
}

/** Collision grid of every living snake's body points except the head point (heads are checked head to head). */
function buildGrid(world) {
  const grid = new Map();
  for (const s of world.snakes) {
    if (!s.alive) continue;
    for (let i = 1; i < s.points.length; i++) {
      const p = s.points[i];
      const key = cellKey(Math.floor(p.x / CELL), Math.floor(p.y / CELL));
      let list = grid.get(key);
      if (!list) grid.set(key, (list = []));
      list.push(s, p);
    }
  }
  return grid;
}

/** The other snake whose body this head touches, or null. */
function bodyHit(grid, s, r) {
  const head = r * HIT_HEAD;
  const reach = Math.ceil((head + 60) / CELL); // 60 > the biggest body radius in a normal match
  const cx = Math.floor(s.x / CELL);
  const cy = Math.floor(s.y / CELL);
  for (let gx = cx - reach; gx <= cx + reach; gx++) {
    for (let gy = cy - reach; gy <= cy + reach; gy++) {
      const list = grid.get(cellKey(gx, gy));
      if (!list) continue;
      for (let k = 0; k < list.length; k += 2) {
        const other = list[k];
        if (other === s) continue;
        const p = list[k + 1];
        const d = head + radiusOf(other.mass) * HIT_BODY;
        if ((p.x - s.x) ** 2 + (p.y - s.y) ** 2 < d * d) return other;
      }
    }
  }
  return null;
}

/**
 * Is there another snake's body (or a head bigger than or as big as mine) within reach of (x, y)?
 * Uses the grid from the last step. self = the asking snake, whose own body never counts.
 */
export function bodyNear(world, self, x, y, reach) {
  const grid = world.grid;
  if (grid) {
    const n = Math.ceil((reach + 60) / CELL);
    const cx = Math.floor(x / CELL);
    const cy = Math.floor(y / CELL);
    for (let gx = cx - n; gx <= cx + n; gx++) {
      for (let gy = cy - n; gy <= cy + n; gy++) {
        const list = grid.get(cellKey(gx, gy));
        if (!list) continue;
        for (let k = 0; k < list.length; k += 2) {
          if (list[k] === self) continue;
          const p = list[k + 1];
          const d = reach + radiusOf(list[k].mass);
          if ((p.x - x) ** 2 + (p.y - y) ** 2 < d * d) return true;
        }
      }
    }
  }
  // heads as big as mine or bigger: where they are now, and where they will be in HEAD_AHEAD seconds
  for (const s of world.snakes) {
    if (s === self || !s.alive || s.mass < self.mass) continue;
    const d = reach + radiusOf(s.mass);
    if ((s.x - x) ** 2 + (s.y - y) ** 2 < d * d) return true;
    const ax = s.x + Math.cos(s.angle) * SPEED * HEAD_AHEAD;
    const ay = s.y + Math.sin(s.angle) * SPEED * HEAD_AHEAD;
    if ((ax - x) ** 2 + (ay - y) ** 2 < d * d) return true;
  }
  return false;
}

/** A snake dies: it leaves food along its body worth DEATH_SHARE of its mass. */
export function kill(world, snake, cause, killer = null) {
  snake.alive = false;
  snake.deathCause = cause;
  if (killer) killer.kills++;
  const pts = snake.points;
  const n = Math.max(1, Math.floor(pts.length / 2));
  const value = (snake.mass * DEATH_SHARE) / n;
  for (let i = 0; i < n; i++) {
    const p = pts[Math.min(pts.length - 1, i * 2)];
    const jitter = radiusOf(snake.mass) * 0.6;
    world.food.push(drop(world, p.x + (world.random() - 0.5) * jitter, p.y + (world.random() - 0.5) * jitter, value));
  }
  world.events.push({ type: 'death', snake, cause, killer, x: snake.x, y: snake.y, mass: snake.mass });
}

/**
 * Each body point keeps SPACING behind the one in front (a chain), and the chain is as long as the mass says.
 * Also used by the online client, which gets only the heads and grows the bodies behind them the same way.
 */
export function follow(snake) {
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
    if (!f) continue;
    const dx = snake.x - f.x;
    const dy = snake.y - f.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > magnet * magnet) continue;
    const d = Math.sqrt(d2);
    if (d < head + EAT_REACH + f.r) {
      snake.mass += f.value;
      world.events.push({ type: 'eat', snake, value: f.value, x: f.x, y: f.y, hue: f.hue });
      world.food[i] = f.drop ? null : newFood(world); // dropped crumbs are not replaced
      continue;
    }
    const pull = Math.min(d, MAGNET_SPEED * dt);
    f.x += (dx / d) * pull;
    f.y += (dy / d) * pull;
  }
}

/** Removes eaten and old dropped crumbs. */
function ageDrops(world) {
  const t = world.time;
  world.food = world.food.filter((f) => f && !(f.drop && t > f.until));
}

/** A crumb left by a boosting or dead snake: worth value, sized by it. */
function drop(world, x, y, value) {
  const d = Math.hypot(x, y);
  const max = world.radius - 30;
  if (d > max) [x, y] = [(x * max) / d, (y * max) / d];
  return { x, y, value, r: Math.min(14, 4 + Math.sqrt(value) * 2.2), hue: Math.floor(world.random() * 6), phase: world.random() * 6.28, drop: true, until: world.time + DROP_LIFE };
}

function newFood(world) {
  const rnd = world.random;
  const a = rnd() * Math.PI * 2;
  const d = Math.sqrt(rnd()) * (world.radius - 40); // sqrt: even spread over the disc
  const value = rnd() < 0.85 ? 1 : 3;
  return { x: Math.cos(a) * d, y: Math.sin(a) * d, value, r: value === 1 ? 5 : 8, hue: Math.floor(rnd() * 6), phase: rnd() * Math.PI * 2 };
}

const pointCountOf = (mass) => Math.max(2, Math.ceil(lengthOf(mass) / SPACING));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const cellKey = (gx, gy) => gx * 100003 + gy;
