// Small scares in the calm, rare and in other places every night: the mistress stands in a far doorway and is gone, or a door opens slowly by
// itself. Neither does any harm, and neither sounds like her: only where her dress rustles is she really. Rules only, no picture.
import { HER_RADIUS } from './mistress.js';
import { floorAt, PASSAGES, roomAt, roomOf } from './plan.js';
import { isBetween, middleOf } from './solids.js';
import { createWays } from './ways.js';

export const PAUSE = { first: [30, 60], later: [35, 75] }; // seconds of calm between them
export const HER_WAY = 10; // metres: when she herself is nearer than this there is none; her dress is heard 9 m away
const AFTER_A_HUNT = 15; // seconds
const TRIES = 8; // seconds until the other kind has its turn, when the thief stands nowhere good for this one
const LOOKS = 0.45; // radians: what is nearer than this to the middle of their view they are looking at
const GHOST = { near: 4.5, far: 11, beyond: 0.55, unseen: 1.25, shown: 1, waits: 12, tooNear: 3.5, height: 1.45, climb: 1 }; // near, far, beyond (the doorway), tooNear: metres; unseen: radians, she never comes before their eyes; shown: seconds that they see her; waits: seconds until she goes when they do not turn round; climb: metres, on the same floor
const DOOR = { near: 2.3, far: 7, aside: 0.6, seconds: 4.5, before: 0.4 }; // aside: radians from the middle of their view; seconds: until it is open; before: metres before it, to see whether something hides it
const GUST = { falls: 0.1, gone: 0.14, rises: 0.32, over: 0.9, low: 0.03 }; // seconds; low: of the flame: in this dark she vanishes

const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const towards = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
const between = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle)); // -PI to PI

/** Both sides of a doorway, so many metres from it: [{ x, z, room }]. */
function sidesOf({ x, z, across, rooms }, metres) {
  return rooms.map((id) => {
    const there = roomOf(id);
    return across === 'x' ? { x: x + metres * Math.sign(middleOf(there.x) - x), z, room: id } : { x, z: z + metres * Math.sign(middleOf(there.z) - z), room: id };
  });
}

/**
 * often: 1 is as usual, 2 twice as often, 0 never. Returns { ghost: { x, z, yaw, speed, mood, certainty, isGhost } as mistress-view.js wants it, or null, flame: how much
 * of the candle burns, 0 to 1, step(dt, { thief, room, isLit, mistress }), clear(): the thief is somewhere else now, renew(): a new night }.
 * step returns what happened, as night.js tells it: 'appears' (the ghost; the thief does not see it yet), 'vanishes', 'opensItself' (door).
 */
export function createScares({ walls, doors, random, often = 0 }) {
  const scares = { ghost: null, flame: 1, step, clear, renew };
  const ways = createWays(walls, HER_RADIUS);
  const places = PASSAGES.flatMap((passage) => sidesOf(passage, GHOST.beyond).map((place) => ({ ...place, passage }))).filter(({ x, z }) => ways.isFree(x, z));
  let used = new Set(); // passages, one scare each
  let kind = 'ghost'; // the next one
  let wait = 0; // seconds of calm
  let tried = 0;
  let calm = 0; // seconds since she hunted
  let [stood, shown] = [0, 0]; // seconds: the ghost is there, and was looked at
  let gust = Infinity; // seconds since then

  const pause = ([least, most]) => (least + random() * (most - least)) / often;
  const any = (list) => list[Math.floor(random() * list.length)];
  const other = () => (kind === 'ghost' ? 'door' : 'ghost');

  function renew() {
    clear();
    used = new Set();
    if (!often) return;
    wait = pause(PAUSE.first);
    kind = any(['ghost', 'door']);
  }

  function clear() {
    scares.ghost = null;
    [tried, calm, gust, scares.flame] = [0, 0, Infinity, 1];
  }

  function step(dt, { thief, room, isLit, mistress }) {
    if (!often) return [];
    const isHunting = mistress.mood === 'hunts' || mistress.mood === 'startled';
    calm = isHunting ? 0 : calm + dt;
    blow(dt);
    const isCalm = calm > AFTER_A_HUNT / often && apart(mistress, thief) > HER_WAY;
    if (scares.ghost) return haunt(dt, thief, isLit, isCalm);
    if (!isCalm) return [];
    wait -= dt;
    return wait > 0 ? [] : attempt(dt, thief, room, isLit);
  }

  function attempt(dt, thief, room, isLit) {
    const solids = [...walls, ...doors.map((door) => door.leaf())];
    const chosen = any(kind === 'ghost' ? (isLit ? placesFor(thief, room, solids) : []) : doorsFor(thief, room));
    if (!chosen) {
      tried += dt;
      if (tried > TRIES / often) [tried, kind] = [0, other()];
      return [];
    }
    if (kind === 'door') {
      const [far] = sidesOf(chosen.plan, 1).filter((side) => side.room !== room.id);
      chosen.push(far, DOOR.seconds);
      done(chosen.plan);
      return [['opensItself', chosen]];
    }
    scares.ghost = { x: chosen.x, z: chosen.z, yaw: towards(chosen, thief), speed: 0, mood: 'stands', certainty: 1, isGhost: true, passage: chosen.passage };
    [stood, shown] = [0, 0];
    return [['appears', scares.ghost]];
  }

  function done(passage) {
    used.add(passage);
    wait = pause(PAUSE.later);
    [tried, kind] = [0, random() < 0.7 ? other() : kind];
  }

  /** Behind their back, in or behind a doorway that they would see if they turned round. */
  const placesFor = (thief, room, solids) => places.filter((place) => {
    const metres = apart(place, thief);
    return !used.has(place.passage) && place.room !== room.id && metres > GHOST.near && metres < GHOST.far && Math.abs(floorAt(place.x, place.z) - floorAt(thief.x, thief.z)) < GHOST.climb
      && aside(thief, place) > GHOST.unseen && !isBetween(thief, place, GHOST.height, solids);
  });

  /** Before their eyes, and shut. */
  const doorsFor = (thief, room) => doors.filter(({ plan, isShut, isMoving, isLocked }) => {
    const metres = apart(plan, thief);
    if (used.has(plan) || !isShut || isMoving || isLocked || !plan.rooms.includes(room.id) || metres < DOOR.near || metres > DOOR.far || aside(thief, plan) > DOOR.aside) return false;
    return !isBetween(thief, sidesOf(plan, DOOR.before).find((side) => side.room === room.id), GHOST.height, walls);
  });

  const aside = (thief, place) => Math.abs(between(towards(thief, place) - thief.yaw));

  /** She stands there and looks at them, until they have seen her. */
  function haunt(dt, thief, isLit, isCalm) {
    const { ghost } = scares;
    if (gust < Infinity) {
      if (gust > GUST.gone) scares.ghost = null;
      return [];
    }
    ghost.yaw = towards(ghost, thief);
    stood += dt;
    const isSeen = aside(thief, ghost) < GHOST.unseen && !isBetween(thief, ghost, GHOST.height, [...walls, ...doors.map((door) => door.leaf())]);
    if (isSeen) shown += aside(thief, ghost) < LOOKS ? dt : dt / 3; // from the corner of the eye it takes longer
    if (isSeen && isLit && (shown > GHOST.shown || !isCalm || apart(ghost, thief) < GHOST.tooNear)) {
      gust = 0;
      done(ghost.passage);
      return [['vanishes', ghost]];
    }
    if (!isLit || (!isSeen && (!isCalm || stood > GHOST.waits))) scares.ghost = null; // nobody saw her go
    return [];
  }

  function blow(dt) {
    gust += dt;
    const share = (from, to) => Math.max(0, Math.min(1, (gust - from) / (to - from)));
    scares.flame = 1 - (1 - GUST.low) * (gust < GUST.rises ? share(0, GUST.falls) : 1 - share(GUST.rises, GUST.over));
    if (gust > GUST.over) [gust, scares.flame] = [Infinity, 1];
  }

  return scares;
}
