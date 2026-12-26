// People of several kinds who play a whole night against her: what they know of the house, how they search it, and what they do when she comes.
// They only use what a player can know: they hear her when she is near, and the music tells when she hunts.
import { roomsWithin } from '../src/locks.js';
import { createNight } from '../src/night.js';
import { DOORS, floorAt, PASSAGES, roomOf, ROOMS } from '../src/plan.js';
import { isBetween } from '../src/solids.js';
import { EYES, RADIUS } from '../src/walker.js';
import { createWays } from '../src/ways.js';
import { DT, findOf, lookAt, placesFor, quiet } from './guide.mjs';
import { apart, DEAD_ENDS, dice, STILL, towards } from './wanderer.mjs';

// knows: 'nothing', the 'house' (which room is where) or the 'places' too (where every thing of the chain lies). notices: chance to see a thing on one look round,
// looks: seconds of such a look, runs: share of the ways, hides, blowsOut: chance in a hunt, isRash: hides before her eyes too, reacts: seconds, fears: metres; they
// hide from her before she has seen them, far, waits: metres and seconds until they dare to come out, loads: kilograms, then they leave valuables alone, robs: searches the rich rooms first.
export const KINDS = {
  newcomer: { knows: 'nothing', notices: 0.45, looks: [3, 8], runs: 0.35, hides: 0.5, blowsOut: 0.3, isRash: true, reacts: 0.9, fears: 0, far: 6, waits: 4, loads: 12 },
  careful: { knows: 'house', notices: 0.65, looks: [2, 5], runs: 0, hides: 0.9, blowsOut: 0.8, reacts: 0.5, fears: 5, far: 8, waits: 8, loads: 8 },
  expert: { knows: 'places', notices: 0.65, looks: [1, 2], runs: 0.7, hides: 1, blowsOut: 1, reacts: 0.3, fears: 3, far: 9, waits: 8, loads: 0 },
  greedy: { knows: 'house', notices: 0.65, looks: [2, 5], runs: 0, hides: 0.9, blowsOut: 0.8, reacts: 0.5, fears: 5, far: 8, waits: 8, loads: Infinity, robs: true },
};
const RICH = ['dining', 'kitchen', 'store'];
const ROUTE = ['clock', 'library-key', 'diary', 'comb', 'drawer', 'attic-key', 'doll', 'ring', 'main-key', 'exit'];
const LIMIT = 1800; // seconds: by then a player has left
const SEES = 4.5; // metres: so far one makes out a small thing by candle light
const DARK = 0.35; // so much of that chance is left without a flame
const NOOK = 6; // metres: so far they run for a hiding place
const COVER = 12; // metres: nearer than this they hide from her on the last way
const THINKS = 0.8; // seconds between two thoughts about the way
const QUIET = 8; // metres: nearer than this to her nobody runs who is not hunted
const READS = 2.5; // seconds for a clue
const GIVES_UP = 30; // seconds on one errand
const PATIENCE = 45; // seconds in a hiding place
const LEARNS = { by: 4, most: 24, within: 25 }; // seconds they wait longer each time she was back so soon
const VIEW = { far: 8, half: 0.75, lasts: 3 }; // metres and radians in which they see her, and seconds until they calm down when she has not seen them
const TOO_LATE = 2; // metres: so near behind them nobody gets into a hiding place
const NEAR = 6; // metres: she can be felt
const SWEEPS = { any: 2, rich: 6 }; // looks round in a room that nothing points to

const plain = quiet();
const ways = createWays(plain.walls, RADIUS + 0.05);
/** Where one stands to use the things of the chain, found by using one after the other. */
const PLACES = Object.fromEntries(ROUTE.map((id) => {
  const find = findOf(plain, id);
  const places = placesFor(plain, find).filter(({ x, z }) => ways.isFree(x, z)).sort((a, b) => apart(a, find) - apart(b, find));
  plain.chain.use(find);
  plain.chain.step(5, false);
  return [id, places];
}));

/** Plays one night to its end. Returns { end: 'out', 'mistress', 'candle' or 'late', seconds, candle, matches, worth, weight, legs: { id: seconds }, caught: [{ at, next, room, thefts, how, after (seconds since she began to hunt), from (metres she was away then) }], hunts, hides, first (seconds until she was near), calms: [seconds without her near], near: share of the time, dark: share, scares: see scareAt }. */
export function playNight(name, seed, wishes = {}) {
  const kind = KINDS[name];
  const random = dice(seed * 7 + 3);
  const night = createNight(wishes, dice(seed));
  const { thief, mistress, hiding, doors, chain, candle, bag } = night;
  const story = { end: 'late', seconds: 0, legs: {}, caught: [], hunts: 0, lost: 0, hides: 0, first: null, calms: [], near: 0, dark: 0, scares: [] };
  const chance = (share) => random() < share;
  const visited = new Set(['hall']);
  const sweeps = {}; // looks round, by room
  const noticed = new Set();
  let task = null; // { thing or room, place, since, isRunning, looks (seconds left there) }
  let [way, goesTo, thinks, rests, alarm, flight, refuge, safe, inside, shy, calm, scared] = [[], null, 0, 1, 0, null, null, 0, 0, 0, 0, 0];
  let hunted = null; // { since, from (metres) }: the hunt that goes on
  let [left, more] = [-Infinity, 0]; // when they came out of hiding the last time, and how much longer they wait by now
  let plans = { hides: chance(kind.hides), blowsOut: false }; // what they do in this hunt

  const between = ([least, most]) => least + random() * (most - least);
  const isShut = (door) => door.isLocked && !chain.hasKey(door.plan.lock);
  const isHunted = () => mistress.mood === 'hunts' || mistress.mood === 'startled';
  const distance = () => apart(mistress, thief);
  const still = () => ({ ...STILL, yaw: thief.yaw, hand: false, candle: false });

  /** A step on the way there, through the doors, or null when there is no more way. */
  function head(place, isRunning) {
    thinks -= DT;
    if (goesTo !== place || thinks < 0) {
      way = ways.to(thief, place, doors.filter((door) => isShut(door) || (door.isToOpen && !door.isMoving)).map((door) => door.leaf()));
      [goesTo, thinks] = [place, THINKS];
    }
    while (way.length && apart(way[0], thief) < 0.12) way.shift();
    if (!way.length) return null;
    const { reach } = night;
    const hand = Boolean(reach && !reach.isToOpen && !isShut(reach) && apart(reach.plan, thief) < 1.1 && !night.find);
    return { ...still(), yaw: towards(thief, way[0]), ahead: 1, isRunning, hand };
  }

  function somewhereIn({ x, z }) {
    for (;;) {
      const place = { x: x[0] + random() * (x[1] - x[0]), z: z[0] + random() * (z[1] - z[0]) };
      if (ways.isFree(place.x, place.z)) return place;
    }
  }

  const usable = () => [...night.finds.filter((find) => find.kind !== 'exit' && chain.canUse(find)), ...night.lying];
  const wants = (thing) => !['valuable', 'sack'].includes(thing.kind) || bag.weight < kind.loads;

  /** What they do next: take what they have seen here, or go for the next thing, or look for it. */
  function choose() {
    const errand = (more) => ({ since: story.seconds, isRunning: chain.wanted === 4 || chance(kind.runs), looks: 0, ...more });
    const all = usable();
    const thing = all.find((one) => noticed.has(one) && one.room === night.room.id && wants(one));
    if (thing) return errand({ thing, place: standBefore(thing) });
    const next = findOf(night, ROUTE.find((id) => id === 'exit' || (['clock', 'drawer'].includes(id) ? !chain.opened.includes(id) : !chain.has.has(id))));
    if (next.id === 'exit' || kind.knows === 'places' || noticed.has(next)) return errand({ thing: next, place: standBefore(next) });
    const open = roomsWithin(night.room.id, doors.map((door) => ({ plan: door.plan, isLocked: isShut(door) })));
    const poor = kind.robs && !chain.has.has('doll') && RICH.find((id) => open.has(id) && (sweeps[id] ?? 0) < SWEEPS.rich);
    const here = night.room;
    const isUnseen = kind.knows === 'nothing' && !here.stairs && (sweeps[here.id] ?? 0) < SWEEPS.any;
    const room = poor ? roomOf(poor) : isUnseen ? here : visited.has(next.room) || kind.knows === 'house' ? roomOf(next.room) : unseen(open) ?? roomOf(next.room);
    return errand({ room, place: somewhereIn(room), looks: between(kind.looks) });
  }

  /** The nearest room they have not been in, by doors. */
  function unseen(open) {
    const seen = new Set([night.room.id]);
    for (const id of seen) {
      if (!visited.has(id)) return roomOf(id);
      const beside = PASSAGES.filter(({ rooms }) => rooms.includes(id)).flatMap(({ rooms }) => rooms).filter((one) => open.has(one));
      for (const one of beside.sort(() => random() - 0.5)) seen.add(one);
    }
    return null;
  }

  function standBefore(thing) {
    const known = PLACES[thing.id];
    if (known) return known[Math.floor(random() * Math.min(known.length, 12))];
    let best = { x: thief.x, z: thief.z };
    let least = Infinity;
    for (let x = thing.x - 1.5; x <= thing.x + 1.5; x += 0.1) for (let z = thing.z - 1.5; z <= thing.z + 1.5; z += 0.1) {
      const far = apart(thing, { x, z });
      if (far > 0.3 && far < least && ways.isFree(x, z) && Math.abs(x - thing.x) < 1.5 && inRoom(x, z, thing.room)) [best, least] = [{ x, z }, far];
    }
    return best;
  }
  const inRoom = (x, z, id) => { const room = roomOf(id); return x > room.x[0] && x < room.x[1] && z > room.z[0] && z < room.z[1]; };

  function lookAround() {
    sweeps[night.room.id] = (sweeps[night.room.id] ?? 0) + 1;
    for (const thing of usable()) {
      if (thing.room !== night.room.id || noticed.has(thing) || apart(thing, thief) > SEES) continue;
      if (chance(kind.notices * (candle.isLit ? 1 : DARK))) noticed.add(thing);
    }
  }

  function goOn() {
    if (rests > 0) { rests -= DT; return still(); }
    if (task && (story.seconds - task.since > GIVES_UP || (task.thing && !usable().includes(task.thing) && task.thing.kind !== 'exit'))) task = null;
    task ??= choose();
    const step = apart(task.place, thief) < 0.14 ? null : head(task.place, isHunted() || chain.wanted === 4 || (task.isRunning && distance() > QUIET));
    if (step) return step;
    const { thing } = task;
    if (!thing) {
      if ((task.looks -= DT) > 0) return { ...still(), yaw: thief.yaw + 2 * DT };
      lookAround();
      task = null;
      return still();
    }
    const look = { ...still(), ...lookAt(thief, thing) };
    if (night.find !== thing) {
      task.tries = (task.tries ?? 0) + DT;
      if (task.tries > 0.6) { if (thing.kind === 'valuable' || thing.kind === 'matches') noticed.delete(thing); task = null; }
      return look;
    }
    rests = thing.kind === 'find' ? READS : 1;
    task = null;
    return { ...look, hand: true };
  }

  const nookHere = () => night.nooks.find(({ room, front }) => room === night.room.id && apart(front, thief) < NOOK && apart(front, thief) < apart(front, mistress));
  const isInView = () => !night.isApart && distance() < VIEW.far && Math.abs(Math.atan2(Math.sin(towards(thief, mistress) - thief.yaw), Math.cos(towards(thief, mistress) - thief.yaw))) < VIEW.half;

  function hideIn(nook) {
    if (night.nook === nook) return { ...still(), hand: true };
    if (apart(nook.front, thief) < 0.3) return { ...still(), yaw: towards(thief, nook) };
    return head(nook.front, true);
  }

  function flee() {
    if (plans.blowsOut && candle.isLit && distance() > 2) return { ...still(), candle: true };
    const isLast = chain.wanted === 4; // she comes again and again: they hide from her and get on in between
    if (refuge && (refuge.room !== night.room.id || (!night.isApart && distance() < TOO_LATE && !kind.isRash))) refuge = null;
    if (plans.hides && (kind.isRash || night.isApart) && (!isLast || distance() < COVER)) refuge ??= nookHere() ?? null; // once chosen they stick to it
    const step = refuge && hideIn(refuge);
    if (step) return step;
    if (isLast) return goOn();
    if (!flight || apart(flight, thief) < 0.4 || night.room === flight.room || story.seconds > flight.until) flight = exitFrom(night.room);
    return head(flight, isHunted() || kind.knows === 'nothing') ?? ((flight = null), still()); // who has not been seen yet, and is no beginner, goes quietly
  }

  /** Into the next room, as far from her as can be; who knows the house does not run into a dead end. */
  function exitFrom(room) {
    const passages = PASSAGES.filter((plan) => plan.rooms.includes(room.id) && !doors.some((door) => door.plan === plan && isShut(door)));
    const good = passages.filter(({ rooms }) => kind.knows === 'nothing' || DEAD_ENDS.includes(room.id) || !rooms.some((id) => DEAD_ENDS.includes(id)));
    const isBehindHer = (one) => (apart(one, mistress) < apart(one, thief) ? 1 : 0);
    const [away] = (good.length ? good : passages).sort((a, b) => isBehindHer(a) - isBehindHer(b) || apart(b, mistress) - apart(a, mistress));
    const next = roomOf(away.rooms.find((id) => id !== room.id));
    return { ...somewhereIn(next), room: next, until: story.seconds + 8 };
  }

  function stayHidden() {
    inside += DT;
    const isQuiet = !isHunted() && night.isApart && mistress.mood !== 'suspects';
    safe = isQuiet && distance() > kind.far ? safe + DT : 0;
    if (!hiding.isHidden || (safe < kind.waits + more && !(isQuiet && inside > PATIENCE + more))) return still();
    left = story.seconds;
    [shy, inside, safe, task, refuge, alarm, scared] = [20, 0, 0, null, null, 0, 0];
    return { ...still(), hand: true };
  }

  function wish() {
    if (hiding.nook) return stayHidden();
    shy -= DT;
    scared = isInView() ? VIEW.lasts : scared - DT;
    alarm = isHunted() || scared > 0 ? alarm + DT : 0;
    if (alarm === 0) flight = refuge = null;
    if (alarm > kind.reacts) return flee() ?? still();
    if (alarm === 0) {
      if (candle.state === 'out' && candle.matches > 0 && distance() > 5) return { ...still(), candle: true };
      const nook = shy < 0 && distance() < kind.fears && nookHere();
      const step = nook && hideIn(nook);
      if (step) return step;
    }
    return goOn();
  }

  /** place: the ghost or the door, see scares.js. metres: from her, aside: radians from where they look, climb: metres. */
  function scareAt(what, place) {
    const at = place.plan ?? place;
    const turn = towards(thief, at) - thief.yaw;
    return { what, door: (place.plan ?? place.passage).id, metres: distance(), aside: Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))), climb: Math.abs(floorAt(at.x, at.z) - floorAt(thief.x, thief.z)) };
  }

  function note(what, detail) {
    if (['appears', 'vanishes', 'opensItself'].includes(what)) story.scares.push(scareAt(what, detail));
    else if (what === 'saw' || what === 'felt') {
      story.hunts += 1;
      hunted = { since: story.seconds, from: distance() };
      more = story.seconds - left < LEARNS.within ? Math.min(LEARNS.most, more + LEARNS.by) : 0;
      plans = { hides: chance(kind.hides), blowsOut: chance(kind.blowsOut) };
      task = refuge = null;
    } else if (what === 'lost') { story.lost += 1; hunted = null; }
    else if (what === 'hide' && !hiding.isHidden && hiding.share === 0) story.hides += 1;
    else if (what === 'found') story.legs[detail] ??= Math.round(story.seconds);
    else if (what === 'caught') story.caught.push({ at: Math.round(story.seconds), next: chain.next, room: night.room.id, thefts: chain.wanted, how: detail ? 'nook' : hiding.nook ? 'halfway' : 'open', after: hunted ? story.seconds - hunted.since : 0, from: hunted?.from ?? 0 });
    else if (what === 'woke') {
      hunted = null;
      [task, way, goesTo, rests, flight, refuge, shy, alarm, scared] = [null, [], null, 1, null, null, 0, 0, 0];
      const sack = night.lying.find(({ kind: its }) => its === 'sack');
      if (sack) noticed.add(sack);
    }
  }

  for (; story.seconds < LIMIT && ['free', 'caught'].includes(night.phase); story.seconds += DT) {
    const happened = night.step(DT, night.phase === 'free' ? wish() : still());
    visited.add(night.room.id);
    for (const [what, detail] of happened) note(what, detail);
    const isNear = distance() < NEAR || isHunted();
    if (isNear) story.first ??= story.seconds;
    if (isNear) story.near += DT;
    if (!candle.isLit) story.dark += DT;
    if (!isNear) calm += DT;
    else if (calm) { story.calms.push(calm); calm = 0; }
  }
  if (calm) story.calms.push(calm);
  if (night.phase === 'bargain') story.end = 'out';
  else if (night.phase !== 'free') story.end = night.end || 'mistress';
  return { ...story, near: story.near / story.seconds, dark: story.dark / story.seconds, candle: candle.share, matches: candle.matches, worth: bag.worth, weight: bag.weight, next: chain.next, rooms: visited.size };
}
