// One night in the house: the thief, the doors, the candle and the mistress, and what they do to each other. Rules only, no picture.
import { createBag } from './bag.js';
import { createCandle } from './candle.js';
import { createChain, WANTED } from './chain.js';
import { createDeath } from './deaths.js';
import { createDoor } from './door.js';
import { ASKS, createEnding } from './endings.js';
import { findsOfHouse } from './finds.js';
import { flightOf } from './flight.js';
import { underfoot } from './floors.js';
import { createHiding } from './hiding.js';
import { dropTo, IN_A_BOX, layOut, sackOf, VALUABLES } from './loot.js';
import { createMistress, HER_RADIUS } from './mistress.js';
import { nooksOfHouse } from './nooks.js';
import { createOpening } from './opening.js';
import { DOORS, MAIN_DOOR, roomAt, START } from './plan.js';
import { doorInReach, findInReach, nookInReach } from './reach.js';
import { createScares } from './scares.js';
import { isBetween, solidsOfHouse } from './solids.js';
import { createWalker, PACE, RADIUS } from './walker.js';

const NOISE = { walk: 2.2, run: 9, door: 7, nook: 3, locked: 3, case: 3 }; // metres
const RATTLES = { walk: 7, run: 8 }; // so many metres more with a full bag: through the wall she hears it from the next room
const MUFFLED = 0.7; // so much of the noise is left on a carpet
const THROWN = { 1: { speed: 7.5, noise: 7 }, 2: { speed: 6.5, noise: 9 }, 3: { speed: 4.5, noise: 12 } }; // by size: metres a second, and how far one hears it fall
const FROM_WALL = 0.3; // metres: so far from it the bag falls down
const HER_PLACE = { x: 9.9, z: 1.1, yaw: 0 }; // at the window of the dining room, as far from the main door as one can be, with her back to the room
const WAITS = { first: 40, later: [30, 25, 19, 14, 5] }; // seconds she leaves the thief alone: at the start, and after she caught them, by the things that are gone; with all four they would be back with the key in 14
const CAUGHT = 2; // seconds that the player sees her face
export const TIMES = 3; // the third time she keeps the thief
const PRICE = 120; // seconds of candle, each time
const READS = 1.5; // seconds: so long after the warning at the main door a hand does not open it, or who presses twice would be dead; and so long nobody may have pressed a key before the witch takes an answer
const PARTING = 4.5; // seconds from the last theft of a part of the game until it is over: long enough for her cry
const DEADLY = ['mistress', 'candle', 'list']; // ends

/**
 * wishes: see candle.js, hasOpening: every night begins with it (see opening.js), endsAfter: with so many of the four things the night is over, for a build that is only a part of the game (see itch.js; without it never), scares: how often the house frightens the thief in the calm, 1 is as usual (see scares.js; without it never), and for tests isUnlocked: no door is locked, and hasAll: they have the four things and the key of the main door. Returns { phase: 'opening', 'free', 'caught', 'dying', 'bargain' (all four things, and the witch wants them), 'ending', 'parting' (see endsAfter) or 'over', opening, scene (what plays by itself: the opening, the witch who comes for the thief, see deaths.js, the bargain and what comes of it, see endings.js, or null), since (seconds of being caught, or of parting), times (caught so far), doors,
 * walls, nooks, finds, lying (valuables, matches and lost bags that one can take, see loot.js), flying (what was thrown and has not come
 * down yet: [{ thing, flight (see flight.js), since }]), bag (see bag.js), thief, candle, chain, mistress, hiding (see hiding.js), room, reach (the door in reach), nook (the hiding place in
 * reach), find (the thing in reach, one of finds or lying), end (how it ends: 'mistress' has kept the thief, the witch has them because of the 'candle' or the 'list', the thief 'gave' her the things or 'burned' them, a 'part' of the game is over, or '' as long as it goes on), isDead,
 * isAsked (the witch waits for the answer),
 * isWarned (the witch waits outside, they have been told, and the hand would open the main door all the same),
 * foundIn (the nook she pulled them out of the last time, or null), isApart (a wall between the two), ghost and flame (see scares.js), begin(), resume(state): goes on with a night that was kept, step(dt, controls) }.
 * state: { has, opened, unlocked (names of locks), candle: { secondsLeft, matches }, times, lying, bag }, all of it plain.
 * The score is the worth of the bag of whoever gets out.
 * step returns what happened: [name, detail] each: 'foot' (runs?), 'door' (door, just pushed), 'fellShut' (door), 'hide' (nook, on the way in or out), 'candle' (see
 * there), 'line', 'taken', 'slam' (see opening.js), 'begun' (did they hear the opening to its end?), 'opened' (id of a case), 'found' (id), 'took' (one of lying), 'threw' (a thing), 'landed' (the same), 'locked' (name of the lock), 'unlocked' (door), 'refused' (how many of the four they have: the warning),
 * 'dying' (how), 'bargain', 'asked' (now they may answer), what deaths.js and endings.js tell but for the candle, 'whisper' (id of what is next), 'worse' (how many of the four are gone now), 'parts' (see endsAfter), 'heard', 'saw', 'felt', 'lost', 'appears', 'vanishes', 'opensItself' (see scares.js), 'caught' (nook, when she pulled them
 * out of one), 'woke' ({ hasLostKey: she took the key of the main door from them, hasLostBag }), 'resumed' (id of what is next), 'keep' (state: from here one can go on another day), 'forget' (there is nothing to go on with any more), 'over'.
 */
export function createNight(wishes = {}, random = Math.random) {
  const doors = DOORS.map(createDoor);
  const walls = solidsOfHouse();
  const nooks = nooksOfHouse();
  const finds = findsOfHouse();
  const chain = createChain();
  const hiding = createHiding();
  const thief = createWalker(START);
  const candle = createCandle(wishes);
  const bag = createBag();
  const opening = createOpening();
  let happened = [];
  const tell = (what, detail) => happened.push([what, detail]);
  const tellOfCandle = (what) => { if (what) tell('candle', what); };
  const mistress = createMistress({ walls, doors, nooks, random, tell });
  const scares = createScares({ walls, doors, random, often: wishes.scares });
  const night = { phase: 'free', opening, scene: null, since: 0, times: 0, doors, walls, nooks, finds, lying: [], flying: [], bag, thief, candle, chain, mistress, hiding, room: null, reach: null, nook: null, find: null, end: '', get isDead() { return DEADLY.includes(night.end); }, isWarned: false, isAsked: false, foundIn: null, isApart: true, get ghost() { return night.phase === 'free' ? scares.ghost : null; }, get flame() { return night.phase === 'free' ? scares.flame : 1; }, begin, resume, step };
  let greeting = null; // what is told as soon as the thief is free
  let hasLostBag = false; // the last time she caught them
  let untouched = 0; // seconds since the last key during the bargain
  let warning = null; // at the main door: { wanted: how many things they had, seconds: since then }
  begin();

  function begin() {
    setUp({ has: wishes.hasAll ? [...WANTED, 'main-key'] : [], times: 0, lying: layOut(random) });
    mistress.provoke(0);
    greeting = ['begun', false];
    wake(WAITS.first);
    if (!wishes.hasOpening) return;
    Object.assign(night, { phase: 'opening', scene: opening });
    opening.renew();
    Object.assign(thief, opening.eyes);
  }

  /** They wake up in the hall, as if she had caught them, and so without the key of the main door: it would be the short way out. */
  function resume(state) {
    setUp(state);
    chain.lose('main-key');
    mistress.provoke(chain.wanted);
    greeting = ['resumed', chain.next];
    wake(waitsNow());
    if (isPartDone()) enter('over', null, 'part');
  }

  function setUp({ has, opened, unlocked = [], candle: left, times, lying, bag: things = [] }) {
    candle.renew(left);
    chain.renew(has, opened);
    bag.empty();
    bag.put(things);
    scares.renew();
    for (const door of doors) {
      door.renew();
      if (wishes.isUnlocked || unlocked.includes(door.plan.lock)) door.unlock();
    }
    Object.assign(night, { times, end: '', lying, flying: [], foundIn: null });
  }

  /** What resume() needs. What is still in the air has come down by then. */
  function state() {
    const landed = night.flying.map(({ thing, flight }) => dropTo({ ...thing }, flight.end ?? placeOfThief()));
    return structuredClone({
      has: [...chain.has],
      opened: chain.opened,
      unlocked: doors.filter(({ plan, isLocked }) => plan.lock && !isLocked).map(({ plan }) => plan.lock),
      candle: { secondsLeft: candle.secondsLeft, matches: candle.matches },
      times: night.times,
      lying: [...night.lying, ...landed],
      bag: bag.things,
    });
  }

  const waitsNow = () => WAITS.later[chain.wanted];

  function wake(seconds) {
    hiding.reset();
    scares.clear();
    thief.standAt(START);
    mistress.standAt(HER_PLACE, seconds);
    warning = null;
    Object.assign(night, { phase: 'free', scene: null, isWarned: false, isAsked: false, since: 0, room: roomAt(START.x, START.z), reach: null, nook: null, find: null, isApart: true });
  }

  /** controls: as walker.js wants them, and { hand, candle, throw, skip, give }: pressed just now. give: like the hand, but never by a click. */
  function step(dt, controls) {
    happened = [];
    if (night.phase === 'opening') watch(dt, controls);
    else if (night.phase === 'free') live(dt, controls);
    else if (night.phase === 'caught') suffer(dt);
    else if (night.phase === 'dying' || night.phase === 'ending') playOn(dt, controls);
    else if (night.phase === 'bargain') bargain(dt, controls);
    else if (night.phase === 'parting') part(dt, controls);
    return happened;
  }

  /** The thief stands and listens. Neither the candle nor the mistress's patience gets shorter. */
  function watch(dt, { skip }) {
    happened.push(...opening.step(dt, skip));
    Object.assign(thief, opening.eyes);
    if (!opening.isOver) return;
    Object.assign(night, { phase: 'free', scene: null });
    greeting = null;
    tell('begun', !skip);
  }

  function live(dt, controls) {
    if (greeting) {
      tell(...greeting);
      greeting = null;
    }
    const solids = [...walls, ...doors.map((door) => door.leaf())];
    if (hiding.nook) stayHidden(dt, controls);
    else walk(dt, controls, solids);
    const bodies = [{ x: thief.x, z: thief.z, radius: RADIUS }, { x: mistress.x, z: mistress.z, radius: HER_RADIUS - 0.04 }];
    for (const door of doors.filter(({ isMoving }) => isMoving)) {
      door.step(dt, bodies);
      if (door.isShut) tell('fellShut', door);
    }
    night.room = roomAt(thief.x, thief.z, night.room);
    lookFor();
    if (controls.hand && night.lying.includes(night.find)) take(night.find);
    else if (controls.hand && night.find) use(night.find);
    else if (controls.hand && night.reach) pushDoor(night.reach);
    else if (controls.hand && night.nook) hide(night.nook);
    if (night.phase !== 'free') return;
    remember(dt);
    if (controls.throw && !hiding.nook) throwLast(solids);
    fly(dt);
    const whisper = chain.step(dt, candle.isLit && mistress.mood !== 'hunts' && mistress.mood !== 'startled');
    if (whisper) tell('whisper', whisper);
    if (controls.candle && !hiding.nook) tellOfCandle(candle.use());
    tellOfCandle(candle.step(dt));
    if (candle.state === 'gone') return beTaken('candle');
    mistress.step(dt, thief, candle.state === 'lit' || candle.state === 'striking', hiding.isHidden ? hiding.nook : null);
    night.isApart = isBetween(mistress, thief, 1.45, solids);
    const caught = happened.find(([what]) => what === 'caught');
    if (!caught) return frighten(dt);
    night.foundIn = caught[1] ?? null;
    night.phase = 'caught';
    night.times += 1;
    if (night.times === TIMES) return tell('forget'); // and she keeps the bag with them
    loseBag();
    tell('keep', state()); // now, and not only when they wake up: nobody gets out of it by closing the page
  }

  function frighten(dt) {
    if (hiding.nook) scares.clear();
    else happened.push(...scares.step(dt, { thief, room: night.room, isLit: candle.isLit, mistress }));
  }

  /** What the hand would do now: only one of the three. */
  function lookFor() {
    const isBusy = hiding.nook !== null;
    night.find = isBusy ? null : findInReach(thief, night.room, [...finds.filter(chain.canUse), ...night.lying]);
    night.reach = isBusy || night.find ? null : doorInReach(thief, doors);
    night.nook = isBusy || night.find || night.reach ? null : nookInReach(thief, night.room, nooks);
  }

  function use(find) {
    const [what, detail] = chain.use(find);
    if (what === 'refused') return refuse(detail);
    if (what !== 'out') tell(what, detail);
    if (what === 'opened' || what === 'locked') mistress.hear(find, NOISE.case);
    if (what === 'out') meet();
    if (what === 'found' && WANTED.includes(detail)) worsen();
  }

  /** The key turns, but the witch is out there. The first time they are only told. */
  function refuse(wanted) {
    if (night.isWarned) return beTaken('list');
    if (warning?.wanted === wanted) return;
    warning = { wanted, seconds: 0 };
    tell('refused', wanted);
  }

  /** The warning holds as long as they stay in the hall, and find nothing more. */
  function remember(dt) {
    if (!warning) return;
    warning.seconds += dt;
    if (night.room.id !== MAIN_DOOR.room || warning.wanted !== chain.wanted) warning = null;
    night.isWarned = warning !== null && warning.seconds > READS;
  }

  /** The witch comes for them. how: see deaths.js. */
  function beTaken(how) {
    enter('dying', createDeath(how, thief), how);
    tell('dying', how);
    tell('forget');
  }

  function enter(phase, scene, end = '') {
    Object.assign(night, { phase, scene, end, isAsked: false, reach: null, nook: null, find: null });
  }

  /** What cannot be changed any more. */
  function playOn(dt, { yaw, pitch }) {
    const { scene } = night;
    if (!night.isDead) letCatch(dt);
    for (const [what, detail] of scene.step(dt)) {
      const burns = { flares: candle.flare, blows: candle.blowOut }[what];
      if (!burns) tell(what, detail);
      else if (burns()) tell('candle', what === 'flares' ? 'caught' : 'blown');
    }
    Object.assign(thief, scene.eyes ?? { yaw, pitch }, { speed: 0 });
    if (!scene.isOver) return;
    night.phase = 'over';
    if (!night.isDead) tell('forget'); // else it is told already: nobody gets out of their death by closing the page
    tell('over');
  }

  /** Valuables and matches do not anger her: only the four things were dear to her. */
  function take(thing) {
    night.lying.splice(night.lying.indexOf(thing), 1);
    if (thing.kind === 'matches') candle.gain(IN_A_BOX);
    else bag.put(thing.holds ?? [thing]);
    tell('took', thing);
  }

  /** Away with what was taken last: it is lighter without it, and she goes to where it falls. */
  function throwLast(solids) {
    const thing = bag.takeLast();
    if (!thing) return;
    const taken = [...night.lying.filter(({ isOnFloor }) => isOnFloor), ...night.flying.map(({ flight }) => flight.end).filter(Boolean)];
    night.flying.push({ thing, flight: flightOf(thief, THROWN[VALUABLES[thing.what].size].speed, solids, taken), since: 0 });
    tell('threw', thing);
  }

  function fly(dt) {
    for (const one of night.flying) one.since += dt;
    for (const { thing, flight } of night.flying.filter(({ flight, since }) => since >= flight.seconds)) {
      land(thing, flight);
      tell('landed', thing);
      mistress.hear(thing, THROWN[VALUABLES[thing.what].size].noise);
    }
    night.flying = night.flying.filter(({ thing }) => !night.lying.includes(thing));
  }

  const land = (thing, { end }) => night.lying.push(dropTo(thing, end ?? placeOfThief()));

  /** It stays where she caught them; the four things she does not find. */
  function loseBag() {
    for (const { thing, flight } of night.flying.splice(0)) land(thing, flight);
    hasLostBag = bag.things.length > 0;
    if (hasLostBag) night.lying.push(sackOf(bag.empty(), placeOfThief()));
  }

  /** Where they stand, or before their hiding place; out of a doorway, into the room they came from. */
  function placeOfThief() {
    const { x, z } = hiding.nook?.front ?? thief;
    const within = (value, [from, to]) => Math.max(from + FROM_WALL, Math.min(to - FROM_WALL, value));
    return { x: within(x, night.room.x), z: within(z, night.room.z), room: night.room.id };
  }

  /** It is the number of things that angers her, not which one it was. */
  function worsen() {
    mistress.provoke(chain.wanted);
    tell('worse', chain.wanted);
    tell('keep', state());
    if (!isPartDone()) return;
    enter('parting', null);
    night.since = 0;
    tell('parts');
  }

  const isPartDone = () => chain.wanted >= (wishes.endsAfter ?? Infinity);

  /** They stand and hear her. The night stays kept: it goes on in the whole game. */
  function part(dt, { yaw, pitch }) {
    Object.assign(thief, { yaw, pitch, speed: 0 });
    night.since += dt;
    if (night.since < PARTING) return;
    Object.assign(night, { phase: 'over', end: 'part' });
    tell('over');
  }

  /** With all four things. The candle does not get shorter while she waits. */
  function meet() {
    enter('bargain', createEnding('asks', thief));
    untouched = 0;
    tell('bargain');
  }

  /** E gives, F burns. Who pressed keys while the witch talked has not answered yet: this cannot be taken back. */
  function bargain(dt, { give, candle: fire, ...look }) {
    untouched = give || fire ? 0 : untouched + dt;
    playOn(dt, look);
    if (!night.isAsked) {
      if (night.scene.seconds < ASKS || untouched < READS) return;
      night.isAsked = true;
      return tell('asked');
    }
    if (give) answer('gave');
    else if (fire && candle.isLit) answer('burned');
    else if (fire) tellOfCandle(candle.use());
  }

  const answer = (how) => enter('ending', createEnding(how, thief), how);

  /** A match that is on its way to the wick. */
  function letCatch(dt) {
    if (candle.state === 'striking') tellOfCandle(candle.step(dt));
  }

  function pushDoor(door) {
    const { lock } = door.plan;
    if (door.isLocked && !chain.hasKey(lock)) {
      tell('locked', lock);
      return mistress.hear(door.plan, NOISE.locked);
    }
    if (door.isLocked) {
      doors.filter(({ plan }) => plan.lock === lock).forEach((one) => one.unlock());
      tell('unlocked', door);
    }
    door.push(thief);
    tell('door', door);
    mistress.hear(door.plan, NOISE.door);
  }

  function walk(dt, controls, solids) {
    const { steps } = thief;
    thief.step(dt, controls, solids);
    if (thief.steps === steps) return;
    const isRunning = thief.speed > (PACE.walk + PACE.run) / 2;
    tell('foot', isRunning);
    const how = isRunning ? 'run' : 'walk';
    const softness = underfoot(thief.x, thief.z, night.room) === 'carpet' ? MUFFLED : 1;
    mistress.hear(thief, (NOISE[how] + RATTLES[how] * bag.fullness) * softness);
  }

  /** No light in there: she would see it through every crack. The next flame costs a match. */
  function hide(nook) {
    night.nook = null;
    hiding.enter(nook, thief);
    tellOfCandle(candle.blowOut());
    stir(nook);
  }

  function stayHidden(dt, controls) {
    if (controls.hand && hiding.isHidden) {
      stir(hiding.nook);
      hiding.leave();
    }
    hiding.step(dt, thief, controls);
  }

  /** A door creaks, or the thief knocks against the table. */
  function stir(nook) {
    tell('hide', nook);
    mistress.hear(nook.front, NOISE.nook);
  }

  function suffer(dt) {
    night.since += dt;
    if (night.since < CAUGHT) return;
    if (night.times === TIMES) {
      Object.assign(night, { phase: 'over', end: 'mistress' });
      return tell('over');
    }
    candle.shorten(PRICE);
    const hasLostKey = chain.lose('main-key'); // else being caught would be the short way out: they wake up right before the main door
    wake(waitsNow());
    tell('woke', { hasLostKey, hasLostBag });
    tell('keep', state());
  }

  return night;
}
