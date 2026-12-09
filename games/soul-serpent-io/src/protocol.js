// The online messages, shared by the server and the page, with no DOM. Messages are small JSON arrays:
// [type, ...fields]. Only the heads travel (a body is the path behind its head, so each side grows it the same way);
// food travels once when it appears and once when it goes. Numbers are rounded to keep messages short.
//
// page → server:  ['join', name]  ['in', angle | null, boost 0/1]  ['again']  ['ping', clientTime]
// server → page:  ['hi', youId, radius, time, snakeRows, foodRows, names, bodies]   once, after join
//                 ['s', time, snakeRows, addedFoodRows, removedFoodIds, deathRows]   SEND_EVERY steps
//                 ['lb', names, top]   once a second: every slot's name and the top ten
//                 ['pong', clientTime]

export const PATH = '/soul-serpent-ws';
export const SEND_EVERY = 3; // server steps (at 60 a second) between two snapshots: 20 a second

const ALIVE = 1;
const BOOSTING = 2;
const HUMAN = 4;

/** [id, life, x, y, angle×1000, mass×10, flags] */
export const snakeRow = (s) => [
  s.id,
  s.life ?? 0,
  Math.round(s.x),
  Math.round(s.y),
  Math.round(s.angle * 1000),
  Math.round(s.mass * 10),
  (s.alive ? ALIVE : 0) | (s.boosting ? BOOSTING : 0) | (s.isHuman ? HUMAN : 0),
];

export function readSnakeRow([id, life, x, y, angle, mass, flags]) {
  return { id, life, x, y, angle: angle / 1000, mass: mass / 10, alive: !!(flags & ALIVE), boosting: !!(flags & BOOSTING), isHuman: !!(flags & HUMAN) };
}

/** [id, x, y, value×10, hue, dropped 0/1] (the radius follows from the value, as in sim.js) */
export const foodRow = (id, f) => [id, Math.round(f.x), Math.round(f.y), Math.round(f.value * 10), f.hue, f.drop ? 1 : 0];

export function readFoodRow([id, x, y, value, hue, dropped]) {
  const v = value / 10;
  const r = dropped ? Math.min(14, 4 + Math.sqrt(v) * 2.2) : v === 1 ? 5 : 8;
  return { id, x, y, value: v, r, hue, drop: !!dropped, phase: (id * 2.399) % (Math.PI * 2) };
}

/** [snakeId, cause, killerId or -1, x, y, mass] */
export const deathRow = (e) => [e.snake.id, e.cause, e.killer ? e.killer.id : -1, Math.round(e.x), Math.round(e.y), Math.round(e.mass)];

/** A message from the other side, or null when it is not a JSON array with a known type. */
export function readMessage(text, types) {
  let msg;
  try {
    msg = JSON.parse(text);
  } catch {
    return null;
  }
  return Array.isArray(msg) && types.includes(msg[0]) ? msg : null;
}
