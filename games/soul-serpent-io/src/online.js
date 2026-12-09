// The page's copy of an online room, with no DOM and no socket (the page passes messages in and sends what
// outbox() gives). It keeps a world the renderer can draw as it draws the offline one:
// - other snakes are drawn INTERP_DELAY behind the server, between two snapshots, so they move smoothly;
// - your own snake moves at once on your input (the same turn and speed rules as the server), and is nudged
//   towards where the server says it is, so it never drifts away;
// - bodies are grown behind the heads with the same chain rule as the server (follow in sim.js).
import { revive, follow, turnRateOf, speedOf, radiusOf, BOOST_MIN_MASS } from './sim.js';
import { readSnakeRow, readFoodRow } from './protocol.js';

const INTERP_DELAY = 0.1; // seconds behind the server that other snakes are drawn (two snapshots)
const KEEP_SNAPS = 1; // seconds of snapshots kept
const KEEP_HISTORY = 2; // seconds of your own drawn positions kept, to compare with late server news
const CORRECT_RATE = 6; // share of your own error taken out per second (spread out, so it never jumps)
const JUMP_ERROR = 150; // world px: an error this big is taken out at once
const EAT_SLACK = 70; // world px: food that went this close to a head was eaten by it (food drifts to mouths)
const SEND_GAP = 0.05; // seconds: controls are sent at most 20 times a second
const RESEND = 0.5; // seconds: unchanged controls are sent again this often (a lost message never sticks)
const PING_EVERY = 2; // seconds

export function createMirror() {
  return {
    world: { radius: 0, time: 0, snakes: [], food: [], events: [], players: 1 }, // players 1: look 0 is yours
    you: null,
    isReady: false,
    snaps: [], // { time, rows: Map id → row }
    foodById: new Map(),
    isFoodChanged: false,
    later: [], // events to show when the drawn time reaches them: { time, event }
    now: [], // events to show at once (your own)
    names: new Map(), // id → { name, isHuman }
    top: [], // [[id, mass], ...] longest first
    offset: 0, // server time − page time, seconds
    rtt: 0.15, // seconds there and back (a guess until the first pong)
    hasRtt: false,
    history: [], // your own drawn heads: { time (server), x, y, angle }
    error: { x: 0, y: 0, angle: 0 }, // still to take out of your drawn head
    applied: { x: 0, y: 0, angle: 0 }, // taken out so far, all told (kept in the history too)
    sent: { at: -Infinity, angle: null, boost: false },
    pingAt: -Infinity,
  };
}

/** Applies one message from the server. now = page clock in seconds. */
export function receive(mirror, msg, now) {
  if (msg[0] === 'hi') welcome(mirror, msg, now);
  else if (!mirror.isReady) return;
  else if (msg[0] === 's') snapshot(mirror, msg, now);
  else if (msg[0] === 'lb') scores(mirror, msg);
  else if (msg[0] === 'pong') pong(mirror, Math.max(0, now - msg[1]));
}

/**
 * Moves the copy on to page time now and returns the world to draw (its events = what happened since the last
 * frame). control = { angle (or null = keep going), boost } from your input.
 */
export function frame(mirror, now, dt, control) {
  const { world } = mirror;
  if (!mirror.isReady) return world;
  const serverNow = now + mirror.offset;
  const drawTime = serverNow - INTERP_DELAY;
  for (const snake of world.snakes) if (snake !== mirror.you) placeOther(mirror, snake, drawTime);
  if (mirror.you.alive) predictYou(mirror, serverNow, dt, control);
  world.time = drawTime;
  world.events = mirror.now.splice(0);
  while (mirror.later.length && mirror.later[0].time <= drawTime) world.events.push(mirror.later.shift().event);
  if (mirror.isFoodChanged) {
    world.food = [...mirror.foodById.values()];
    mirror.isFoodChanged = false;
  }
  return world;
}

/** Messages to send now: controls when they changed (or now and then anyway), and a ping. */
export function outbox(mirror, now, control) {
  const out = [];
  if (!mirror.isReady) return out;
  const { sent } = mirror;
  const angle = control.angle === null ? null : Math.round(control.angle * 1000) / 1000;
  const isChanged = angle !== sent.angle || control.boost !== sent.boost;
  if (now - sent.at >= (isChanged ? SEND_GAP : RESEND)) {
    out.push(['in', angle, control.boost ? 1 : 0]);
    Object.assign(sent, { at: now, angle, boost: control.boost });
  }
  if (now - mirror.pingAt >= PING_EVERY) {
    out.push(['ping', now]);
    mirror.pingAt = now;
  }
  return out;
}

/**
 * The page comes back after its tab was hidden (no frames ran, but messages kept coming): your snake goes straight to
 * where the server has it, and the effects that piled up meanwhile are dropped, so nothing races or bursts out at once.
 */
export function resume(mirror) {
  if (!mirror.isReady) return;
  mirror.later = [];
  mirror.now = [];
  mirror.history = [];
  mirror.error = { x: 0, y: 0, angle: 0 };
  const row = mirror.snaps.at(-1).rows.get(mirror.you.id);
  if (!row || !row.alive || row.life !== mirror.you.life) return; // a death or a new life is handled by the snapshot
  Object.assign(mirror.you, { x: row.x, y: row.y, angle: row.angle, mass: row.mass });
  follow(mirror.you);
}

/** The name of a slot (bot or player), or '' when not known yet. */
export const nameOf = (mirror, id) => mirror.names.get(id)?.name ?? '';

function welcome(mirror, [, youId, radius, time, rows, foodRows, names, bodies], now) {
  const { world } = mirror;
  world.radius = radius;
  mirror.offset = time - now;
  world.snakes = rows.map((row) => {
    const r = readSnakeRow(row);
    const snake = { ...r, want: r.angle, look: r.id === youId ? 0 : r.id + 1, points: [], kills: 0 };
    const body = bodies.find((b) => b[0] === r.id) ?? [];
    for (let i = 1; i + 1 < body.length; i += 2) snake.points.push({ x: body[i], y: body[i + 1] });
    if (snake.points.length < 2) revive(snake, snake);
    return snake;
  });
  mirror.you = world.snakes.find((s) => s.id === youId);
  mirror.snaps = [{ time, rows: new Map(rows.map((row) => [row[0], readSnakeRow(row)])) }];
  mirror.foodById = new Map(foodRows.map((row) => [row[0], readFoodRow(row)]));
  mirror.isFoodChanged = true;
  scores(mirror, ['lb', names, []]);
  mirror.isReady = true;
}

function snapshot(mirror, [, time, rows, added, removed, deaths], now) {
  mirror.offset += (time - now - mirror.offset) * 0.1; // smoothed: one late message does not shake the picture
  const map = new Map(rows.map((row) => [row[0], readSnakeRow(row)]));
  mirror.snaps.push({ time, rows: map });
  while (mirror.snaps.length > 2 && mirror.snaps[1].time < time - KEEP_SNAPS) mirror.snaps.shift();
  for (const row of added) mirror.foodById.set(row[0], readFoodRow(row));
  for (const id of removed) eaten(mirror, id, map, time);
  mirror.isFoodChanged ||= added.length > 0 || removed.length > 0;
  for (const row of deaths) died(mirror, row, time);
  correctYou(mirror, map.get(mirror.you.id), time);
}

/** The first measure is taken as it is; later ones are smoothed. */
function pong(mirror, rtt) {
  mirror.rtt = mirror.hasRtt ? mirror.rtt + (rtt - mirror.rtt) * 0.2 : rtt;
  mirror.hasRtt = true;
}

function scores(mirror, [, names, top]) {
  for (const [id, name, isHuman] of names) mirror.names.set(id, { name, isHuman: isHuman === 1 });
  mirror.top = top;
}

/** Food gone: the head that was next to it ate it (an 'eat' event for the sound and sparkles). */
function eaten(mirror, id, rows, time) {
  const food = mirror.foodById.get(id);
  if (!food) return;
  mirror.foodById.delete(id);
  let eater = null;
  let best = Infinity;
  for (const snake of mirror.world.snakes) {
    const at = snake === mirror.you ? snake : rows.get(snake.id);
    if (!at?.alive) continue;
    const d = Math.hypot(at.x - food.x, at.y - food.y) - radiusOf(at.mass);
    if (d < EAT_SLACK && d < best) [eater, best] = [snake, d];
  }
  if (!eater) return; // a dropped crumb that simply got old
  const event = { type: 'eat', snake: eater, value: food.value, x: food.x, y: food.y, hue: food.hue };
  if (eater === mirror.you) mirror.now.push(event);
  else mirror.later.push({ time, event });
}

function died(mirror, [id, cause, killerId, x, y, mass], time) {
  const snake = mirror.world.snakes.find((s) => s.id === id);
  if (!snake) return;
  const killer = mirror.world.snakes.find((s) => s.id === killerId) ?? null;
  if (killer) killer.kills++;
  const event = { type: 'death', snake, cause, killer, x, y, mass };
  if (snake === mirror.you) {
    Object.assign(snake, { deathCause: cause, killerId }); // for the result card
    snake.alive = false; // at once: your snake stops where the server says you died
    mirror.now.push(event);
  } else mirror.later.push({ time, event });
}

/** Another snake, between the two snapshots around the drawn time. */
function placeOther(mirror, snake, time) {
  const { snaps } = mirror;
  let i = snaps.length - 1;
  while (i > 0 && snaps[i - 1].time > time) i--;
  const a = snaps[Math.max(0, i - 1)].rows.get(snake.id);
  const b = snaps[i].rows.get(snake.id);
  if (!b) return;
  const span = snaps[i].time - snaps[Math.max(0, i - 1)].time;
  const k = a && a.life === b.life && span > 0 ? Math.min(1, Math.max(0, (time - (snaps[i].time - span)) / span)) : 1;
  const from = k < 1 ? a : b;
  if (b.life !== snake.life && b.alive) {
    snake.life = b.life;
    revive(snake, b); // a new life: a fresh straight body
  }
  Object.assign(snake, {
    x: from.x + (b.x - from.x) * k,
    y: from.y + (b.y - from.y) * k,
    angle: from.angle + wrap(b.angle - from.angle) * k,
    mass: from.mass + (b.mass - from.mass) * k,
    alive: k < 1 ? from.alive && b.alive : b.alive,
    boosting: b.boosting,
    isHuman: b.isHuman,
  });
  snake.want = snake.angle;
  if (snake.alive) follow(snake);
}

/** Your own snake: moved now by your input, as the server will move it, with the last error taken out bit by bit. */
function predictYou(mirror, serverNow, dt, control) {
  const you = mirror.you;
  if (control.angle !== null) you.want = control.angle;
  you.boosting = control.boost && you.mass > BOOST_MIN_MASS;
  const rate = turnRateOf(you) * dt;
  you.angle = wrap(you.angle + Math.max(-rate, Math.min(rate, wrap(you.want - you.angle))));
  you.x += Math.cos(you.angle) * speedOf(you) * dt;
  you.y += Math.sin(you.angle) * speedOf(you) * dt;
  const { error, applied } = mirror;
  const k = Math.min(1, CORRECT_RATE * dt);
  for (const key of ['x', 'y', 'angle']) {
    const part = error[key] * k;
    you[key] += part;
    applied[key] += part;
    error[key] -= part;
  }
  you.angle = wrap(you.angle);
  follow(you);
  mirror.history.push({ time: serverNow, x: you.x, y: you.y, angle: you.angle, ax: applied.x, ay: applied.y, aa: applied.angle });
  while (mirror.history.length && mirror.history[0].time < serverNow - KEEP_HISTORY) mirror.history.shift();
}

/**
 * The server's word on your snake at server time `time`. It has your input from one round trip before that, so it
 * is compared with where you were drawn one round trip earlier; the difference is the error to take out.
 */
function correctYou(mirror, row, time) {
  const you = mirror.you;
  if (!row) return;
  you.mass = row.mass;
  if (row.life !== you.life) {
    you.life = row.life;
    if (row.alive) {
      revive(you, row); // you play again: start where the server put you
      mirror.history = [];
      mirror.error = { x: 0, y: 0, angle: 0 };
    }
    return;
  }
  if (!row.alive) {
    you.alive = false;
    return;
  }
  const then = drawnAt(mirror.history, time - mirror.rtt);
  if (!then) return;
  // corrections made since then are already in the drawn head now: they are not taken out a second time
  const { applied } = mirror;
  const error = {
    x: row.x - then.x - (applied.x - then.ax),
    y: row.y - then.y - (applied.y - then.ay),
    angle: wrap(row.angle - then.angle) - (applied.angle - then.aa),
  };
  if (Math.hypot(error.x, error.y) > JUMP_ERROR) {
    you.x += error.x;
    you.y += error.y;
    you.angle = wrap(you.angle + error.angle);
    mirror.error = { x: 0, y: 0, angle: 0 };
    mirror.history = [];
    return;
  }
  mirror.error = error;
}

/** Your drawn head at a past server time (between the two nearest frames), or null when that is not kept. */
function drawnAt(history, time) {
  if (!history.length || history[0].time > time) return null;
  let i = history.length - 1;
  while (i > 0 && history[i].time > time) i--;
  const a = history[i];
  const b = history[Math.min(i + 1, history.length - 1)];
  const k = b.time > a.time ? (time - a.time) / (b.time - a.time) : 0;
  const mix = (key) => a[key] + (b[key] - a[key]) * k;
  return { x: mix('x'), y: mix('y'), angle: a.angle + wrap(b.angle - a.angle) * k, ax: mix('ax'), ay: mix('ay'), aa: mix('aa') };
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
