// The mistress of the house: where she goes, what she hears and sees, when she hunts, and how she grows worse with every theft. Rules only, no picture.
import { roomsWithin } from './locks.js';
import { DOORS, DOORWAY, roomAt, ROOMS } from './plan.js';
import { isBetween, middleOf, solid } from './solids.js';
import { RADIUS } from './walker.js';
import { createWays } from './ways.js';

export const HER_RADIUS = 0.34; // metres: her gown brushes past things; into a narrow corner she squeezes herself as thin as the thief
export const HER_PACE = { roams: 0.85, listens: 1.4, hunts: 2.75 }; // metres a second: the thief walks 1.65 and runs 3.4
export const CATCH = 0.85; // metres: so far her hands reach
const QUICKNESS = { roams: 1.2, listens: 2, hunts: 4.5 }; // metres a second, gained in a second
const TURN = { roams: 1.8, listens: 3, hunts: 7 }; // radians a second
const EYES = { height: 1.45, halfWidth: 1.05, lit: 12, moving: 3.4, still: 1.5, glow: 2.4 }; // metres she sees a candle, a moving thief in the dark, a still one; glow: a candle behind her back. halfWidth: radians
const SURE = { near: 0.4, far: 2.6 }; // seconds until she knows what she sees, at her nose and at the end of her sight
const FORGETS = 0.3; // of her certainty a second
const SUSPECTS = 0.25; // from this certainty on she stops and stares
const WALLS = 1.5; // through a wall everything sounds so much further away
const MISHEARS = 0.18; // metres a metre of distance
const STARTLED = 0.65; // seconds she stands before she comes
const GUESSES = 0.9; // seconds she still knows where the thief went after losing sight of them
const STANDS = { least: 2.5, most: 6.5 }; // seconds
const PULLS = 0.8; // seconds she stands before a hiding place that she knows, before she tears it open
const PEERS = 4; // seconds she stands before one that she only suspects
const SEARCHES = { seconds: 6, turn: 1.3, speed: 1.1 };
const BORED = { after: 75, most: 0.8 }; // seconds without the thief: ever more likely she comes to the room they are in
const DOOR = { opensAt: 1.15, waitsAt: 0.7, wide: 1.1, patience: 1.8 }; // metres, metres, radians, seconds: then she passes through it
const SQUEEZES = 0.4; // metres from the target: nearer than this the wide way is good enough
const LOOKS_AGAIN = 0.2; // seconds between two thoughts about the way, in a hunt
const WORSE = { hears: 1, hurries: 2, shuts: 3, hunts: 4 }; // from so many thefts on she does it; what came before stays
const KEENER = 1.4; // so much further she hears then, but not in a hunt: the bots could not shake her off any more
const HASTE = 1.09; // so much faster she is then: 3 m/s in a hunt, a runner still gets away
const SHUTS_AT = 1.3; // metres behind her: nearer than this the leaf would hit her
const MILD = { share: [1, 0.7, 0.3, 0, 0], sure: 1.8, startled: 1.9, hunts: 0.88, bored: 200 }; // so that newcomers learn her: share: how mild she is, by thefts; at her mildest she needs so many times as long to be sure, stands so many seconds, hunts at such a part of her pace, and is bored after so many seconds
const RESTS = { after: 40, near: 6, eases: 0.25, seconds: 40, rooms: 3, hears: 0.5 }; // when the thief has been afraid for so long (seconds that she hunted them or was so near, metres; each calm second takes a little of it away) she goes to one of the farthest rooms and stays there, and hears only half as far: without fear going down it cannot rise again
const FEELS = 2; // seconds that the thief is out of hiding until she comes, wherever they are

const SILLS = new Map(DOORS.map((plan) => [plan.id, solid(plan.x, plan.z, plan.across === 'x' ? 0.03 : DOORWAY.width / 2, plan.across === 'x' ? DOORWAY.width / 2 : 0.03)]));
const between = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle)); // -PI to PI
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const towards = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));

/**
 * walls: what never moves; nooks: see nooks.js. tell(what, detail): 'heard', 'saw', 'felt' (she comes without having seen them), 'lost',
 * 'caught' (with the nook she pulled them out of) and 'door' with the door she opens or shuts.
 * Returns { x, z, yaw, speed, certainty, mood, step(dt, thief, isLit, nook), hear(place, loud), standAt(place, seconds), hunt(place),
 * provoke(thefts) }: how many of the four things are gone, 0 to 4.
 * mood: 'stands', 'roams', 'listens' (on her way to a noise), 'searches' (looks round there), 'suspects' (goes to the hiding place of
 * that room and stands before it), 'startled', 'hunts'.
 */
export function createMistress({ walls, doors, nooks, random, tell }) {
  const [ways, narrowWays] = [createWays(walls, HER_RADIUS), createWays(walls, RADIUS)];
  const her = { x: 0, z: 0, yaw: 0, speed: 0, certainty: 0, mood: 'stands', step, hear, standAt, hunt, provoke };
  let way = [];
  let target = null; // where she wants to be
  let wait = 0; // seconds that her mood still lasts
  let looksFrom = 0; // the direction she started to look round from
  let unseen = 0; // seconds since she last saw or met the thief
  let sinceThought = 0;
  let atDoor = 0; // seconds she has waited for one
  let solids = walls;
  let here = null; // the room she is in, or was in before the doorway
  let hidden = null; // the nook that the thief is in
  let knows = null; // the same, when she saw them go in
  let hasLost = false; // the thief, just now: then she suspects the hiding places
  let thefts = 0;
  let calm = 0; // seconds until she feels where the thief is, if she does
  let fear = 0; // of the thief, see RESTS
  let isResting = false; // or on her way to it
  let passed = null; // the door she came through last, not in a hunt

  const does = (what) => thefts >= WORSE[what];
  const byThefts = (mildest, usual) => usual + (mildest - usual) * MILD.share[thefts];

  function provoke(count) {
    thefts = count;
    calm = FEELS;
  }

  /** The start of a night, or after she caught the thief. */
  function standAt(place, seconds) {
    Object.assign(her, { x: place.x, z: place.z, yaw: place.yaw, speed: 0, certainty: 0 });
    here = roomAt(her.x, her.z);
    unseen = 0;
    hidden = knows = null;
    hasLost = isResting = false;
    fear = 0;
    passed = null;
    calm = seconds;
    stand(seconds);
  }

  function stand(seconds) {
    her.mood = 'stands';
    wait = seconds;
    looksFrom = her.yaw;
  }

  function goTo(place, mood) {
    her.mood = mood;
    target = { x: place.x, z: place.z };
    sinceThought = 0;
    const leaves = doors.filter((door) => door.isLocked || (door.isToOpen && !door.isMoving)).map((door) => door.leaf()); // locked is locked, for her too
    way = ways.to(her, target, leaves);
    if (apart(way.at(-1) ?? her, target) > SQUEEZES) way = narrowWays.to(her, target, leaves);
  }

  /** nook: the one that the thief is hidden in, or null. */
  function step(dt, thief, isLit, nook = null) {
    solids = [...walls, ...doors.map((door) => door.leaf())];
    enter(roomAt(her.x, her.z, here));
    const distance = apart(her, thief);
    const seen = !nook && sees(thief, distance, isLit);
    if (nook !== hidden) notice(nook);
    calm = nook ? FEELS : calm - dt;
    unseen = seen ? 0 : unseen + dt;
    fear = Math.max(0, fear + (her.mood === 'hunts' || her.mood === 'startled' || distance < RESTS.near ? dt : -dt * RESTS.eases));
    her.certainty = Math.max(0, Math.min(1, her.certainty + (seen ? dt / sureAfter(distance, isLit) : -dt * FORGETS)));
    if (!nook && distance < CATCH && her.mood === 'hunts' && !isBetween(her, thief, EYES.height, solids)) return tell('caught');
    if (her.mood === 'hunts') return knows ? pullOut(dt) : chase(dt, thief, seen);
    if (her.mood === 'startled') return startle(dt, thief);
    if (does('hunts') && calm <= 0) return feel(thief);
    if (does('shuts')) shutBehind();
    if (her.certainty === 1 || knows || (seen && distance < CATCH)) { // even in her arms they hear her cry first
      her.mood = 'startled';
      wait = byThefts(MILD.startled, STARTLED);
      return tell('saw');
    }
    if (seen && her.certainty > SUSPECTS) return stare(dt, thief);
    if (her.mood === 'roams' && go(dt, 'roams')) pause();
    else if (her.mood === 'listens' && go(dt, 'listens')) search();
    else if (her.mood === 'suspects' && go(dt, 'roams')) peer(dt, thief);
    else if (her.mood === 'stands' || her.mood === 'searches') lookRound(dt, thief);
  }

  function pause() {
    stand(isResting ? RESTS.seconds : STANDS.least + random() * (STANDS.most - STANDS.least));
  }

  function enter(room) {
    if (room !== here) passed = her.mood === 'hunts' ? null : doors.find(({ plan }) => plan.rooms.includes(room?.id) && plan.rooms.includes(here?.id)) ?? null;
    here = room;
  }

  function shutBehind() {
    if (!passed || apart(her, passed.plan) < SHUTS_AT) return;
    if (passed.isToOpen) {
      passed.push(her);
      tell('door', passed);
    }
    passed = null;
  }

  /** She comes, and knows only where the thief is, not what they do: who hides before she sees them, is not found. */
  function feel(thief) {
    wait = PULLS;
    goTo(thief, 'hunts');
    tell('felt');
  }

  /** The thief went into a nook, or came out (null). */
  function notice(nook) {
    hidden = nook;
    knows = nook && unseen < GUESSES && her.certainty > SUSPECTS ? nook : null;
    if (knows && her.mood === 'hunts') hunt(knows.front);
  }

  function sees(thief, distance, isLit) {
    const isAhead = Math.abs(between(towards(her, thief) - her.yaw)) < EYES.halfWidth;
    const inTheDark = thief.speed > 0.3 ? EYES.moving : EYES.still;
    const reach = isLit ? (isAhead ? EYES.lit : EYES.glow) : isAhead ? inTheDark : 0;
    return distance < reach && !isBetween(her, thief, EYES.height, solids);
  }

  const sureAfter = (distance, isLit) => byThefts(MILD.sure, 1) * (SURE.near + (SURE.far - SURE.near) * Math.min(1, distance / (isLit ? EYES.lit : EYES.moving)));

  /** Something was heard at a place; loud: metres it carries. */
  function hear(place, loud) {
    const distance = apart(her, place) * (isBetween(her, place, EYES.height, solids) ? WALLS : 1);
    if (distance > loud * (does('hears') && her.mood !== 'hunts' ? KEENER : 1) * (isResting ? RESTS.hears : 1) || her.mood === 'startled') return;
    if (her.mood === 'hunts') {
      if (unseen > 0) target = { x: place.x, z: place.z };
      return;
    }
    if (her.mood !== 'listens') tell('heard');
    isResting = false;
    const wrong = () => (random() * 2 - 1) * MISHEARS * distance;
    goTo({ x: place.x + wrong(), z: place.z + wrong() }, 'listens');
  }

  function startle(dt, thief) {
    slowDown(dt);
    turnTo(towards(her, thief), TURN.hunts * dt);
    if ((wait -= dt) <= 0) hunt(thief);
  }

  function stare(dt, thief) {
    slowDown(dt);
    turnTo(towards(her, thief), TURN.listens * dt);
  }

  /** She knows that the thief is there. */
  function hunt(place) {
    isResting = false;
    her.certainty = 1;
    unseen = 0;
    wait = PULLS;
    goTo(place, 'hunts');
  }

  /** She saw where they hid. */
  function pullOut(dt) {
    sinceThought += dt;
    if (sinceThought > LOOKS_AGAIN) goTo(knows.front, 'hunts');
    if (!go(dt, 'hunts')) return;
    turnTo(towards(her, knows), TURN.hunts * dt);
    if ((wait -= dt) <= 0) tell('caught', knows);
  }

  function chase(dt, thief, seen) {
    const isSure = seen || unseen < GUESSES || (does('hunts') && !hidden);
    if (isSure) target = { x: thief.x, z: thief.z };
    sinceThought += dt;
    if (sinceThought > LOOKS_AGAIN) goTo(target, 'hunts');
    const isThere = go(dt, 'hunts');
    if (seen) turnTo(towards(her, thief), TURN.hunts * dt);
    if (!isThere || isSure) return;
    her.certainty = SUSPECTS;
    hasLost = true;
    search();
    tell('lost');
  }

  function search() {
    her.mood = 'searches';
    wait = SEARCHES.seconds;
    looksFrom = her.yaw;
  }

  function lookRound(dt, thief) {
    slowDown(dt);
    wait -= dt;
    if (her.mood === 'searches') turnTo(looksFrom + SEARCHES.turn * Math.sin((SEARCHES.seconds - wait) * SEARCHES.speed), TURN.listens * dt);
    if (wait > 0) return;
    const nook = hasLost && nooks.find(({ room }) => room === roomAt(her.x, her.z)?.id);
    hasLost = false;
    if (!nook) return goTo(somewhere(thief), 'roams');
    wait = PEERS;
    goTo(nook.front, 'suspects');
  }

  /** Before a hiding place, whether someone is in it or not: she has not seen it. */
  function peer(dt, thief) {
    const nook = nooks.find(({ front }) => apart(her, front) < SQUEEZES);
    if (nook) turnTo(towards(her, nook), TURN.listens * dt);
    if ((wait -= dt) <= 0) goTo(somewhere(thief), 'roams');
  }

  const far = ({ x, z }, thief) => apart({ x: middleOf(x), z: middleOf(z) }, thief);

  /** A free place in another room that is not locked, far away when she goes to rest; else, the longer she has not met the thief, the likelier in theirs, unless they are hidden. */
  function somewhere(thief) {
    const open = roomsWithin(here.id, doors);
    const theirs = roomAt(thief.x, thief.z);
    const others = ROOMS.filter((room) => room !== here && open.has(room.id));
    isResting = fear > RESTS.after && !does('hunts');
    if (isResting) fear = 0;
    if (isResting) others.sort((a, b) => far(b, thief) - far(a, thief)).splice(RESTS.rooms);
    const room = !isResting && theirs && !hidden && random() < Math.min(BORED.most, unseen / byThefts(MILD.bored, BORED.after)) ? theirs : others[Math.floor(random() * others.length)];
    for (;;) {
      const place = { x: room.x[0] + random() * (room.x[1] - room.x[0]), z: room.z[0] + random() * (room.z[1] - room.z[0]) };
      if (ways.isFree(place.x, place.z)) return place;
    }
  }

  /** Along the way. Returns whether she is there. */
  function go(dt, how) {
    while (way.length && apart(her, way[0]) < 0.05) way.shift();
    if (!way.length) {
      slowDown(dt);
      return true;
    }
    const door = doorAhead();
    turnTo(towards(her, way[0]), TURN[how] * dt);
    atDoor = door ? atDoor + dt : 0;
    if (door && !door.isToOpen) {
      door.push(her);
      tell('door', door);
    }
    if (door && atDoor < DOOR.patience && apart(her, door.plan) < DOOR.waitsAt) {
      slowDown(dt);
      return false;
    }
    const pace = HER_PACE[how] * (does('hurries') ? HASTE : 1) * (how === 'hunts' ? byThefts(MILD.hunts, 1) : 1);
    her.speed += Math.max(-QUICKNESS.hunts * dt, Math.min(QUICKNESS[how] * dt, pace - her.speed));
    const far = apart(her, way[0]);
    const share = Math.min(1, (her.speed * dt) / far);
    her.x += (way[0].x - her.x) * share;
    her.z += (way[0].z - her.z) * share;
    return false;
  }

  /** The door she is about to pass, as long as it is not open wide enough. */
  function doorAhead() {
    const corners = [her, ...way.slice(0, 2)];
    return doors.find((door) => Math.abs(door.angle) < DOOR.wide && apart(her, door.plan) < DOOR.opensAt
      && corners.slice(1).some((corner, i) => isBetween(corners[i], corner, 0, [SILLS.get(door.plan.id)])));
  }

  function slowDown(dt) {
    her.speed = Math.max(0, her.speed - QUICKNESS.hunts * dt);
  }

  function turnTo(yaw, most) {
    her.yaw = between(her.yaw + Math.max(-most, Math.min(most, between(yaw - her.yaw))));
  }

  return her;
}
