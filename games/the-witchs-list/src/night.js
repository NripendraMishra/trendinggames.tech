// One night in the house: the thief, the doors, the candle and the mistress, and what they do to each other. Rules only, no picture.
import { createCandle } from './candle.js';
import { createChain, WANTED } from './chain.js';
import { createDoor } from './door.js';
import { findsOfHouse } from './finds.js';
import { createHiding } from './hiding.js';
import { IN_A_BOX, layOut } from './loot.js';
import { createMistress, HER_RADIUS } from './mistress.js';
import { nooksOfHouse } from './nooks.js';
import { DOORS, roomAt, START } from './plan.js';
import { doorInReach, findInReach, nookInReach } from './reach.js';
import { isBetween, solidsOfHouse } from './solids.js';
import { createWalker, PACE, RADIUS } from './walker.js';

const NOISE = { walk: 2.2, run: 9, door: 7, nook: 3, locked: 3, case: 3 }; // metres
const HER_PLACE = { x: 9.9, z: 1.1, yaw: 0 }; // at the window of the dining room, as far from the main door as one can be, with her back to the room
const WAITS = { first: 20, later: 14, worst: 5 }; // seconds she leaves the thief alone: at the start, after she caught them, and when all four things are gone: in 14 they would be back with the key
const CAUGHT = 2; // seconds that the player sees her face
export const TIMES = 3; // the third time she keeps the thief
const PRICE = 120; // seconds of candle, each time

/**
 * wishes: see candle.js, and isUnlocked: no door is locked, for tests. Returns { phase: 'free', 'caught' or 'over', since (seconds of being caught), times (caught so far), doors,
 * walls, nooks, finds, lying (valuables and matches that nobody has taken yet, see loot.js), thief, candle, chain, mistress, hiding (see hiding.js), room, reach (the door in reach), nook (the hiding place in
 * reach), find (the thing in reach, one of finds or lying), isOut (over because the thief got out),
 * foundIn (the nook she pulled them out of the last time, or null), isApart (a wall between the two), begin(), step(dt, controls) }.
 * step returns what happened: [name, detail] each: 'foot' (runs?), 'door' (door), 'hide' (nook, on the way in or out), 'candle' (see
 * there), 'begun', 'opened' (id of a case), 'found' (id), 'took' (one of lying), 'locked' (name of the lock), 'unlocked' (door), 'refused' (how many of the four they have),
 * 'whisper' (id of what is next), 'worse' (how many of the four are gone now), 'heard', 'saw', 'felt', 'lost', 'caught' (nook, when she pulled them
 * out of one), 'woke' (whether she took the key of the main door from them), 'over'.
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
  let happened = [];
  const tell = (what, detail) => happened.push([what, detail]);
  const mistress = createMistress({ walls, doors, nooks, random, tell });
  const night = { phase: 'free', since: 0, times: 0, doors, walls, nooks, finds, lying: [], thief, candle, chain, mistress, hiding, room: null, reach: null, nook: null, find: null, isOut: false, foundIn: null, isApart: true, begin, step };
  let isNew = true;
  begin();

  function begin() {
    candle.renew();
    chain.renew();
    mistress.provoke(0);
    for (const door of doors) {
      door.renew();
      if (wishes.isUnlocked) door.unlock();
    }
    Object.assign(night, { times: 0, isOut: false, lying: layOut(random) });
    isNew = true;
    wake(WAITS.first);
  }

  function wake(seconds) {
    hiding.reset();
    thief.standAt(START);
    mistress.standAt(HER_PLACE, seconds);
    Object.assign(night, { phase: 'free', since: 0, room: roomAt(START.x, START.z), reach: null, nook: null, find: null, isApart: true });
  }

  /** controls: as walker.js wants them, and { hand, candle }: pressed just now. */
  function step(dt, controls) {
    happened = [];
    if (night.phase === 'free') live(dt, controls);
    else if (night.phase === 'caught') suffer(dt);
    return happened;
  }

  function live(dt, controls) {
    if (isNew) tell('begun');
    isNew = false;
    const solids = [...walls, ...doors.map((door) => door.leaf())];
    if (hiding.nook) stayHidden(dt, controls);
    else walk(dt, controls, solids);
    for (const door of doors) door.step(dt, [{ x: thief.x, z: thief.z, radius: RADIUS }, { x: mistress.x, z: mistress.z, radius: HER_RADIUS - 0.04 }]);
    night.room = roomAt(thief.x, thief.z, night.room);
    lookFor();
    if (controls.hand && night.lying.includes(night.find)) take(night.find);
    else if (controls.hand && night.find) use(night.find);
    else if (controls.hand && night.reach) pushDoor(night.reach);
    else if (controls.hand && night.nook) hide(night.nook);
    if (night.phase === 'over') return;
    const whisper = chain.step(dt, candle.isLit && mistress.mood !== 'hunts' && mistress.mood !== 'startled');
    if (whisper) tell('whisper', whisper);
    for (const what of [controls.candle && !hiding.nook ? candle.use() : '', candle.step(dt)]) if (what) tell('candle', what);
    mistress.step(dt, thief, candle.state === 'lit' || candle.state === 'striking', hiding.isHidden ? hiding.nook : null);
    night.isApart = isBetween(mistress, thief, 1.45, solids);
    const caught = happened.find(([what]) => what === 'caught');
    if (!caught) return;
    night.foundIn = caught[1] ?? null;
    night.phase = 'caught';
    night.times += 1;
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
    if (what !== 'out') tell(what, detail);
    if (what === 'opened' || what === 'locked') mistress.hear(find, NOISE.case);
    if (what === 'out') getOut();
    if (what === 'found' && WANTED.includes(detail)) worsen();
  }

  /** Valuables and matches do not anger her: only the four things were dear to her. */
  function take(thing) {
    night.lying.splice(night.lying.indexOf(thing), 1);
    if (thing.kind === 'matches') candle.gain(IN_A_BOX);
    tell('took', thing);
  }

  /** It is the number of things that angers her, not which one it was. */
  function worsen() {
    mistress.provoke(chain.wanted);
    tell('worse', chain.wanted);
  }

  /** With all four things. What the witch does then comes with step 5. */
  function getOut() {
    Object.assign(night, { phase: 'over', isOut: true });
    tell('over');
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
    mistress.hear(thief, isRunning ? NOISE.run : NOISE.walk);
  }

  /** No light in there: she would see it through every crack. The next flame costs a match. */
  function hide(nook) {
    night.nook = null;
    hiding.enter(nook, thief);
    const what = candle.blowOut();
    if (what) tell('candle', what);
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
      night.phase = 'over';
      return tell('over');
    }
    candle.shorten(PRICE);
    const hasLostKey = chain.lose('main-key'); // else being caught would be the short way out: they wake up right before the main door
    wake(chain.wanted < WANTED.length ? WAITS.later : WAITS.worst);
    tell('woke', hasLostKey);
  }

  return night;
}
