// What a room's players are told, with no network: the full state for a newcomer and, every SEND_EVERY steps, the
// change since the last snapshot (heads, food that came and went, deaths). Food gets an id the first time it is
// seen; the same change goes to every player in the room, and applying it twice does no harm.
import { snakeRow, foodRow, deathRow } from '../src/protocol.js';
import { leaderboard } from './room.js';

export function createFeed() {
  return { ids: new WeakMap(), sent: new Map(), nextId: 1, added: [], removed: [], deaths: [] };
}

/** After every room step: keeps the deaths of that step for the next snapshot. */
export function noteEvents(feed, world) {
  for (const e of world.events) if (e.type === 'death') feed.deaths.push(deathRow(e));
}

/** The welcome message for a player who just joined as snake `you`. */
export function welcome(feed, world, you) {
  syncFood(feed, world);
  const food = [...feed.sent].map(([id, f]) => foodRow(id, f));
  // the bodies too, once: a newcomer cannot grow the bends that were made before it came
  const bodies = world.snakes.map((s) => [s.id, ...s.points.flatMap((p) => [Math.round(p.x), Math.round(p.y)])]);
  return ['hi', you.id, world.radius, round(world.time), world.snakes.map(snakeRow), food, namesOf(world), bodies];
}

/** The change since the last snapshot; clears what it has handed out. */
export function snapshot(feed, world) {
  syncFood(feed, world);
  const msg = ['s', round(world.time), world.snakes.map(snakeRow), feed.added, feed.removed, feed.deaths];
  Object.assign(feed, { added: [], removed: [], deaths: [] });
  return msg;
}

export const scoreboard = (room) => ['lb', namesOf(room.world), leaderboard(room).map((e) => [e.id, e.mass])];

/** Food in the world now vs food already sent: new crumbs are added, eaten and old ones removed. */
function syncFood(feed, world) {
  const seen = new Set();
  for (const f of world.food) {
    if (!f) continue;
    let id = feed.ids.get(f);
    if (id === undefined) {
      id = feed.nextId++;
      feed.ids.set(f, id);
      feed.sent.set(id, f);
      feed.added.push(foodRow(id, f));
    }
    seen.add(id);
  }
  for (const id of feed.sent.keys()) {
    if (seen.has(id)) continue;
    feed.sent.delete(id);
    feed.removed.push(id);
  }
}

/** [[id, name, isHuman 0/1], ...] for every slot */
const namesOf = (world) => world.snakes.map((s) => [s.id, s.name, s.isHuman ? 1 : 0]);
const round = (t) => Math.round(t * 1000) / 1000;
